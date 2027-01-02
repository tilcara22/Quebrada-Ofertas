import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase.ts';
import type {
  AvisoVecino,
  Comercio,
  ComercioAdminNota,
  ConfiguracionGlobal,
  EstadoComercial,
  ModeracionEstado,
  Oferta,
  PlanTipo,
} from '../types/models.ts';
import { calcularAhorro, slugify } from './precios.ts';
import { AVISOS_SEED, COMERCIOS_SEED, CONFIG_DEFAULT, OFERTAS_SEED } from '../data/seedData.ts';

function toDate(value: unknown): Date {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  if (typeof value === 'string' || typeof value === 'number') return new Date(value);
  return new Date();
}

function toNullableDate(value: unknown): Date | null {
  if (!value) return null;
  return toDate(value);
}

function mapComercio(id: string, d: DocumentData): Comercio {
  return {
    id,
    ownerId: d.ownerId,
    nombre: d.nombre,
    slug: d.slug,
    localidad: d.localidad,
    barrio: d.barrio,
    direccion_referencia: d.direccion_referencia,
    rubro_principal: d.rubro_principal,
    plan: d.plan,
    estado_comercial: d.estado_comercial,
    suscripcion_vence_en: toNullableDate(d.suscripcion_vence_en),
    cupo_ofertas_activas: Number(d.cupo_ofertas_activas ?? 5),
    cupo_destacadas: Number(d.cupo_destacadas ?? 0),
    creadoEn: toDate(d.creadoEn),
    actualizadoEn: toDate(d.actualizadoEn),
  };
}

function mapOferta(id: string, d: DocumentData): Oferta {
  return {
    id,
    comercio_id: d.comercio_id,
    ownerId: d.ownerId,
    comercio_nombre: d.comercio_nombre,
    comercio_slug: d.comercio_slug,
    localidad: d.localidad,
    barrio: d.barrio,
    direccion_referencia: d.direccion_referencia,
    comercio_plan: d.comercio_plan,
    comercio_estado: d.comercio_estado,
    comercio_suscripcion_vence_en: toNullableDate(d.comercio_suscripcion_vence_en),
    titulo: d.titulo,
    marca: d.marca,
    descripcion_corta: d.descripcion_corta ?? null,
    categoria: d.categoria,
    etiqueta_comparable: d.etiqueta_comparable ?? null,
    precio_actual: Number(d.precio_actual),
    precio_anterior: d.precio_anterior !== null && d.precio_anterior !== undefined ? Number(d.precio_anterior) : null,
    ahorro_monto: Number(d.ahorro_monto ?? 0),
    porcentaje_descuento: Number(d.porcentaje_descuento ?? 0),
    unidad_medida: d.unidad_medida,
    imagen_url: d.imagen_url ?? null,
    estado: d.estado,
    moderacion_estado: d.moderacion_estado,
    es_destacada: Boolean(d.es_destacada),
    fecha_inicio: toDate(d.fecha_inicio),
    fecha_fin: toDate(d.fecha_fin),
    creadoEn: toDate(d.creadoEn),
    actualizadoEn: toDate(d.actualizadoEn),
  };
}

