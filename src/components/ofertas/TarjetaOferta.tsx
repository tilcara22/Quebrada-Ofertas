import type { OfertaPublica } from '../../types/models.ts';
import { diasHastaVencimiento, formatearARS, formatearFechaCorta } from '../../lib/precios.ts';
import { MiniaturaCategoria } from '../ui/MiniaturaCategoria.tsx';

interface TarjetaOfertaProps {
  oferta: OfertaPublica;
  onVerDetalle: (oferta: OfertaPublica) => void;
  onIrComercio: (slug: string) => void;
}

export function TarjetaOferta({ oferta, onVerDetalle, onIrComercio }: TarjetaOfertaProps) {
  const diasRestantes = diasHastaVencimiento(oferta.fecha_fin);
  const vencePronto = diasRestantes !== null && diasRestantes <= 2;

  return (
    <article className="group bg-salinas border border-piedra rounded-xl p-4 flex flex-col gap-3 transition-transform duration-200 hover:-translate-y-0.5 hover:border-piedra-dark focus-within:ring-2 focus-within:ring-terracota/40">
      {/* Encabezado compacto: miniatura ilustrativa por categoría + Producto y marca */}
      <button
        type="button"
        onClick={() => onVerDetalle(oferta)}
        className="flex items-start gap-3 text-left cursor-pointer"
        aria-label={`Ver detalles de ${oferta.titulo}`}
      >
        <MiniaturaCategoria categoria={oferta.categoria} size="md" />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-ceniza truncate">
            {oferta.marca}
            <span className="mx-1.5" aria-hidden="true">·</span>
            {oferta.categoria}
          </p>
          <h3 className="mt-0.5 text-[16px] leading-snug font-semibold text-obsidiana group-hover:text-terracota transition-colors">
            {oferta.titulo}
          </h3>
        </div>
      </button>

      {/* Precio grande tabular + anterior tachado */}
      <div className="flex items-baseline gap-2.5 flex-wrap">
        <span className="text-2xl font-bold tracking-tight text-obsidiana tabular-nums">
          {formatearARS(oferta.precio_actual)}
        </span>
        {oferta.precio_anterior !== null && oferta.precio_anterior > oferta.precio_actual && (
          <span className="text-sm text-ceniza line-through tabular-nums">
            {formatearARS(oferta.precio_anterior)}
          </span>
        )}
        <span className="text-xs text-ceniza">/ {oferta.unidad_medida}</span>
      </div>

      {/* Ahorro / Mejor precio / Vence pronto */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold tabular-nums min-h-[18px]">
        {oferta.es_mejor_precio_comparable && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-cardon-soft text-cardon">
            Mejor precio
          </span>
        )}
        {oferta.porcentaje_descuento >= 10 && (
          <span className="text-terracota">
            -{Math.round(oferta.porcentaje_descuento)}% · Ahorrás {formatearARS(oferta.ahorro_monto)}
          </span>
        )}
        {!oferta.es_mejor_precio_comparable &&
          oferta.porcentaje_descuento < 10 &&
          oferta.ahorro_monto > 0 && (
            <span className="text-cardon">
              Ahorrás {formatearARS(oferta.ahorro_monto)}
            </span>
          )}
        {vencePronto && (
          <span className="text-ocre font-semibold">
            {diasRestantes !== null && diasRestantes <= 1
              ? 'Último día'
              : `Vence en ${diasRestantes} días`}
          </span>
        )}
      </div>

      {/* Comercio, Barrio y Vigencia (sin datos de contacto) */}
      <div className="mt-auto pt-3 border-t border-piedra text-xs text-tierra flex flex-col gap-0.5">
        <button
          type="button"
          onClick={() => onIrComercio(oferta.comercio_slug)}
          className="text-left font-medium text-obsidiana hover:text-terracota transition-colors truncate cursor-pointer"
        >
          {oferta.comercio_nombre}
        </button>
        <p className="text-ceniza truncate tabular-nums">
          Barrio {oferta.barrio}, {oferta.localidad}
          <span className="mx-1.5" aria-hidden="true">·</span>
          Hasta {formatearFechaCorta(oferta.fecha_fin)}
        </p>
      </div>
    </article>
  );
}
