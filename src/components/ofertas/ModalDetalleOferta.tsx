import { useEffect } from 'react';
import { Calendar, MapPin, Store, X } from 'lucide-react';
import type { OfertaPublica } from '../../types/models.ts';
import { diasHastaVencimiento, formatearARS, formatearFechaCompleta } from '../../lib/precios.ts';
import { MiniaturaCategoria } from '../ui/MiniaturaCategoria.tsx';

interface ModalDetalleOfertaProps {
  oferta: OfertaPublica | null;
  nombreEtiqueta?: string;
  onCerrar: () => void;
  onIrComercio: (slug: string) => void;
}

export function ModalDetalleOferta({
  oferta,
  nombreEtiqueta,
  onCerrar,
  onIrComercio,
}: ModalDetalleOfertaProps) {
  useEffect(() => {
    if (!oferta) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCerrar();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [oferta, onCerrar]);

  if (!oferta) return null;

  const diasRestantes = diasHastaVencimiento(oferta.fecha_fin);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-obsidiana/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-oferta-titulo"
      onClick={onCerrar}
    >
      <div
        className="w-full max-w-lg bg-salinas border border-piedra rounded-xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 overflow-y-auto space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <MiniaturaCategoria categoria={oferta.categoria} size="lg" />
              <div className="min-w-0">
                <p className="text-xs text-ceniza">
                  {oferta.marca}
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  {oferta.categoria}
                  {nombreEtiqueta ? ` · Canasta: ${nombreEtiqueta}` : ''}
                </p>
                <h2 id="modal-oferta-titulo" className="mt-1 text-xl sm:text-2xl font-semibold text-obsidiana leading-snug">
                  {oferta.titulo}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onCerrar}
              aria-label="Cerrar detalle"
              className="p-1.5 text-ceniza hover:text-obsidiana cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="py-4 border-y border-piedra flex items-baseline justify-between gap-4 flex-wrap">
            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-bold text-obsidiana tabular-nums">
                {formatearARS(oferta.precio_actual)}
              </span>
              {oferta.precio_anterior !== null && oferta.precio_anterior > oferta.precio_actual && (
                <span className="text-base text-ceniza line-through tabular-nums">
                  {formatearARS(oferta.precio_anterior)}
                </span>
              )}
              <span className="text-sm text-ceniza">/ {oferta.unidad_medida}</span>
            </div>
            <div className="text-right text-sm font-semibold tabular-nums">
              {oferta.es_mejor_precio_comparable && (
                <p className="text-cardon">Mejor precio comparable</p>
              )}
              {oferta.ahorro_monto > 0 && (
                <p className="text-terracota">
                  Ahorrás {formatearARS(oferta.ahorro_monto)} (-{Math.round(oferta.porcentaje_descuento)}%)
                </p>
              )}
            </div>
          </div>

          {oferta.descripcion_corta && (
            <p className="text-sm text-tierra leading-relaxed">{oferta.descripcion_corta}</p>
          )}

          <div className="space-y-3 text-sm text-tierra">
            <div className="flex items-start gap-2.5">
              <Store className="w-4 h-4 text-terracota shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold text-obsidiana">{oferta.comercio_nombre}</p>
                <p className="text-xs text-ceniza">Compra presencial en mostrador</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-cardon shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-obsidiana">{oferta.direccion_referencia}</p>
                <p className="text-xs text-ceniza">
                  Barrio {oferta.barrio}, {oferta.localidad}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Calendar className="w-4 h-4 text-ocre shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-obsidiana tabular-nums">
                Válido hasta el {formatearFechaCompleta(oferta.fecha_fin)}
                {diasRestantes !== null && diasRestantes <= 3 && (
                  <span className="ml-2 text-xs font-semibold text-ocre">
                    ({diasRestantes <= 1 ? 'Último día' : `Quedan ${diasRestantes} días`})
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => {
                onCerrar();
                onIrComercio(oferta.comercio_slug);
              }}
              className="flex-1 py-2.5 px-4 text-sm font-medium bg-terracota text-white rounded-lg hover:bg-terracota-dark transition-colors cursor-pointer"
            >
              Ver todas las ofertas de este comercio
            </button>
            <button
              type="button"
              onClick={onCerrar}
              className="py-2.5 px-4 text-sm font-medium text-obsidiana bg-adobe-soft border border-piedra rounded-lg hover:bg-piedra transition-colors cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