export async function obtenerConfiguracionGlobal(): Promise<ConfiguracionGlobal> {
  const path = 'configuracion/global';
  try {
    const snap = await getDoc(doc(db, 'configuracion', 'global'));
    if (!snap.exists()) return CONFIG_DEFAULT;
    const d = snap.data();
    return {
      localidades_barrios: d.localidades_barrios ?? CONFIG_DEFAULT.localidades_barrios,
      categorias: d.categorias ?? CONFIG_DEFAULT.categorias,
      planes: d.planes ?? CONFIG_DEFAULT.planes,
      etiquetas_comparables: d.etiquetas_comparables ?? CONFIG_DEFAULT.etiquetas_comparables,
      monetizacion: d.monetizacion ?? CONFIG_DEFAULT.monetizacion,
      actualizadoEn: toDate(d.actualizadoEn),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function guardarConfiguracionGlobal(config: Omit<ConfiguracionGlobal, 'actualizadoEn'>): Promise<void> {
  const path = 'configuracion/global';
  try {
    await setDoc(doc(db, 'configuracion', 'global'), {
      ...config,
      actualizadoEn: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listarComerciosPublicos(): Promise<Comercio[]> {
  const path = 'comercios';
  try {
    const q = query(
      collection(db, path),
      where('estado_comercial', '==', 'activo'),
      limit(120)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapComercio(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listarOfertasPublicasFirestore(): Promise<Oferta[]> {
  const path = 'ofertas';
  const ahoraTs = Timestamp.now();
  try {
    const q = query(
      collection(db, path),
      where('estado', '==', 'activa'),
      where('moderacion_estado', '==', 'aprobada'),
      where('comercio_estado', '==', 'activo'),
      where('fecha_fin', '>', ahoraTs),
      orderBy('fecha_fin', 'asc'),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapOferta(d.id, d.data()));
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (msg.includes('index') || msg.includes('failed-precondition')) {
      console.warn('Índice compuesto de ofertas pendiente; desplegá firestore.indexes.json.');
      try {
        const qFallback = query(
          collection(db, path),
          where('estado', '==', 'activa'),
          where('moderacion_estado', '==', 'aprobada'),
          where('comercio_estado', '==', 'activo'),
          limit(200)
        );
        const snap = await getDocs(qFallback);
        return snap.docs.map((d) => mapOferta(d.id, d.data()));
      } catch (fallbackErr) {
        handleFirestoreError(fallbackErr, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function asegurarRolComerciante(uid: string): Promise<void> {
  const path = `roles/${uid}`;
  try {
    const ref = doc(db, 'roles', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        rol: 'comerciante',
        creadoEn: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function obtenerComercioPorOwner(ownerId: string): Promise<Comercio | null> {
  const path = 'comercios';
  try {
    const q = query(collection(db, path), where('ownerId', '==', ownerId), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const first = snap.docs[0];
    return mapComercio(first.id, first.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function registrarComercioSolicitud(
  ownerId: string,
  datos: {
    nombre: string;
    localidad: string;
    barrio: string;
    direccion_referencia: string;
    rubro_principal: string;
  }
): Promise<Comercio> {
  await asegurarRolComerciante(ownerId);
  const slugBase = slugify(datos.nombre) || 'comercio-quebrada';
  const id = `com-${slugBase.slice(0, 28)}-${Date.now().toString(36).slice(-5)}`;
  const slug = `${slugBase}-${id.slice(-4)}`;
  const path = `comercios/${id}`;
  try {
    await setDoc(doc(db, 'comercios', id), {
      ownerId,
      nombre: datos.nombre,
      slug,
      localidad: datos.localidad,
      barrio: datos.barrio,
      direccion_referencia: datos.direccion_referencia,
      rubro_principal: datos.rubro_principal,
      plan: 'inicial',
      estado_comercial: 'pendiente',
      suscripcion_vence_en: null,
      cupo_ofertas_activas: 5,
      cupo_destacadas: 0,
      creadoEn: serverTimestamp(),
      actualizadoEn: serverTimestamp(),
    });
    const creado = await getDoc(doc(db, 'comercios', id));
    return mapComercio(id, creado.data()!);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function actualizarPerfilComercio(
  comercio: Comercio,
  datos: {
    nombre: string;
    localidad: string;
    barrio: string;
    direccion_referencia: string;
    rubro_principal: string;
  }
): Promise<void> {
  const path = `comercios/${comercio.id}`;
  try {
    const newSlug = slugify(datos.nombre) || comercio.slug;
    await updateDoc(doc(db, 'comercios', comercio.id), {
      nombre: datos.nombre,
      slug: `${newSlug}-${comercio.id.slice(-4)}`,
      localidad: datos.localidad,
      barrio: datos.barrio,
      direccion_referencia: datos.direccion_referencia,
      rubro_principal: datos.rubro_principal,
      actualizadoEn: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listarOfertasDeOwner(ownerId: string): Promise<Oferta[]> {
  const path = 'ofertas';
  try {
    const q = query(collection(db, path), where('ownerId', '==', ownerId), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapOferta(d.id, d.data()))
      .sort((a, b) => b.actualizadoEn.getTime() - a.actualizadoEn.getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function guardarOfertaComerciante(
  comercio: Comercio,
  ofertasActuales: Oferta[],
  payload: {
    id?: string;
    titulo: string;
    marca: string;
    descripcion_corta: string | null;
    categoria: string;
    etiqueta_comparable: string | null;
    precio_actual: number;
    precio_anterior: number | null;
    unidad_medida: Oferta['unidad_medida'];
    imagen_url: string | null;
    estado: Oferta['estado'];
    es_destacada: boolean;
    dias_vigencia: number;
  }
): Promise<void> {
  const ahora = new Date();
  const otrasVigentes = ofertasActuales.filter(
    (o) => o.id !== payload.id && o.estado === 'activa' && o.fecha_fin.getTime() > ahora.getTime()
  );

  if (payload.estado === 'activa') {
    if (comercio.estado_comercial !== 'activo') {
      throw new Error('Tu comercio aún no está activo. Podés guardar la oferta como pausada.');
    }
    if (comercio.suscripcion_vence_en && comercio.suscripcion_vence_en.getTime() <= ahora.getTime()) {
      throw new Error('Tu suscripción está vencida. Regularizá tu plan para activar ofertas.');
    }
    if (otrasVigentes.length >= comercio.cupo_ofertas_activas) {
      throw new Error(
        `Alcanzaste el límite de ${comercio.cupo_ofertas_activas} ofertas activas de tu plan.`
      );
    }
    if (payload.es_destacada) {
      const destacadasVigentes = otrasVigentes.filter((o) => o.es_destacada).length;
      if (destacadasVigentes >= comercio.cupo_destacadas) {
        throw new Error('No tenés cupos de destaque disponibles en tu plan.');
      }
    }
  }

  const { ahorroMonto, porcentajeDescuento } = calcularAhorro(
    payload.precio_actual,
    payload.precio_anterior
  );
  const fechaInicio = new Date();
  const fechaFin = new Date(Date.now() + payload.dias_vigencia * 24 * 60 * 60 * 1000);

  if (payload.id) {
    const path = `ofertas/${payload.id}`;
    try {
      await updateDoc(doc(db, 'ofertas', payload.id), {
        titulo: payload.titulo,
        marca: payload.marca,
        descripcion_corta: payload.descripcion_corta || null,
        categoria: payload.categoria,
        etiqueta_comparable: payload.etiqueta_comparable || null,
        precio_actual: payload.precio_actual,
        precio_anterior: payload.precio_anterior ?? null,
        ahorro_monto: ahorroMonto,
        porcentaje_descuento: porcentajeDescuento,
        unidad_medida: payload.unidad_medida,
        imagen_url: payload.imagen_url || null,
        estado: payload.estado,
        es_destacada: payload.es_destacada,
        fecha_inicio: Timestamp.fromDate(fechaInicio),
        fecha_fin: Timestamp.fromDate(fechaFin),
        actualizadoEn: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    const id = `of-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const path = `ofertas/${id}`;
    try {
      await setDoc(doc(db, 'ofertas', id), {
        comercio_id: comercio.id,
        ownerId: comercio.ownerId,
        comercio_nombre: comercio.nombre,
        comercio_slug: comercio.slug,
        localidad: comercio.localidad,
        barrio: comercio.barrio,
        direccion_referencia: comercio.direccion_referencia,
        comercio_plan: comercio.plan,
        comercio_estado: comercio.estado_comercial,
        comercio_suscripcion_vence_en: comercio.suscripcion_vence_en
          ? Timestamp.fromDate(comercio.suscripcion_vence_en)
          : null,
        titulo: payload.titulo,
        marca: payload.marca,
        descripcion_corta: payload.descripcion_corta || null,
        categoria: payload.categoria,
        etiqueta_comparable: payload.etiqueta_comparable || null,
        precio_actual: payload.precio_actual,
        precio_anterior: payload.precio_anterior ?? null,
        ahorro_monto: ahorroMonto,
        porcentaje_descuento: porcentajeDescuento,
        unidad_medida: payload.unidad_medida,
        imagen_url: payload.imagen_url || null,
        estado: payload.estado,
        moderacion_estado: 'aprobada',
        es_destacada: payload.es_destacada,
        fecha_inicio: Timestamp.fromDate(fechaInicio),
        fecha_fin: Timestamp.fromDate(fechaFin),
        creadoEn: serverTimestamp(),
        actualizadoEn: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
}

export async function cambiarEstadoOferta(
  oferta: Oferta,
  nuevoEstado: Oferta['estado'],
  comercio: Comercio,
  ofertasActuales: Oferta[]
): Promise<void> {
  if (nuevoEstado === 'activa') {
    const ahora = Date.now();
    if (comercio.estado_comercial !== 'activo') {
      throw new Error('Tu comercio no está activo para publicar ofertas.');
    }
    if (comercio.suscripcion_vence_en && comercio.suscripcion_vence_en.getTime() <= ahora) {
      throw new Error('Tu suscripción está vencida.');
    }
    const activasOtras = ofertasActuales.filter(
      (o) => o.id !== oferta.id && o.estado === 'activa' && o.fecha_fin.getTime() > ahora
    );
    if (activasOtras.length >= comercio.cupo_ofertas_activas) {
      throw new Error(`Alcanzaste el límite de ${comercio.cupo_ofertas_activas} ofertas activas.`);
    }
    if (oferta.es_destacada) {
      const destacadasOtras = activasOtras.filter((o) => o.es_destacada).length;
      if (destacadasOtras >= comercio.cupo_destacadas) {
        throw new Error('Sin cupos de destaque disponibles para reactivar como destacada.');
      }
    }
  }
  const path = `ofertas/${oferta.id}`;
  try {
    await updateDoc(doc(db, 'ofertas', oferta.id), {
      estado: nuevoEstado,
      actualizadoEn: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function eliminarOferta(ofertaId: string): Promise<void> {
  const path = `ofertas/${ofertaId}`;
  try {
    await deleteDoc(doc(db, 'ofertas', ofertaId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// === ADMIN OPERATIONS ===

export async function listarTodosComerciosAdmin(): Promise<Comercio[]> {
  const path = 'comercios';
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    return snap.docs.map((d) => mapComercio(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listarNotasAdmin(): Promise<Record<string, ComercioAdminNota>> {
  const path = 'comercios_admin';
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    const map: Record<string, ComercioAdminNota> = {};
    snap.docs.forEach((d) => {
      const data = d.data();
      map[d.id] = {
        comercio_id: data.comercio_id,
        notas_admin: data.notas_admin ?? '',
        actualizadoEn: toDate(data.actualizadoEn),
      };
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listarTodasOfertasAdmin(): Promise<Oferta[]> {
  const path = 'ofertas';
  try {
    const snap = await getDocs(query(collection(db, path), limit(300)));
    return snap.docs
      .map((d) => mapOferta(d.id, d.data()))
      .sort((a, b) => b.actualizadoEn.getTime() - a.actualizadoEn.getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function actualizarComercioAdmin(
  comercioId: string,
  cambios: {
    plan: PlanTipo;
    estado_comercial: EstadoComercial;
    suscripcion_vence_en: Date | null;
    cupo_ofertas_activas: number;
    cupo_destacadas: number;
    notas_admin: string;
  }
): Promise<void> {
  const path = `comercios/${comercioId}`;
  try {
    const batch = writeBatch(db);
    const venceTs = cambios.suscripcion_vence_en
      ? Timestamp.fromDate(cambios.suscripcion_vence_en)
      : null;

    batch.update(doc(db, 'comercios', comercioId), {
      plan: cambios.plan,
      estado_comercial: cambios.estado_comercial,
      suscripcion_vence_en: venceTs,
      cupo_ofertas_activas: Math.max(0, Math.round(cambios.cupo_ofertas_activas)),
      cupo_destacadas: Math.max(0, Math.round(cambios.cupo_destacadas)),
      actualizadoEn: serverTimestamp(),
    });

    batch.set(doc(db, 'comercios_admin', comercioId), {
      comercio_id: comercioId,
      notas_admin: cambios.notas_admin.slice(0, 1500),
      actualizadoEn: serverTimestamp(),
    });

    // Sincronizar snapshot comercial en todas las ofertas de este comercio
    const qOfertas = query(
      collection(db, 'ofertas'),
      where('comercio_id', '==', comercioId),
      limit(150)
    );
    const snapOfertas = await getDocs(qOfertas);
    snapOfertas.docs.forEach((docOferta) => {
      batch.update(docOferta.ref, {
        comercio_plan: cambios.plan,
        comercio_estado: cambios.estado_comercial,
        comercio_suscripcion_vence_en: venceTs,
        actualizadoEn: serverTimestamp(),
      });
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function moderarOfertaAdmin(
  ofertaId: string,
  moderacion_estado: ModeracionEstado
): Promise<void> {
  const path = `ofertas/${ofertaId}`;
  try {
    await updateDoc(doc(db, 'ofertas', ofertaId), {
      moderacion_estado,
      actualizadoEn: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function eliminarComercioAdmin(comercioId: string): Promise<void> {
  const path = `comercios/${comercioId}`;
  try {
    const batch = writeBatch(db);
    const qOfertas = query(
      collection(db, 'ofertas'),
      where('comercio_id', '==', comercioId),
      limit(150)
    );
    const snapOfertas = await getDocs(qOfertas);
    snapOfertas.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'comercios_admin', comercioId));
    batch.delete(doc(db, 'comercios', comercioId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function sembrarCatalogoInicialAdmin(adminUid: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'configuracion', 'global'), {
      localidades_barrios: CONFIG_DEFAULT.localidades_barrios,
      categorias: CONFIG_DEFAULT.categorias,
      planes: CONFIG_DEFAULT.planes,
      etiquetas_comparables: CONFIG_DEFAULT.etiquetas_comparables,
      monetizacion: CONFIG_DEFAULT.monetizacion,
      actualizadoEn: serverTimestamp(),
    });

    for (const c of COMERCIOS_SEED) {
      batch.set(doc(db, 'comercios', c.id), {
        ownerId: adminUid,
        nombre: c.nombre,
        slug: c.slug,
        localidad: c.localidad,
        barrio: c.barrio,
        direccion_referencia: c.direccion_referencia,
        rubro_principal: c.rubro_principal,
        plan: c.plan,
        estado_comercial: c.estado_comercial,
        suscripcion_vence_en: c.suscripcion_vence_en ? Timestamp.fromDate(c.suscripcion_vence_en) : null,
        cupo_ofertas_activas: c.cupo_ofertas_activas,
        cupo_destacadas: c.cupo_destacadas,
        creadoEn: serverTimestamp(),
        actualizadoEn: serverTimestamp(),
      });
      batch.set(doc(db, 'comercios_admin', c.id), {
        comercio_id: c.id,
        notas_admin: 'Comercio inicial de referencia — Quebrada Ofertas v1.0',
        actualizadoEn: serverTimestamp(),
      });
    }

    for (const o of OFERTAS_SEED) {
      batch.set(doc(db, 'ofertas', o.id), {
        comercio_id: o.comercio_id,
        ownerId: adminUid,
        comercio_nombre: o.comercio_nombre,
        comercio_slug: o.comercio_slug,
        localidad: o.localidad,
        barrio: o.barrio,
        direccion_referencia: o.direccion_referencia,
        comercio_plan: o.comercio_plan,
        comercio_estado: o.comercio_estado,
        comercio_suscripcion_vence_en: o.comercio_suscripcion_vence_en
          ? Timestamp.fromDate(o.comercio_suscripcion_vence_en)
          : null,
        titulo: o.titulo,
        marca: o.marca,
        descripcion_corta: o.descripcion_corta,
        categoria: o.categoria,
        etiqueta_comparable: o.etiqueta_comparable,
        precio_actual: o.precio_actual,
        precio_anterior: o.precio_anterior,
        ahorro_monto: o.ahorro_monto,
        porcentaje_descuento: o.porcentaje_descuento,
        unidad_medida: o.unidad_medida,
        imagen_url: o.imagen_url,
        estado: o.estado,
        moderacion_estado: o.moderacion_estado,
        es_destacada: o.es_destacada,
        fecha_inicio: Timestamp.fromDate(o.fecha_inicio),
        fecha_fin: Timestamp.fromDate(o.fecha_fin),
        creadoEn: serverTimestamp(),
        actualizadoEn: serverTimestamp(),
      });
    }

    for (const a of AVISOS_SEED) {
      batch.set(doc(db, 'avisos_vecinos', a.id), {
        producto: a.producto,
        marca: a.marca,
        categoria: a.categoria,
        etiqueta_comparable: a.etiqueta_comparable,
        precio_reportado: a.precio_reportado,
        unidad_medida: a.unidad_medida,
        comercio_nombre: a.comercio_nombre,
        localidad: a.localidad,
        barrio: a.barrio,
        direccion_referencia: a.direccion_referencia,
        confirmaciones: a.confirmaciones,
        desactualizados: a.desactualizados,
        moderacion_estado: a.moderacion_estado,
        autor_uid: adminUid,
        autor_verificado: true,
        creadoEn: serverTimestamp(),
        venceEn: Timestamp.fromDate(new Date(Date.now() + 48 * 60 * 60 * 1000)),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_seed');
  }
}

// === AVISOS DE VECINOS (vigencia automática 48 horas) ===

function mapAviso(id: string, d: DocumentData): AvisoVecino {
  return {
    id,
    producto: d.producto,
    marca: d.marca,
    categoria: d.categoria,
    etiqueta_comparable: d.etiqueta_comparable ?? null,
    precio_reportado: Number(d.precio_reportado),
    unidad_medida: d.unidad_medida,
    comercio_nombre: d.comercio_nombre,
    localidad: d.localidad,
    barrio: d.barrio,
    direccion_referencia: d.direccion_referencia,
    confirmaciones: Number(d.confirmaciones ?? 0),
    desactualizados: Number(d.desactualizados ?? 0),
    moderacion_estado: d.moderacion_estado,
    autor_uid: d.autor_uid ?? null,
    autor_verificado: Boolean(d.autor_verificado),
    creadoEn: toDate(d.creadoEn),
    venceEn: toDate(d.venceEn),
  };
}

export async function listarAvisosVecinosPublicos(): Promise<AvisoVecino[]> {
  const path = 'avisos_vecinos';
  const ahoraTs = Timestamp.now();
  try {
    const q = query(
      collection(db, path),
      where('moderacion_estado', '==', 'aprobada'),
      where('venceEn', '>', ahoraTs),
      orderBy('venceEn', 'asc'),
      limit(150)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapAviso(d.id, d.data()));
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (msg.includes('index') || msg.includes('failed-precondition')) {
      console.warn('Índice compuesto de avisos_vecinos pendiente; desplegá firestore.indexes.json.');
      try {
        const qFallback = query(
          collection(db, path),
          where('moderacion_estado', '==', 'aprobada'),
          limit(150)
        );
        const snap = await getDocs(qFallback);
        return snap.docs.map((d) => mapAviso(d.id, d.data()));
      } catch (fallbackErr) {
        handleFirestoreError(fallbackErr, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listarTodosAvisosAdmin(): Promise<AvisoVecino[]> {
  const path = 'avisos_vecinos';
  try {
    const snap = await getDocs(query(collection(db, path), limit(250)));
    return snap.docs
      .map((d) => mapAviso(d.id, d.data()))
      .sort((a, b) => b.creadoEn.getTime() - a.creadoEn.getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function crearAvisoVecino(
  datos: {
    producto: string;
    marca: string;
    categoria: string;
    etiqueta_comparable: string | null;
    precio_reportado: number;
    unidad_medida: AvisoVecino['unidad_medida'];
    comercio_nombre: string;
    localidad: string;
    barrio: string;
    direccion_referencia: string;
  },
  autorUid: string,
  autorVerificado: boolean
): Promise<string> {
  const id = `av-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const path = `avisos_vecinos/${id}`;
  // Vigencia estricta automática de 48 horas
  const venceEn = new Date(Date.now() + 48 * 60 * 60 * 1000);
  try {
    await setDoc(doc(db, 'avisos_vecinos', id), {
      producto: datos.producto,
      marca: datos.marca,
      categoria: datos.categoria,
      etiqueta_comparable: datos.etiqueta_comparable || null,
      precio_reportado: datos.precio_reportado,
      unidad_medida: datos.unidad_medida,
      comercio_nombre: datos.comercio_nombre,
      localidad: datos.localidad,
      barrio: datos.barrio,
      direccion_referencia: datos.direccion_referencia,
      confirmaciones: 0,
      desactualizados: 0,
      moderacion_estado: 'aprobada',
      autor_uid: autorUid,
      autor_verificado: autorVerificado,
      creadoEn: serverTimestamp(),
      venceEn: Timestamp.fromDate(venceEn),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function votarAvisoVecino(
  avisoId: string,
  tipo: 'confirmar' | 'desactualizado',
  voterUid: string
): Promise<void> {
  const path = `avisos_vecinos/${avisoId}`;
  try {
    const batch = writeBatch(db);
    const votoRef = doc(db, 'avisos_vecinos', avisoId, 'votos', voterUid);
    batch.set(votoRef, {
      tipo,
      creadoEn: serverTimestamp(),
    });
    batch.update(doc(db, 'avisos_vecinos', avisoId), {
      [tipo === 'confirmar' ? 'confirmaciones' : 'desactualizados']: increment(1),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function moderarAvisoVecinoAdmin(
  avisoId: string,
  moderacion_estado: ModeracionEstado
): Promise<void> {
  const path = `avisos_vecinos/${avisoId}`;
  try {
    await updateDoc(doc(db, 'avisos_vecinos', avisoId), {
      moderacion_estado,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function eliminarAvisoVecinoAdmin(avisoId: string): Promise<void> {
  const path = `avisos_vecinos/${avisoId}`;
  try {
    await deleteDoc(doc(db, 'avisos_vecinos', avisoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

