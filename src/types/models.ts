export type RolUsuario = 'comerciante' | 'admin';

export type PlanTipo = 'inicial' | 'impulso' | 'quebrada_pro';

export type EstadoComercial = 'pendiente' | 'activo' | 'vencido' | 'suspendido';

export type UnidadMedida = 'unidad' | 'kg' | 'g' | 'l' | 'ml' | 'pack';

export type EstadoOferta = 'activa' | 'pausada';

export type ModeracionEstado = 'aprobada' | 'oculta';

export type OrdenOferta = 'menor_precio' | 'mayor_descuento' | 'por_vencer' | 'relevancia';

export interface LocalidadBarrios {
  localidad: string;
  barrios: string[];
}

export interface PlanConfig {
  nombre: string;
  max_ofertas: number;
  max_destacadas: number;
  prioridad: number;
  precio_ref: number;
}

export interface EtiquetaComparable {
  slug: string;
  nombre: string;
  unidad_ref?: string;
}

export interface MonetizacionConfig {
  exigir_suscripcion_paga: boolean;
  dias_prueba_default: number;
}

export interface ConfiguracionGlobal {
  localidades_barrios: LocalidadBarrios[];
  categorias: string[];
  planes: Record<PlanTipo, PlanConfig>;
  etiquetas_comparables: EtiquetaComparable[];
  monetizacion: MonetizacionConfig;
  actualizadoEn: Date;
}

export interface Comercio {
  id: string;
  ownerId: string;
  nombre: string;
  slug: string;
  localidad: string;
  barrio: string;
  direccion_referencia: string;
  rubro_principal: string;
  plan: PlanTipo;
  estado_comercial: EstadoComercial;
  suscripcion_vence_en: Date | null;
  cupo_ofertas_activas: number;
  cupo_destacadas: number;
  creadoEn: Date;
  actualizadoEn: Date;
}

export interface ComercioAdminNota {
  comercio_id: string;
  notas_admin: string;
  actualizadoEn: Date;
}

export interface Oferta {
  id: string;
  comercio_id: string;
  ownerId: string;
  comercio_nombre: string;
  comercio_slug: string;
  localidad: string;
  barrio: string;
  direccion_referencia: string;
  comercio_plan: PlanTipo;
  comercio_estado: EstadoComercial;
  comercio_suscripcion_vence_en: Date | null;
  titulo: string;
  marca: string;
  descripcion_corta: string | null;
  categoria: string;
  etiqueta_comparable: string | null;
  precio_actual: number;
  precio_anterior: number | null;
  ahorro_monto: number;
  porcentaje_descuento: number;
  unidad_medida: UnidadMedida;
  imagen_url: string | null;
  estado: EstadoOferta;
  moderacion_estado: ModeracionEstado;
  es_destacada: boolean;
  fecha_inicio: Date;
  fecha_fin: Date;
  creadoEn: Date;
  actualizadoEn: Date;
}

export interface OfertaPublica extends Oferta {
  es_mejor_precio_comparable: boolean;
  score_similitud?: number;
}

export interface AvisoVecino {
  id: string;
  producto: string;
  marca: string;
  categoria: string;
  etiqueta_comparable: string | null;
  precio_reportado: number;
  unidad_medida: UnidadMedida;
  comercio_nombre: string;
  localidad: string;
  barrio: string;
  direccion_referencia: string;
  confirmaciones: number;
  desactualizados: number;
  moderacion_estado: ModeracionEstado;
  autor_uid: string | null;
  autor_verificado: boolean;
  creadoEn: Date;
  venceEn: Date;
}

export interface AvisoVecinoConScore extends AvisoVecino {
  puntaje: number;
  etiqueta_confianza: string;
  es_mas_elegido: boolean;
  es_mejor_precio_total: boolean;
}

export interface ComercioSugerido {
  clave: string;
  comercio_nombre: string;
  localidad: string;
  barrio: string;
  direccion_referencia: string;
  total_avisos: number;
  total_confirmaciones: number;
  total_desactualizados: number;
  puntaje_total: number;
  productos_destacados: string[];
}

export type RutaApp =
  | { vista: 'vidriera' }
  | { vista: 'mejores-precios' }
  | { vista: 'avisos' }
  | { vista: 'comercios' }
  | { vista: 'comercio-detalle'; slug: string }
  | { vista: 'ingresar' }
  | { vista: 'panel-comercio' }
  | { vista: 'admin' }
  | { vista: 'privacidad' }
  | { vista: 'terminos' };
