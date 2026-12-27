import { useState } from 'react';
import { ChevronDown, ChevronUp, Clock, MapPin, ThumbsDown, ThumbsUp } from 'lucide-react';
import type { AvisoVecinoConScore } from '../../types/models.ts';
import { formatearARS } from '../../lib/precios.ts';
import {
  MAX_DESACTUALIZADOS_VISIBLE,
  tiempoRestanteAviso,
  type TipoVotoAviso,
} from '../../lib/avisos.ts';

interface TarjetaAvisoVecinoProps {
  aviso: AvisoVecinoConScore;
  votoActual?: TipoVotoAviso;
  votando?: boolean;
  onVotar: (aviso: AvisoVecinoConScore, tipo: TipoVotoAviso) => void;
}

export function TarjetaAvisoVecino({
  aviso,
  votoActual,
  votando = false,
  onVotar,
}: TarjetaAvisoVecinoProps) {
  const [expandida, setExpandida] = useState(false);
  const restante = tiempoRestanteAviso(aviso.venceEn);
  const porVencer = aviso.venceEn.getTime() - Date.now() < 12 * 60 * 60 * 1000;

  return (
    <article className="bg-salinas border border-piedra rounded-xl overflow-hidden transition-colors hover:border-piedra-dark">
      {/* Cabecera compacta: contraída muestra solo producto y precio */}
      <button
        type="button"
        onClick={() => setExpandida((v) => !v)}
        aria-expanded={expandida}
        aria-controls={`aviso-detalle-${aviso.id}`}
        className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-terracota/40"
      >
        <h3 className="text-[15px] leading-snug font-semibold text-obsidiana min-w-0 truncate">
          {aviso.producto}
        </h3>
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="text-lg font-bold tracking-tight text-obsidiana tabular-nums whitespace-nowrap">
            {formatearARS(aviso.precio_reportado)}
          </span>
          {expandida ? (
            <ChevronUp className="w-4 h-4 text-ceniza" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 text-ceniza" aria-hidden="true" />
          )}
        </div>
      </button>

      {/* Detalle desplegable a pedido del vecino */}
      {expandida && (
        <div
          id={`aviso-detalle-${aviso.id}`}
          className="px-4 pb-4 pt-3 border-t border-piedra flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-ceniza font-medium">
              Dato vecinal
              <span className="mx-1.5" aria-hidden="true">·</span>
              {aviso.categoria}
            </span>
            <span
              className={`inline-flex items-center gap-1 tabular-nums whitespace-nowrap ${
                porVencer ? 'text-ocre font-semibold' : 'text-ceniza'
              }`}
            >
              <Clock className="w-3 h-3" aria-hidden="true" />
              {restante}
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-3 text-xs">
            <p className="text-tierra">
              Marca / detalle: <strong className="font-medium text-obsidiana">{aviso.marca}</strong>
            </p>
            <span className="text-ceniza whitespace-nowrap">por {aviso.unidad_medida}</span>
          </div>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold tabular-nums">
            <span
              className={
                aviso.es_mas_elegido
                  ? 'px-2 py-0.5 rounded bg-cardon-soft text-cardon'
                  : 'text-cardon'
              }
            >
              {aviso.etiqueta_confianza}
            </span>
            {aviso.desactualizados > 0 && (
              <span className="text-ocre font-medium">
                {aviso.desactualizados}/{MAX_DESACTUALIZADOS_VISIBLE} aviso de cambio
              </span>
            )}
          </div>

          <div className="pt-3 border-t border-piedra text-xs text-tierra flex items-start gap-2">
            <MapPin className="w-3.5 h-3.5 text-terracota shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-semibold text-obsidiana">{aviso.comercio_nombre}</p>
              <p className="text-ceniza">{aviso.direccion_referencia}</p>
              <p className="text-ceniza">
                Barrio {aviso.barrio}, {aviso.localidad}
              </p>
            </div>
          </div>

          <div className="pt-1 flex items-center gap-2">
            <button
              type="button"
              disabled={Boolean(votoActual) || votando}
              onClick={() => onVotar(aviso, 'confirmar')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:cursor-default tabular-nums ${
                votoActual === 'confirmar'
                  ? 'bg-cardon text-white border-cardon'
                  : 'bg-adobe-soft text-obsidiana border-piedra hover:bg-cardon-soft hover:text-cardon disabled:opacity-60'
              }`}
            >
              <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
              Sigue igual ({aviso.confirmaciones})
            </button>

            <button
              type="button"
              disabled={Boolean(votoActual) || votando}
              onClick={() => onVotar(aviso, 'desactualizado')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer disabled:cursor-default tabular-nums ${
                votoActual === 'desactualizado'
                  ? 'bg-ocre text-white border-ocre'
                  : 'bg-salinas text-tierra border-piedra hover:bg-ocre-soft hover:text-ocre disabled:opacity-60'
              }`}
              title="Con 3 avisos de cambio se oculta automáticamente"
            >
              <ThumbsDown className="w-3.5 h-3.5" aria-hidden="true" />
              Ya subió ({aviso.desactualizados})
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
