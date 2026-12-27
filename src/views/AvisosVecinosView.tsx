import { useMemo, useState } from 'react';
import { Plus, Store } from 'lucide-react';
import type { AvisoVecinoConScore, ConfiguracionGlobal } from '../types/models.ts';
import type { TipoVotoAviso } from '../lib/avisos.ts';
import { GuardaAndina } from '../components/ui/GuardaAndina.tsx';
import { TarjetaAvisoVecino } from '../components/avisos/TarjetaAvisoVecino.tsx';

type OrdenAvisos = 'puntaje' | 'menor_precio' | 'recientes' | 'por_vencer';

interface AvisosVecinosViewProps {
  config: ConfiguracionGlobal;
  avisos: AvisoVecinoConScore[];
  votosLocales: Record<string, TipoVotoAviso>;
  votandoId: string | null;
  usandoVistaPrevia: boolean;
  onAbrirNuevoAviso: (localidadSugerida?: string) => void;
  onVotar: (aviso: AvisoVecinoConScore, tipo: TipoVotoAviso) => void;
  onIrIngresar: () => void;
}

export function AvisosVecinosView({
  config,
  avisos,
  votosLocales,
  votandoId,
  usandoVistaPrevia,
  onAbrirNuevoAviso,
  onVotar,
  onIrIngresar,
}: AvisosVecinosViewProps) {
  const [localidad, setLocalidad] = useState('');
  const [categoria, setCategoria] = useState('');
  const [orden, setOrden] = useState<OrdenAvisos>('puntaje');

  const filtrados = useMemo(() => {
    const lista = avisos.filter((a) => {
      if (localidad && a.localidad !== localidad) return false;
      if (categoria && a.categoria !== categoria) return false;
      return true;
    });

    return lista.sort((a, b) => {
      if (orden === 'menor_precio') return a.precio_reportado - b.precio_reportado;
      if (orden === 'recientes') return b.creadoEn.getTime() - a.creadoEn.getTime();
      if (orden === 'por_vencer') return a.venceEn.getTime() - b.venceEn.getTime();
      // puntaje DESC, confirmaciones DESC
      if (b.puntaje !== a.puntaje) return b.puntaje - a.puntaje;
      return b.confirmaciones - a.confirmaciones;
    });
  }, [avisos, localidad, categoria, orden]);

  const comerciosUnicos = useMemo(() => {
    const set = new Set(avisos.map((a) => `${a.comercio_nombre.toLowerCase()}|${a.localidad.toLowerCase()}`));
    return set.size;
  }, [avisos]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-5">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-cardon">
            Quebrada de Humahuaca · Avisos vigentes por 48 horas
          </p>
          <h1 className="mt-1.5 text-3xl sm:text-4xl font-bold tracking-tight text-obsidiana">
            Precios más baratos recomendados por vecinos
          </h1>
          <p className="mt-2.5 text-base text-tierra leading-relaxed">
            Tocá cualquier producto para ver en qué comercio está y confirmar si sigue igual. Si encontraste algo más barato, compartilo en segundos.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onAbrirNuevoAviso(localidad)}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium bg-terracota text-white rounded-xl hover:bg-terracota-dark transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Avisar un precio
        </button>
      </header>

      <GuardaAndina />

      {/* Filtros minimalistas alineados con la vidriera */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-3xl">
        <select
          value={localidad}
          onChange={(e) => setLocalidad(e.target.value)}
          aria-label="Filtrar avisos por localidad"
          className="w-full px-3.5 py-2.5 bg-salinas border border-piedra rounded-lg text-sm text-obsidiana focus:outline-none focus:ring-2 focus:ring-terracota/30"
        >
          <option value="">Toda la Quebrada</option>
          {config.localidades_barrios.map((loc) => (
            <option key={loc.localidad} value={loc.localidad}>
              {loc.localidad}
            </option>
          ))}
        </select>

        <select
          value={categoria}
          onChange={(e) => setCategoria(e.target.value)}
          aria-label="Filtrar avisos por categoría"
          className="w-full px-3.5 py-2.5 bg-salinas border border-piedra rounded-lg text-sm text-obsidiana focus:outline-none focus:ring-2 focus:ring-terracota/30"
        >
          <option value="">Todas las categorías</option>
          {config.categorias.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          value={orden}
          onChange={(e) => setOrden(e.target.value as OrdenAvisos)}
          aria-label="Ordenar avisos"
          className="w-full px-3.5 py-2.5 bg-salinas border border-piedra rounded-lg text-sm text-obsidiana focus:outline-none focus:ring-2 focus:ring-terracota/30"
        >
          <option value="puntaje">Orden: Más confiables</option>
          <option value="menor_precio">Orden: Menor precio</option>
          <option value="recientes">Orden: Más recientes</option>
          <option value="por_vencer">Orden: Próximos a vencer</option>
        </select>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-tierra border-b border-piedra pb-3 tabular-nums">
        <span>
          <strong className="text-obsidiana font-semibold">{filtrados.length}</strong>{' '}
          {filtrados.length === 1 ? 'aviso vigente' : 'avisos vigentes'}
          {localidad ? ` en ${localidad}` : ' en toda la Quebrada'}
          {usandoVistaPrevia ? ' · Vista de ejemplo' : ''}
        </span>
        <span className="text-ceniza">
          Con 3 avisos de "Ya subió" o pasadas las 48 h, el dato se oculta solo.
        </span>
      </div>

      {filtrados.length === 0 ? (
        <div className="bg-salinas border border-piedra rounded-xl p-10 text-center max-w-xl mx-auto space-y-3">
          <h2 className="text-xl font-semibold text-obsidiana">No hay avisos activos con esos filtros</h2>
          <p className="text-sm text-tierra">
            ¿Viste un buen precio recientemente en {localidad || 'tu pueblo'}? Sé el primero en avisarles a tus vecinos.
          </p>
          <button
            type="button"
            onClick={() => onAbrirNuevoAviso(localidad)}
            className="mt-2 px-5 py-2.5 text-sm font-medium bg-terracota text-white rounded-lg hover:bg-terracota-dark cursor-pointer"
          >
            Avisar un precio
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 items-start">
          {filtrados.map((aviso) => (
            <TarjetaAvisoVecino
              key={aviso.id}
              aviso={aviso}
              votoActual={votosLocales[aviso.id]}
              votando={votandoId === aviso.id}
              onVotar={onVotar}
            />
          ))}
        </div>
      )}

      {/* Llamado comercial para que los comercios recomendados se sumen al proyecto */}
      <section className="bg-adobe-soft border border-piedra rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3 max-w-2xl">
          <Store className="w-5 h-5 text-terracota shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-obsidiana">
              ¿Sos comerciante y los vecinos ya te recomiendan acá?
            </h2>
            <p className="mt-1 text-sm text-tierra">
              Hoy hay <strong className="text-obsidiana tabular-nums">{comerciosUnicos} comercios</strong> recomendados por la comunidad. Sumate gratis con el plan Inicial para publicar tus precios oficiales y que no venzan a las 48 horas.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onIrIngresar}
          className="px-4 py-2.5 text-sm font-medium bg-obsidiana text-adobe rounded-lg hover:bg-tierra transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Sumar mi comercio
        </button>
      </section>
    </div>
  );
}
