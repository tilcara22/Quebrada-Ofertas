import { useMemo, useState, type FormEvent } from 'react';
import { Loader2, Megaphone, Search, SlidersHorizontal, Sparkles, Store, X } from 'lucide-react';
import type { ConfiguracionGlobal, OfertaPublica, OrdenOferta } from '../types/models.ts';
import { buscarOfertasPublicas } from '../lib/busqueda.ts';
import { formatearARS } from '../lib/precios.ts';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';
import { GuardaAndina } from '../components/ui/GuardaAndina.tsx';
import { TarjetaOferta } from '../components/ofertas/TarjetaOferta.tsx';

interface VidrieraViewProps {
  config: ConfiguracionGlobal;
  ofertasPublicas: OfertaPublica[];
  cantidadAvisosVecinos: number;
  cargando: boolean;
  usandoVistaPrevia: boolean;
  onVerDetalle: (oferta: OfertaPublica) => void;
  onIrComercio: (slug: string) => void;
  onIrMejoresPrecios: () => void;
  onIrAvisos: () => void;
  onAbrirNuevoAviso: (localidadSugerida?: string) => void;
  onIrIngresar: () => void;
}

interface InterpretacionIA {
  keywords: string;
  localidad: string;
  barrio: string;
  categoria: string;
  orden: OrdenOferta;
  soloMejorPrecio: boolean;
  maxPrecio: number | null;
  explicacion: string;
}

