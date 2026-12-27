export function formatearARS(monto: number): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: monto % 1 === 0 ? 0 : 2,
    minimumFractionDigits: monto % 1 === 0 ? 0 : 2,
  }).format(monto);
}

export function calcularAhorro(
  precioActual: number,
  precioAnterior: number | null | undefined
): { ahorroMonto: number; porcentajeDescuento: number } {
  if (!precioAnterior || precioAnterior <= precioActual || precioActual <= 0) {
    return { ahorroMonto: 0, porcentajeDescuento: 0 };
  }
  const ahorroMonto = Math.round((precioAnterior - precioActual) * 100) / 100;
  const porcentajeDescuento = Math.round(((precioAnterior - precioActual) / precioAnterior) * 1000) / 10;
  return { ahorroMonto, porcentajeDescuento };
}

export function diasHastaVencimiento(fecha: Date | null): number | null {
  if (!fecha) return null;
  const diff = fecha.getTime() - Date.now();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export function formatearFechaCorta(fecha: Date): string {
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: '2-digit',
  }).format(fecha);
}

export function formatearFechaCompleta(fecha: Date): string {
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(fecha);
}

export function slugify(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

export function estaSuscripcionVigente(suscripcionVenceEn: Date | null): boolean {
  if (!suscripcionVenceEn) return true;
  return suscripcionVenceEn.getTime() > Date.now();
}
