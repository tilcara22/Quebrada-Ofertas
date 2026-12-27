import { useMemo, useState } from 'react';
import { ArrowLeft, MapPin, Store } from 'lucide-react';
import type { Comercio, ConfiguracionGlobal, OfertaPublica } from '../types/models.ts';
import { estaSuscripcionVigente } from '../lib/precios.ts';
import { TarjetaOferta } from '../components/ofertas/TarjetaOferta.tsx';
import { GuardaAndina } from '../components/ui/GuardaAndina.tsx';

interface ComerciosViewProps {
  config: ConfiguracionGlobal;
  comercios: Comercio[];
  ofertasPublicas: OfertaPublica[];
  onIrComercio: (slug: string) => void;
}

export function ComerciosView({
  config,
  comercios,
  ofertasPublicas,
  onIrComercio,
}: ComerciosViewProps) {
  const [localidad, setLocalidad] = useState('');

  const activos = useMemo(
    () =>
      comercios
        .filter((c) => c.estado_comercial === 'activo' && estaSuscripcionVigente(c.suscripcion_vence_en))
        .filter((c) => !localidad || c.localidad === localidad)
        .sort((a, b) => a.localidad.localeCompare(b.localidad) || a.nombre.localeCompare(b.nombre)),
    [comercios, localidad]
  );

  const contarOfertas = (comercioId: string) =>
    ofertasPublicas.filter((o) => o.comercio_id === comercioId).length;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      <header className="max-w-2xl">
        <p className="text-xs font-semibold text-cardon">Guía presencial por localidad</p>
        <h1 className="mt-1.5 text-3xl sm:text-4xl font-bold tracking-tight text-obsidiana">
          Comercios adheridos
        </h1>
        <p className="mt-2.5 text-base text-tierra leading-relaxed">
          Encontrá ubicación y barrio de cada local para acercarte personalmente. No publicamos teléfonos ni mensajería en la vidriera.
        </p>
      </header>

      <div className="max-w-xs">
        <select
          value={localidad}
          onChange={(e) => setLocalidad(e.target.value)}
          aria-label="Filtrar comercios por localidad"
          className="w-full px-3.5 py-2.5 bg-salinas border border-piedra rounded-lg text-sm text-obsidiana focus:outline-none focus:ring-2 focus:ring-terracota/30"
        >
          <option value="">Toda la Quebrada</option>
          {config.localidades_barrios.map((loc) => (
            <option key={loc.localidad} value={loc.localidad}>
              {loc.localidad}
            </option>
          ))}
        </select>
      </div>

      <GuardaAndina />

      {activos.length === 0 ? (
        <div className="bg-salinas border border-piedra rounded-xl p-8 text-center">
          <p className="text-sm text-tierra">No hay comercios activos en esta localidad por el momento.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {activos.map((com) => {
            const total = contarOfertas(com.id);
            return (
              <button
                key={com.id}
                type="button"
                onClick={() => onIrComercio(com.slug)}
                className="text-left bg-salinas border border-piedra rounded-xl p-5 hover:border-piedra-dark transition-colors flex flex-col gap-3 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-ceniza">{com.rubro_principal}</p>
                    <h2 className="mt-0.5 text-lg font-semibold text-obsidiana">{com.nombre}</h2>
                  </div>
                  <Store className="w-5 h-5 text-terracota shrink-0" aria-hidden="true" />
                </div>

                <div className="flex items-start gap-2 text-sm text-tierra">
                  <MapPin className="w-4 h-4 text-cardon shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p>{com.direccion_referencia}</p>
                    <p className="text-xs text-ceniza">Barrio {com.barrio}, {com.localidad}</p>
                  </div>
                </div>

                <div className="mt-auto pt-3 border-t border-piedra flex items-center justify-between text-xs tabular-nums">
                  <span className="font-semibold text-cardon">
                    {total} {total === 1 ? 'oferta vigente' : 'ofertas vigentes'}
                  </span>
                  <span className="text-terracota font-medium">Ver vidriera →</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface ComercioDetalleViewProps {
  comercio: Comercio | null;
  ofertas: OfertaPublica[];
  onVolver: () => void;
  onVerDetalleOferta: (oferta: OfertaPublica) => void;
  onIrComercio: (slug: string) => void;
}

export function ComercioDetalleView({
  comercio,
  ofertas,
  onVolver,
  onVerDetalleOferta,
  onIrComercio,
}: ComercioDetalleViewProps) {
  if (!comercio) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 text-center space-y-4">
        <h1 className="text-2xl font-bold text-obsidiana">Comercio no disponible</h1>
        <p className="text-sm text-tierra">
          Es posible que este comercio haya pausado su suscripción o ya no esté activo en la vidriera.
        </p>
        <button
          type="button"
          onClick={onVolver}
          className="px-4 py-2 text-sm font-medium bg-terracota text-white rounded-lg cursor-pointer"
        >
          Volver a la vidriera
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      <button
        type="button"
        onClick={onVolver}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-tierra hover:text-obsidiana cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Volver
      </button>

      <header className="bg-salinas border border-piedra rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-ceniza">
            {comercio.rubro_principal}
            <span className="mx-1.5" aria-hidden="true">·</span>
            {comercio.localidad}
          </p>
          <h1 className="mt-1 text-3xl font-bold text-obsidiana">{comercio.nombre}</h1>
          <p className="mt-2 text-sm text-tierra flex items-center gap-2">
            <MapPin className="w-4 h-4 text-cardon shrink-0" aria-hidden="true" />
            <span>
              {comercio.direccion_referencia} — Barrio {comercio.barrio}, {comercio.localidad}
            </span>
          </p>
        </div>
        <div className="text-left sm:text-right text-xs text-ceniza space-y-1">
          <p className="font-semibold text-obsidiana tabular-nums text-sm">
            {ofertas.length} {ofertas.length === 1 ? 'oferta vigente' : 'ofertas vigentes'}
          </p>
          <p>Compra presencial en mostrador</p>
        </div>
      </header>

      <GuardaAndina />

      {ofertas.length === 0 ? (
        <div className="bg-salinas border border-piedra rounded-xl p-8 text-center">
          <p className="text-sm text-tierra">Este comercio no tiene ofertas publicadas en este momento.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {ofertas.map((o) => (
            <TarjetaOferta
              key={o.id}
              oferta={o}
              onVerDetalle={onVerDetalleOferta}
              onIrComercio={onIrComercio}
            />
          ))}
        </div>
      )}
    </div>
  );
}
