import type { Comercio, Oferta, OfertaPublica, OrdenOferta } from '../types/models.ts';
import { estaSuscripcionVigente } from './precios.ts';

/**
 * Normaliza texto eliminando tildes y pasando a minúsculas
 * (equivalente a `unaccent(lower(txt))` en PostgreSQL).
 */
export function textoNormalizado(txt: string | null | undefined): string {
  return (txt ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function trigramas(str: string): Set<string> {
  const padded = `  ${str} `;
  const set = new Set<string>();
  if (padded.length < 3) {
    set.add(padded);
    return set;
  }
  for (let i = 0; i <= padded.length - 3; i++) {
    set.add(padded.slice(i, i + 3));
  }
  return set;
}

/**
 * Similitud de trigramas (equivalente aproximado a `pg_trgm`).
 */
export function similitudTrigramas(a: string, b: string): number {
  const na = textoNormalizado(a);
  const nb = textoNormalizado(b);
  if (!na || !nb) return 0;
  if (na.includes(nb) || nb.includes(na)) return Math.min(1, 0.8 + Math.min(na.length, nb.length) / (Math.max(na.length, nb.length) * 5));

  const ta = trigramas(na);
  const tb = trigramas(nb);
  let inter = 0;
  ta.forEach((g) => {
    if (tb.has(g)) inter++;
  });
  const union = ta.size + tb.size - inter;
  return union === 0 ? 0 : inter / union;
}

function distanciaLevenshtein(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 3) return 4;
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[b.length];
}

/**
 * Calcula puntaje de coincidencia tolerante a errores tipográficos y sin tildes.
 * Ej: "yerva" -> "yerba", "asucar" -> "azúcar", "garafa" -> "garrafa".
 */
export function calcularScoreBusqueda(textoObjetivo: string, queryRaw: string): number {
  const q = textoNormalizado(queryRaw);
  if (!q) return 1;
  const target = textoNormalizado(textoObjetivo);
  if (!target) return 0;

  if (target.includes(q)) return 1.0;

  const qTokens = q.split(/\s+/).filter(Boolean);
  const tTokens = target.split(/\s+/).filter(Boolean);
  if (qTokens.length === 0) return 1;

  let suma = 0;
  let coincidencias = 0;

  for (const qt of qTokens) {
    let mejorToken = 0;
    for (const tt of tTokens) {
      if (tt.includes(qt) || qt.includes(tt)) {
        mejorToken = Math.max(mejorToken, 0.92);
        continue;
      }
      const maxLen = Math.max(qt.length, tt.length);
      if (maxLen >= 3) {
        const dist = distanciaLevenshtein(qt, tt);
        const simLev = 1 - dist / maxLen;
        const simTri = similitudTrigramas(qt, tt);
        mejorToken = Math.max(mejorToken, simLev * 0.65 + simTri * 0.35);
      }
    }
    if (mejorToken >= 0.45) coincidencias++;
    suma += mejorToken;
  }

  const promedio = suma / qTokens.length;
  const globalTri = similitudTrigramas(target, q);

  if (coincidencias === 0 && globalTri < 0.2) return 0;
  return Math.max(promedio, globalTri);
}

/**
 * Replica la vista SQL `v_ofertas_publicas`:
 * - Solo comercios activos y con suscripción vigente al segundo exacto
 * - Solo ofertas activas, aprobadas y dentro de fecha_inicio..fecha_fin
 * - Calcula `es_mejor_precio_comparable` cuando hay >= 2 ofertas en la misma etiqueta
 */
export function construirVistaOfertasPublicas(
  ofertas: Oferta[],
  comercios?: Comercio[]
): OfertaPublica[] {
  const ahora = Date.now();
  const comercioMap = new Map<string, Comercio>();
  if (comercios) {
    for (const c of comercios) {
      comercioMap.set(c.id, c);
    }
  }

  const sincronizadas = ofertas.map((o) => {
    const live = comercioMap.get(o.comercio_id);
    if (!live) return o;
    return {
      ...o,
      comercio_nombre: live.nombre,
      comercio_slug: live.slug,
      localidad: live.localidad,
      barrio: live.barrio,
      direccion_referencia: live.direccion_referencia,
      comercio_estado: live.estado_comercial,
      comercio_plan: live.plan,
      comercio_suscripcion_vence_en: live.suscripcion_vence_en,
    };
  });

  const vigentes = sincronizadas.filter((o) => {
    if (o.comercio_estado !== 'activo') return false;
    if (!estaSuscripcionVigente(o.comercio_suscripcion_vence_en)) return false;
    if (o.estado !== 'activa') return false;
    if (o.moderacion_estado !== 'aprobada') return false;
    if (o.fecha_inicio.getTime() > ahora) return false;
    if (o.fecha_fin.getTime() <= ahora) return false;
    return true;
  });

  const porEtiqueta = new Map<string, { count: number; minPrecio: number }>();
  for (const o of vigentes) {
    if (!o.etiqueta_comparable) continue;
    const prev = porEtiqueta.get(o.etiqueta_comparable);
    if (!prev) {
      porEtiqueta.set(o.etiqueta_comparable, { count: 1, minPrecio: o.precio_actual });
    } else {
      prev.count += 1;
      if (o.precio_actual < prev.minPrecio) prev.minPrecio = o.precio_actual;
    }
  }

  return vigentes.map((o) => {
    const info = o.etiqueta_comparable ? porEtiqueta.get(o.etiqueta_comparable) : undefined;
    const esMejor =
      Boolean(info) &&
      (info?.count ?? 0) >= 2 &&
      Math.abs(o.precio_actual - (info?.minPrecio ?? Infinity)) < 0.01;
    return {
      ...o,
      es_mejor_precio_comparable: esMejor,
    };
  });
}

export interface FiltrosBusqueda {
  q: string;
  categoria: string;
  localidad: string;
  barrio: string;
  soloMejorPrecio: boolean;
  maxPrecio?: number | null;
  orden: OrdenOferta;
}

export function buscarOfertasPublicas(
  ofertasPublicas: OfertaPublica[],
  filtros: FiltrosBusqueda
): OfertaPublica[] {
  const q = filtros.q.trim();

  const filtradas = ofertasPublicas
    .map((o) => {
      if (filtros.categoria && o.categoria !== filtros.categoria) return null;
      if (filtros.localidad && o.localidad !== filtros.localidad) return null;
      if (filtros.barrio && o.barrio !== filtros.barrio) return null;
      if (filtros.soloMejorPrecio && !o.es_mejor_precio_comparable) return null;
      if (
        typeof filtros.maxPrecio === 'number' &&
        filtros.maxPrecio > 0 &&
        o.precio_actual > filtros.maxPrecio
      ) {
        return null;
      }

      if (q) {
        const haystack = `${o.titulo} ${o.marca} ${o.categoria} ${o.comercio_nombre} ${o.localidad} ${o.barrio} ${o.descripcion_corta ?? ''}`;
        const score = calcularScoreBusqueda(haystack, q);
        if (score < 0.42) return null;
        return { ...o, score_similitud: score };
      }
      return { ...o, score_similitud: 1 } as OfertaPublica;
    })
    .filter((item): item is OfertaPublica => item !== null);

  return filtradas.sort((a, b) => {
    if (filtros.orden === 'relevancia' && q) {
      if (a.es_destacada !== b.es_destacada) return a.es_destacada ? -1 : 1;
      const ds = (b.score_similitud ?? 0) - (a.score_similitud ?? 0);
      if (Math.abs(ds) > 0.05) return ds;
      return a.precio_actual - b.precio_actual;
    }
    if (filtros.orden === 'mayor_descuento') {
      const dd = b.porcentaje_descuento - a.porcentaje_descuento;
      if (dd !== 0) return dd;
      return a.precio_actual - b.precio_actual;
    }
    if (filtros.orden === 'por_vencer') {
      return a.fecha_fin.getTime() - b.fecha_fin.getTime();
    }
    // Default: menor_precio ASC, es_destacada DESC
    if (a.precio_actual !== b.precio_actual) return a.precio_actual - b.precio_actual;
    if (a.es_destacada !== b.es_destacada) return a.es_destacada ? -1 : 1;
    return 0;
  });
}
