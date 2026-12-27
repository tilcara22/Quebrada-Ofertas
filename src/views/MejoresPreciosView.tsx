import { useMemo } from 'react';
import type { ConfiguracionGlobal, OfertaPublica } from '../types/models.ts';
import { formatearARS, formatearFechaCorta } from '../lib/precios.ts';
import { GuardaAndina } from '../components/ui/GuardaAndina.tsx';

interface MejoresPreciosViewProps {
  config: ConfiguracionGlobal;
  ofertasPublicas: OfertaPublica[];
  onVerDetalle: (oferta: OfertaPublica) => void;
  onIrComercio: (slug: string) => void;
}

export function MejoresPreciosView({
  config,
  ofertasPublicas,
  onVerDetalle,
  onIrComercio,
}: MejoresPreciosViewProps) {
  const comparaciones = useMemo(() => {
    return config.etiquetas_comparables
      .map((et) => {
        const items = ofertasPublicas
          .filter((o) => o.etiqueta_comparable === et.slug)
          .sort((a, b) => a.precio_actual - b.precio_actual);
        if (items.length === 0) return null;
        const min = items[0].precio_actual;
        const max = items[items.length - 1].precio_actual;
        return {
          etiqueta: et,
          items,
          min,
          max,
          brecha: max - min,
        };
      })
      .filter((g): g is NonNullable<typeof g> => g !== null);
  }, [config.etiquetas_comparables, ofertasPublicas]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      <header className="max-w-2xl">
        <p className="text-xs font-semibold text-cardon">Canasta básica comparable</p>
        <h1 className="mt-1.5 text-3xl sm:text-4xl font-bold tracking-tight text-obsidiana">
          Mejores precios en la Quebrada
        </h1>
        <p className="mt-2.5 text-base text-tierra leading-relaxed">
          Ordenamos los productos esenciales de menor a mayor entre todos los comercios activos. El mejor precio se marca automáticamente cuando hay dos o más opciones vigentes.
        </p>
      </header>

      <GuardaAndina />

      {comparaciones.length === 0 ? (
        <div className="bg-salinas border border-piedra rounded-xl p-8 text-center">
          <p className="text-sm text-tierra">Todavía no hay productos de canasta básica cargados para comparar.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {comparaciones.map(({ etiqueta, items, min, max, brecha }) => (
            <section
              key={etiqueta.slug}
              className="bg-salinas border border-piedra rounded-xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-piedra flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-adobe-soft/50">
                <div>
                  <h2 className="text-lg font-semibold text-obsidiana">{etiqueta.nombre}</h2>
                  <p className="text-xs text-ceniza tabular-nums">
                    {items.length} {items.length === 1 ? 'comercio publicando' : 'comercios comparados'}
                    {brecha > 0 && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="text-cardon font-semibold">
                          Diferencia de {formatearARS(brecha)} entre el menor y el mayor
                        </span>
                      </>
                    )}
                  </p>
                </div>
                <div className="text-sm tabular-nums text-tierra">
                  Desde <strong className="text-cardon font-bold">{formatearARS(min)}</strong>
                  {max > min && <span className="text-ceniza"> hasta {formatearARS(max)}</span>}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-piedra text-left text-xs text-ceniza font-medium">
                      <th className="px-5 py-2.5">Producto y marca</th>
                      <th className="px-5 py-2.5">Comercio y barrio</th>
                      <th className="px-5 py-2.5 text-right">Precio</th>
                      <th className="px-5 py-2.5 text-right">Vigencia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-piedra">
                    {items.map((item) => {
                      const diferencia = item.precio_actual - min;
                      return (
                        <tr
                          key={item.id}
                          onClick={() => onVerDetalle(item)}
                          className="hover:bg-adobe/70 transition-colors cursor-pointer"
                        >
                          <td className="px-5 py-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium text-obsidiana">{item.titulo}</span>
                              {item.es_mejor_precio_comparable && (
                                <span className="px-2 py-0.5 text-xs font-semibold rounded bg-cardon-soft text-cardon">
                                  Mejor precio
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-ceniza">{item.marca}</p>
                          </td>
                          <td className="px-5 py-3">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onIrComercio(item.comercio_slug);
                              }}
                              className="font-medium text-obsidiana hover:text-terracota transition-colors cursor-pointer"
                            >
                              {item.comercio_nombre}
                            </button>
                            <p className="text-xs text-ceniza">
                              {item.barrio}, {item.localidad}
                            </p>
                          </td>
                          <td className="px-5 py-3 text-right tabular-nums whitespace-nowrap">
                            <p className="font-bold text-obsidiana text-base">{formatearARS(item.precio_actual)}</p>
                            {diferencia > 0 && (
                              <p className="text-xs text-ceniza">+{formatearARS(diferencia)} vs. menor</p>
                            )}
                          </td>
                          <td className="px-5 py-3 text-right text-xs text-ceniza tabular-nums whitespace-nowrap">
                            Hasta {formatearFechaCorta(item.fecha_fin)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
