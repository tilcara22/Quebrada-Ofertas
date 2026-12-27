import type { AvisoVecino, AvisoVecinoConScore, ComercioSugerido } from '../types/models.ts';
import { textoNormalizado } from './busqueda.ts';

export const VIGENCIA_AVISO_HORAS = 48;
export const MAX_DESACTUALIZADOS_VISIBLE = 3;

const VOTOS_KEY = 'quebrada_avisos_votos_v1';
const CREACIONES_KEY = 'quebrada_avisos_creados_v1';
const MAX_AVISOS_POR_DIA = 5;

export type TipoVotoAviso = 'confirmar' | 'desactualizado';

export function estaAvisoVigente(aviso: AvisoVecino): boolean {
  if (aviso.moderacion_estado !== 'aprobada') return false;
  if (aviso.desactualizados >= MAX_DESACTUALIZADOS_VISIBLE) return false;
  return aviso.venceEn.getTime() > Date.now();
}

export function tiempoRestanteAviso(venceEn: Date): string {
  const diffMs = venceEn.getTime() - Date.now();
  if (diffMs <= 0) return 'Vencido';
  const totalMin = Math.floor(diffMs / 60000);
  if (totalMin < 60) return `Quedan ${Math.max(1, totalMin)} min`;
  const horas = Math.ceil(totalMin / 60);
  return `Quedan ${horas} h`;
}

export function calcularScoreAviso(aviso: AvisoVecino): number {
  const edadHoras = (Date.now() - aviso.creadoEn.getTime()) / (1000 * 60 * 60);
  const bonusReciente = edadHoras <= 12 ? 3 : edadHoras <= 24 ? 2 : 1;
  const bonusVerificado = aviso.autor_verificado ? 1 : 0;
  return aviso.confirmaciones * 2 - aviso.desactualizados * 3 + bonusReciente + bonusVerificado;
}

export function obtenerEtiquetaConfianza(aviso: AvisoVecino): {
  etiqueta: string;
  esMasElegido: boolean;
} {
  const saldoPositivo = aviso.confirmaciones > aviso.desactualizados;
  if (aviso.confirmaciones >= 5 && saldoPositivo) {
    return { etiqueta: `Más elegido · ${aviso.confirmaciones} confirmaciones`, esMasElegido: true };
  }
  if (aviso.confirmaciones >= 2) {
    return { etiqueta: `Confirmado ${aviso.confirmaciones} veces`, esMasElegido: false };
  }
  if (aviso.confirmaciones === 1) {
    return { etiqueta: 'Confirmado 1 vez', esMasElegido: false };
  }
  return { etiqueta: 'Dato reciente', esMasElegido: false };
}

export function enriquecerAvisosPublicos(avisos: AvisoVecino[]): AvisoVecinoConScore[] {
  const vigentes = avisos.filter(estaAvisoVigente);

  const minPorEtiqueta = new Map<string, number>();
  for (const a of vigentes) {
    if (!a.etiqueta_comparable) continue;
    const prev = minPorEtiqueta.get(a.etiqueta_comparable);
    if (prev === undefined || a.precio_reportado < prev) {
      minPorEtiqueta.set(a.etiqueta_comparable, a.precio_reportado);
    }
  }

  return vigentes.map((a) => {
    const { etiqueta, esMasElegido } = obtenerEtiquetaConfianza(a);
    const minRef = a.etiqueta_comparable ? minPorEtiqueta.get(a.etiqueta_comparable) : undefined;
    return {
      ...a,
      puntaje: calcularScoreAviso(a),
      etiqueta_confianza: etiqueta,
      es_mas_elegido: esMasElegido,
      es_mejor_precio_total: minRef !== undefined && Math.abs(a.precio_reportado - minRef) < 0.01,
    };
  });
}

export function calcularComerciosSugeridos(avisos: AvisoVecino[]): ComercioSugerido[] {
  const mapa = new Map<string, ComercioSugerido>();
  for (const a of avisos) {
    if (a.moderacion_estado !== 'aprobada') continue;
    const clave = `${textoNormalizado(a.comercio_nombre)}|${textoNormalizado(a.localidad)}`;
    const prev = mapa.get(clave);
    const score = calcularScoreAviso(a);
    if (!prev) {
      mapa.set(clave, {
        clave,
        comercio_nombre: a.comercio_nombre,
        localidad: a.localidad,
        barrio: a.barrio,
        direccion_referencia: a.direccion_referencia,
        total_avisos: 1,
        total_confirmaciones: a.confirmaciones,
        total_desactualizados: a.desactualizados,
        puntaje_total: score,
        productos_destacados: [a.producto],
      });
    } else {
      prev.total_avisos += 1;
      prev.total_confirmaciones += a.confirmaciones;
      prev.total_desactualizados += a.desactualizados;
      prev.puntaje_total += score;
      if (prev.productos_destacados.length < 4 && !prev.productos_destacados.includes(a.producto)) {
        prev.productos_destacados.push(a.producto);
      }
    }
  }

  return Array.from(mapa.values()).sort(
    (a, b) => b.total_confirmaciones - a.total_confirmaciones || b.puntaje_total - a.puntaje_total
  );
}

// === Control anti-spam liviano por navegador ===

export function leerVotosLocales(): Record<string, TipoVotoAviso> {
  try {
    const raw = localStorage.getItem(VOTOS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, TipoVotoAviso>) : {};
  } catch {
    return {};
  }
}

export function registrarVotoLocal(avisoId: string, tipo: TipoVotoAviso): void {
  try {
    const actuales = leerVotosLocales();
    actuales[avisoId] = tipo;
    localStorage.setItem(VOTOS_KEY, JSON.stringify(actuales));
  } catch {
    // Ignore storage errors
  }
}

export function avisosRestantesHoy(): number {
  try {
    const raw = localStorage.getItem(CREACIONES_KEY);
    const list = raw ? (JSON.parse(raw) as number[]) : [];
    const hace24h = Date.now() - 24 * 60 * 60 * 1000;
    const recientes = list.filter((t) => t > hace24h);
    return Math.max(0, MAX_AVISOS_POR_DIA - recientes.length);
  } catch {
    return MAX_AVISOS_POR_DIA;
  }
}

export function registrarAvisoCreadoLocal(): void {
  try {
    const raw = localStorage.getItem(CREACIONES_KEY);
    const list = raw ? (JSON.parse(raw) as number[]) : [];
    const hace24h = Date.now() - 24 * 60 * 60 * 1000;
    const recientes = list.filter((t) => t > hace24h);
    recientes.push(Date.now());
    localStorage.setItem(CREACIONES_KEY, JSON.stringify(recientes));
  } catch {
    // Ignore storage errors
  }
}
