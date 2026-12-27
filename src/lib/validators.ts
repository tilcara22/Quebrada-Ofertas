import { z } from 'zod';

const CONTACT_PATTERN = /(https?:\/\/|www\.|wa\.me|whatsapp|@\w+\.\w+|\+?\d[\d\s\-()]{7,}\d)/i;

function sinDatosDeContacto(valor: string): boolean {
  return !CONTACT_PATTERN.test(valor);
}

export const comercioFormSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, 'Ingresá el nombre del comercio (mín. 2 caracteres).')
    .max(120, 'Máximo 120 caracteres.')
    .refine(sinDatosDeContacto, 'No incluyas teléfonos, correos ni enlaces.'),
  localidad: z.string().trim().min(2, 'Seleccioná una localidad.').max(80),
  barrio: z.string().trim().min(2, 'Seleccioná un barrio.').max(80),
  direccion_referencia: z
    .string()
    .trim()
    .min(3, 'Indicá una dirección o referencia física.')
    .max(180, 'Máximo 180 caracteres.')
    .refine(sinDatosDeContacto, 'Usá solo referencia física, sin teléfonos ni WhatsApp.'),
  rubro_principal: z.string().trim().min(2, 'Seleccioná el rubro principal.').max(80),
});

export const ofertaFormSchema = z
  .object({
    titulo: z
      .string()
      .trim()
      .min(2, 'Ingresá el nombre del producto.')
      .max(120, 'Máximo 120 caracteres.')
      .refine(sinDatosDeContacto, 'No incluyas teléfonos, correos ni enlaces.'),
    marca: z
      .string()
      .trim()
      .min(1, 'Ingresá la marca o "Genérica".')
      .max(80, 'Máximo 80 caracteres.'),
    descripcion_corta: z
      .string()
      .trim()
      .max(220, 'Máximo 220 caracteres.')
      .refine((v) => !v || sinDatosDeContacto(v), 'No incluyas datos de contacto ni enlaces.')
      .optional()
      .nullable(),
    categoria: z.string().trim().min(2, 'Seleccioná una categoría.').max(80),
    etiqueta_comparable: z.string().trim().max(80).optional().nullable(),
    precio_actual: z
      .number({ message: 'Ingresá un precio válido.' })
      .positive('El precio debe ser mayor a $0.')
      .max(50000000, 'Monto fuera de rango.'),
    precio_anterior: z
      .number()
      .positive('El precio anterior debe ser mayor a $0.')
      .max(50000000, 'Monto fuera de rango.')
      .optional()
      .nullable(),
    unidad_medida: z.enum(['unidad', 'kg', 'g', 'l', 'ml', 'pack']),
    dias_vigencia: z
      .number()
      .int()
      .min(1, 'Mínimo 1 día de vigencia.')
      .max(30, 'Máximo 30 días de vigencia.'),
    estado: z.enum(['activa', 'pausada']),
    es_destacada: z.boolean(),
    imagen_url: z.string().max(75000).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.precio_anterior !== null && data.precio_anterior !== undefined) {
      if (data.precio_anterior <= data.precio_actual) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['precio_anterior'],
          message: 'El precio anterior debe ser mayor al precio actual.',
        });
      }
    }
  });

export const avisoVecinoSchema = z.object({
  producto: z
    .string()
    .trim()
    .min(2, 'Ingresá el nombre del producto.')
    .max(120, 'Máximo 120 caracteres.')
    .refine(sinDatosDeContacto, 'No incluyas teléfonos, correos ni enlaces.'),
  marca: z
    .string()
    .trim()
    .min(1, 'Ingresá la marca o "Genérica".')
    .max(80, 'Máximo 80 caracteres.'),
  categoria: z.string().trim().min(2, 'Seleccioná una categoría.').max(80),
  etiqueta_comparable: z.string().trim().max(80).optional().nullable(),
  precio_reportado: z
    .number({ message: 'Ingresá un precio válido.' })
    .positive('El precio debe ser mayor a $0.')
    .max(50000000, 'Monto fuera de rango.'),
  unidad_medida: z.enum(['unidad', 'kg', 'g', 'l', 'ml', 'pack']),
  comercio_nombre: z
    .string()
    .trim()
    .min(2, 'Ingresá el nombre del comercio.')
    .max(120, 'Máximo 120 caracteres.')
    .refine(sinDatosDeContacto, 'No incluyas teléfonos, correos ni enlaces.'),
  localidad: z.string().trim().min(2, 'Seleccioná una localidad.').max(80),
  barrio: z.string().trim().min(2, 'Seleccioná un barrio.').max(80),
  direccion_referencia: z
    .string()
    .trim()
    .min(3, 'Indicá calle o referencia física para llegar.')
    .max(180, 'Máximo 180 caracteres.')
    .refine(sinDatosDeContacto, 'Usá solo referencia física, sin teléfonos ni WhatsApp.'),
});

export type ComercioFormInput = z.infer<typeof comercioFormSchema>;
export type OfertaFormInput = z.infer<typeof ofertaFormSchema>;
export type AvisoVecinoFormInput = z.infer<typeof avisoVecinoSchema>;
