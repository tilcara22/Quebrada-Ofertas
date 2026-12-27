import type { AvisoVecino, Comercio, ConfiguracionGlobal, Oferta } from '../types/models.ts';

const CACHE_KEY = 'quebrada_ofertas_snapshot_v2';

interface CachedSnapshot {
  config: SerializedConfig;
  comercios: SerializedComercio[];
  ofertas: SerializedOferta[];
  avisos: SerializedAviso[];
  savedAt: string;
}

type SerializedConfig = Omit<ConfiguracionGlobal, 'actualizadoEn'> & { actualizadoEn: string };
type SerializedComercio = Omit<Comercio, 'suscripcion_vence_en' | 'creadoEn' | 'actualizadoEn'> & {
  suscripcion_vence_en: string | null;
  creadoEn: string;
  actualizadoEn: string;
};
type SerializedOferta = Omit<
  Oferta,
  'comercio_suscripcion_vence_en' | 'fecha_inicio' | 'fecha_fin' | 'creadoEn' | 'actualizadoEn'
> & {
  comercio_suscripcion_vence_en: string | null;
  fecha_inicio: string;
  fecha_fin: string;
  creadoEn: string;
  actualizadoEn: string;
};
type SerializedAviso = Omit<AvisoVecino, 'creadoEn' | 'venceEn'> & {
  creadoEn: string;
  venceEn: string;
};

export interface LoadedSnapshot {
  config: ConfiguracionGlobal;
  comercios: Comercio[];
  ofertas: Oferta[];
  avisos: AvisoVecino[];
  savedAt: Date;
}

export function saveOfflineSnapshot(
  config: ConfiguracionGlobal,
  comercios: Comercio[],
  ofertas: Oferta[],
  avisos: AvisoVecino[] = []
): void {
  try {
    const payload: CachedSnapshot = {
      config: { ...config, actualizadoEn: config.actualizadoEn.toISOString() },
      comercios: comercios.map((c) => ({
        ...c,
        suscripcion_vence_en: c.suscripcion_vence_en ? c.suscripcion_vence_en.toISOString() : null,
        creadoEn: c.creadoEn.toISOString(),
        actualizadoEn: c.actualizadoEn.toISOString(),
      })),
      ofertas: ofertas.map((o) => ({
        ...o,
        comercio_suscripcion_vence_en: o.comercio_suscripcion_vence_en
          ? o.comercio_suscripcion_vence_en.toISOString()
          : null,
        fecha_inicio: o.fecha_inicio.toISOString(),
        fecha_fin: o.fecha_fin.toISOString(),
        creadoEn: o.creadoEn.toISOString(),
        actualizadoEn: o.actualizadoEn.toISOString(),
      })),
      avisos: avisos.map((a) => ({
        ...a,
        creadoEn: a.creadoEn.toISOString(),
        venceEn: a.venceEn.toISOString(),
      })),
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors on constrained mobile devices
  }
}

export function loadOfflineSnapshot(): LoadedSnapshot | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedSnapshot;
    if (!parsed?.ofertas?.length && !parsed?.comercios?.length && !parsed?.avisos?.length) return null;

    return {
      config: {
        ...parsed.config,
        actualizadoEn: new Date(parsed.config.actualizadoEn),
      },
      comercios: parsed.comercios.map((c) => ({
        ...c,
        suscripcion_vence_en: c.suscripcion_vence_en ? new Date(c.suscripcion_vence_en) : null,
        creadoEn: new Date(c.creadoEn),
        actualizadoEn: new Date(c.actualizadoEn),
      })),
      ofertas: parsed.ofertas.map((o) => ({
        ...o,
        comercio_suscripcion_vence_en: o.comercio_suscripcion_vence_en
          ? new Date(o.comercio_suscripcion_vence_en)
          : null,
        fecha_inicio: new Date(o.fecha_inicio),
        fecha_fin: new Date(o.fecha_fin),
        creadoEn: new Date(o.creadoEn),
        actualizadoEn: new Date(o.actualizadoEn),
      })),
      avisos: (parsed.avisos ?? []).map((a) => ({
        ...a,
        creadoEn: new Date(a.creadoEn),
        venceEn: new Date(a.venceEn),
      })),
      savedAt: new Date(parsed.savedAt),
    };
  } catch {
    return null;
  }
}