export function VidrieraView({
  config,
  ofertasPublicas,
  cantidadAvisosVecinos,
  cargando,
  usandoVistaPrevia,
  onVerDetalle,
  onIrComercio,
  onIrMejoresPrecios,
  onIrAvisos,
  onAbrirNuevoAviso,
  onIrIngresar,
}: VidrieraViewProps) {
  const isOnline = useOnlineStatus();
  const [busqueda, setBusqueda] = useState('');
  const [categoria, setCategoria] = useState('');
  const [localidad, setLocalidad] = useState('');
  const [barrio, setBarrio] = useState('');
  const [soloMejorPrecio, setSoloMejorPrecio] = useState(false);
  const [maxPrecio, setMaxPrecio] = useState<number | null>(null);
  const [orden, setOrden] = useState<OrdenOferta>('menor_precio');
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);

  const [interpretandoIA, setInterpretandoIA] = useState(false);
  const [resumenIA, setResumenIA] = useState<string | null>(null);
  const [errorIA, setErrorIA] = useState<string | null>(null);

  const barriosDisponibles = useMemo(() => {
    if (!localidad) return [];
    const found = config.localidades_barrios.find((l) => l.localidad === localidad);
    return found?.barrios ?? [];
  }, [config.localidades_barrios, localidad]);

  const resultados = useMemo(
    () =>
      buscarOfertasPublicas(ofertasPublicas, {
        q: busqueda,
        categoria,
        localidad,
        barrio,
        soloMejorPrecio,
        maxPrecio,
        orden,
      }),
    [ofertasPublicas, busqueda, categoria, localidad, barrio, soloMejorPrecio, maxPrecio, orden]
  );

  const hayFiltrosActivos = Boolean(
    busqueda || categoria || localidad || barrio || soloMejorPrecio || maxPrecio !== null
  );

  const limpiarFiltros = () => {
    setBusqueda('');
    setCategoria('');
    setLocalidad('');
    setBarrio('');
    setSoloMejorPrecio(false);
    setMaxPrecio(null);
    setOrden('menor_precio');
    setResumenIA(null);
    setErrorIA(null);
  };

  const cantidadMejores = useMemo(
    () => ofertasPublicas.filter((o) => o.es_mejor_precio_comparable).length,
    [ofertasPublicas]
  );

  const interpretarConIA = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    const consulta = busqueda.trim();
    if (consulta.length < 2) return;

    if (!isOnline) {
      setErrorIA('Sin conexión: usamos el buscador local instantáneo.');
      return;
    }

    setInterpretandoIA(true);
    setErrorIA(null);
    setResumenIA(null);

    try {
      const resp = await fetch('/api/buscar-ia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          consulta,
          localidades: config.localidades_barrios.map((l) => l.localidad),
          categorias: config.categorias,
        }),
      });
      const data = (await resp.json()) as {
        interpretacion?: InterpretacionIA;
        error?: string;
      };

      if (!resp.ok || !data.interpretacion) {
        setErrorIA(data.error || 'No se pudo interpretar la búsqueda con IA.');
        return;
      }

      const it = data.interpretacion;
      setBusqueda(it.keywords);
      setLocalidad(it.localidad);
      if (it.localidad && it.barrio) {
        const locObj = config.localidades_barrios.find((l) => l.localidad === it.localidad);
        const barrioValido = locObj?.barrios.find(
          (b) => b.toLowerCase() === it.barrio.toLowerCase()
        );
        setBarrio(barrioValido ?? '');
      } else {
        setBarrio('');
      }
      setCategoria(it.categoria);
      setOrden(it.orden);
      setSoloMejorPrecio(it.soloMejorPrecio);
      setMaxPrecio(it.maxPrecio);
      setResumenIA(it.explicacion);
    } catch {
      setErrorIA('No pudimos conectar con el servicio de IA. Seguí usando la búsqueda directa.');
    } finally {
      setInterpretandoIA(false);
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Encabezado minimalista sin imagen — carga instantánea y lectura clara bajo sol */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-5">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-cardon tracking-wide">
            Guía de compra presencial · Quebrada de Humahuaca
          </p>
          <h1 className="mt-1.5 text-3xl sm:text-4xl font-bold tracking-tight text-obsidiana leading-tight">
            Precios claros en tu pueblo, antes de salir de casa.
          </h1>
        </div>

        {/* Buscador inteligente + Interpretación con Gemini (servidor) */}
        <form onSubmit={interpretarConIA} className="space-y-2.5 max-w-3xl">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex items-center flex-1">
              <Search className="w-5 h-5 text-ceniza absolute left-4 pointer-events-none" aria-hidden="true" />
              <input
                type="search"
                value={busqueda}
                onChange={(e) => {
                  const val = e.target.value;
                  setBusqueda(val);
                  if (resumenIA) setResumenIA(null);
                  if (errorIA) setErrorIA(null);
                  if (val.trim() && orden === 'menor_precio') {
                    setOrden('relevancia');
                  }
                }}
                placeholder="Ej: yerba barata en Tilcara, garrafa mejor precio, aceite menos de 3500..."
                aria-label="Buscar ofertas en la Quebrada"
                className="w-full pl-12 pr-10 py-3 bg-salinas border border-piedra-dark rounded-xl text-base text-obsidiana placeholder:text-ceniza focus:outline-none focus:ring-2 focus:ring-terracota/35 focus:border-terracota"
              />
              {busqueda && (
                <button
                  type="button"
                  onClick={() => {
                    setBusqueda('');
                    setResumenIA(null);
                    setErrorIA(null);
                  }}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-3 p-1 text-ceniza hover:text-obsidiana cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={interpretandoIA || busqueda.trim().length < 2}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium bg-obsidiana text-adobe rounded-xl hover:bg-tierra transition-colors disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {interpretandoIA ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Interpretando...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  Buscar con IA
                </>
              )}
            </button>
          </div>

          {resumenIA && (
            <div role="status" className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-cardon-soft text-cardon rounded-lg text-xs font-medium">
              <span>{resumenIA}{maxPrecio ? ` · Hasta ${formatearARS(maxPrecio)}` : ''}</span>
              <button
                type="button"
                onClick={limpiarFiltros}
                className="underline font-semibold cursor-pointer whitespace-nowrap"
              >
                Quitar
              </button>
            </div>
          )}

          {errorIA && (
            <p role="alert" className="text-xs text-terracota-dark font-medium px-1">
              {errorIA}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-tierra">
            <span className="tabular-nums">{ofertasPublicas.length} ofertas vigentes</span>
            <span aria-hidden="true" className="text-piedra-dark">·</span>
            <button
              type="button"
              onClick={onIrMejoresPrecios}
              className="font-semibold text-cardon hover:underline cursor-pointer tabular-nums"
            >
              {cantidadMejores} mejores precios de canasta básica
            </button>
            {usandoVistaPrevia && (
              <>
                <span aria-hidden="true" className="text-piedra-dark">·</span>
                <span className="text-ceniza">Catálogo de referencia</span>
              </>
            )}
          </div>
        </form>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <GuardaAndina />
      </div>

      {/* Filtros unificados (incluye Localidad por defecto "Toda la Quebrada") + Resultados */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-16 space-y-6">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3 sm:hidden">
            <button
              type="button"
              onClick={() => setFiltrosAbiertos((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-salinas border border-piedra rounded-lg text-obsidiana cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              {filtrosAbiertos ? 'Ocultar filtros' : 'Filtros'}
              {hayFiltrosActivos ? ' (activos)' : ''}
            </button>
            {hayFiltrosActivos && (
              <button
                type="button"
                onClick={limpiarFiltros}
                className="text-xs font-semibold text-terracota hover:underline cursor-pointer"
              >
                Limpiar
              </button>
            )}
          </div>

          <div
            className={`${
              filtrosAbiertos ? 'grid' : 'hidden sm:grid'
            } grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3`}
          >
            <select
              value={localidad}
              onChange={(e) => {
                setLocalidad(e.target.value);
                setBarrio('');
              }}
              aria-label="Filtrar por localidad"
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
              value={barrio}
              onChange={(e) => setBarrio(e.target.value)}
              disabled={!localidad}
              aria-label="Filtrar por barrio"
              className="w-full px-3.5 py-2.5 bg-salinas border border-piedra rounded-lg text-sm text-obsidiana disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-terracota/30"
            >
              <option value="">
                {localidad ? `Barrios de ${localidad}` : 'Todos los barrios'}
              </option>
              {barriosDisponibles.map((b) => (
                <option key={b} value={b}>
                  Barrio {b}
                </option>
              ))}
            </select>

            <select
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              aria-label="Filtrar por categoría"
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
              onChange={(e) => setOrden(e.target.value as OrdenOferta)}
              aria-label="Ordenar resultados"
              className="w-full px-3.5 py-2.5 bg-salinas border border-piedra rounded-lg text-sm text-obsidiana focus:outline-none focus:ring-2 focus:ring-terracota/30"
            >
              <option value="menor_precio">Orden: Menor precio</option>
              <option value="mayor_descuento">Orden: Mayor descuento</option>
              <option value="por_vencer">Orden: Próximas a vencer</option>
              <option value="relevancia">Orden: Relevancia</option>
            </select>

            <button
              type="button"
              onClick={() => setSoloMejorPrecio((v) => !v)}
              aria-pressed={soloMejorPrecio}
              className={`w-full px-3.5 py-2.5 rounded-lg text-sm font-medium border transition-colors cursor-pointer whitespace-nowrap truncate ${
                soloMejorPrecio
                  ? 'bg-cardon text-white border-cardon'
                  : 'bg-salinas text-cardon border-piedra hover:bg-cardon-soft'
              }`}
            >
              {soloMejorPrecio ? 'Solo mejor precio' : 'Mejor precio'}
            </button>
          </div>
        </div>

        {/* Resumen de resultados y limpiar */}
        <div className="flex items-center justify-between gap-4 border-b border-piedra pb-3 text-sm">
          <p className="text-tierra tabular-nums">
            <strong className="text-obsidiana font-semibold">{resultados.length}</strong>{' '}
            {resultados.length === 1 ? 'oferta encontrada' : 'ofertas encontradas'}
            {busqueda ? ` para "${busqueda}"` : ''}
            {localidad ? ` en ${localidad}` : ' en toda la Quebrada'}
            {barrio ? `, Barrio ${barrio}` : ''}
            {maxPrecio ? ` hasta ${formatearARS(maxPrecio)}` : ''}
          </p>
          {hayFiltrosActivos && (
            <button
              type="button"
              onClick={limpiarFiltros}
              className="hidden sm:inline text-xs font-semibold text-terracota hover:underline cursor-pointer whitespace-nowrap"
            >
              Limpiar filtros
            </button>
          )}
        </div>

        {/* Invitación compacta a avisos vecinales (48 h) */}
        <div className="bg-adobe-soft border border-piedra rounded-xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <Megaphone className="w-4 h-4 text-terracota shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <p className="text-sm text-obsidiana">
              ¿Viste algo más barato en un local que todavía no publica?{' '}
              <span className="text-tierra">Avisalo en segundos (dura 48 h).</span>
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onIrAvisos}
              className="px-3.5 py-2 text-xs font-medium bg-salinas border border-piedra text-obsidiana rounded-lg hover:bg-piedra/50 transition-colors whitespace-nowrap cursor-pointer tabular-nums"
            >
              Ver {cantidadAvisosVecinos} {cantidadAvisosVecinos === 1 ? 'aviso' : 'avisos'}
            </button>
            <button
              type="button"
              onClick={() => onAbrirNuevoAviso(localidad)}
              className="px-3.5 py-2 text-xs font-medium bg-terracota text-white rounded-lg hover:bg-terracota-dark transition-colors whitespace-nowrap cursor-pointer"
            >
              Avisar precio
            </button>
          </div>
        </div>

        {/* Grilla de ofertas */}
        {cargando ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-salinas border border-piedra rounded-xl p-4 space-y-3 animate-pulse">
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-xl bg-adobe-soft shrink-0" />
                  <div className="flex-1 space-y-2 pt-1">
                    <div className="h-3 w-1/2 bg-adobe-soft rounded" />
                    <div className="h-4 w-4/5 bg-adobe-soft rounded" />
                  </div>
                </div>
                <div className="h-7 w-1/3 bg-adobe-soft rounded" />
                <div className="h-3 w-2/3 bg-adobe-soft rounded" />
              </div>
            ))}
          </div>
        ) : resultados.length === 0 ? (
          <div className="bg-salinas border border-piedra rounded-xl p-10 text-center max-w-xl mx-auto">
            <h2 className="text-xl font-semibold text-obsidiana">No encontramos ofertas con esos filtros</h2>
            <p className="mt-2 text-sm text-tierra">
              Probá buscando otro producto o ampliando la búsqueda a toda la Quebrada de Humahuaca.
            </p>
            <button
              type="button"
              onClick={limpiarFiltros}
              className="mt-5 px-5 py-2.5 text-sm font-medium bg-terracota text-white rounded-lg hover:bg-terracota-dark transition-colors cursor-pointer"
            >
              Ver todas las ofertas
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {resultados.map((oferta) => (
              <TarjetaOferta
                key={oferta.id}
                oferta={oferta}
                onVerDetalle={onVerDetalle}
                onIrComercio={onIrComercio}
              />
            ))}
          </div>
        )}

        {/* Convocatoria sobria a comercios de la Quebrada */}
        <div className="bg-salinas border border-piedra rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3 max-w-2xl">
            <Store className="w-5 h-5 text-cardon shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-obsidiana">
                ¿Tenés un comercio en la Quebrada?
              </h2>
              <p className="mt-1 text-sm text-tierra">
                Publicá tus ofertas oficiales sin costo inicial para que los vecinos de tu barrio y pueblos cercanos vean precios claros antes de salir.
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
        </div>
      </section>
    </div>
  );
}
