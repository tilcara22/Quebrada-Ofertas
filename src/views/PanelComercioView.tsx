import { useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Comercio, ConfiguracionGlobal, Oferta } from '../types/models.ts';
import { estaSuscripcionVigente, formatearARS, formatearFechaCompleta } from '../lib/precios.ts';
import { comercioFormSchema } from '../lib/validators.ts';
import { FormularioOferta } from '../components/comercio/FormularioOferta.tsx';
import { GuardaAndina } from '../components/ui/GuardaAndina.tsx';

interface PanelComercioViewProps {
  config: ConfiguracionGlobal;
  comercio: Comercio | null;
  ofertas: Oferta[];
  onRegistrarComercio: (datos: {
    nombre: string;
    localidad: string;
    barrio: string;
    direccion_referencia: string;
    rubro_principal: string;
  }) => Promise<void>;
  onActualizarPerfil: (datos: {
    nombre: string;
    localidad: string;
    barrio: string;
    direccion_referencia: string;
    rubro_principal: string;
  }) => Promise<void>;
  onGuardarOferta: Parameters<typeof FormularioOferta>[0]['onGuardar'];
  onToggleEstadoOferta: (oferta: Oferta) => Promise<void>;
  onEliminarOferta: (ofertaId: string) => Promise<void>;
}

const ETIQUETA_ESTADO: Record<Comercio['estado_comercial'], { texto: string; clase: string }> = {
  activo: { texto: 'Activo', clase: 'text-cardon bg-cardon-soft' },
  pendiente: { texto: 'Pendiente de habilitación', clase: 'text-ocre bg-ocre-soft' },
  vencido: { texto: 'Suscripción vencida', clase: 'text-terracota bg-terracota/10' },
  suspendido: { texto: 'Suspendido', clase: 'text-terracota bg-terracota/10' },
};

export function PanelComercioView({
  config,
  comercio,
  ofertas,
  onRegistrarComercio,
  onActualizarPerfil,
  onGuardarOferta,
  onToggleEstadoOferta,
  onEliminarOferta,
}: PanelComercioViewProps) {
  const [tab, setTab] = useState<'ofertas' | 'perfil'>('ofertas');
  const [modalAbierto, setModalAbierto] = useState(false);
  const [ofertaEditando, setOfertaEditando] = useState<Oferta | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  // Estado formulario alta / perfil
  const [nombre, setNombre] = useState(comercio?.nombre ?? '');
  const [localidad, setLocalidad] = useState(
    comercio?.localidad ?? config.localidades_barrios[4]?.localidad ?? 'Tilcara'
  );
  const [barrio, setBarrio] = useState(comercio?.barrio ?? 'Centro');
  const [direccion, setDireccion] = useState(comercio?.direccion_referencia ?? '');
  const [rubro, setRubro] = useState(comercio?.rubro_principal ?? config.categorias[0] ?? 'Almacén');
  const [guardandoPerfil, setGuardandoPerfil] = useState(false);

  const barriosDisponibles = useMemo(() => {
    return config.localidades_barrios.find((l) => l.localidad === localidad)?.barrios ?? ['Centro'];
  }, [config.localidades_barrios, localidad]);

  const handleSubmitComercio = async (e: FormEvent, esAlta: boolean) => {
    e.preventDefault();
    setErrorAccion(null);
    setMensaje(null);
    const parsed = comercioFormSchema.safeParse({
      nombre,
      localidad,
      barrio,
      direccion_referencia: direccion,
      rubro_principal: rubro,
    });
    if (!parsed.success) {
      setErrorAccion(parsed.error.issues[0]?.message ?? 'Revisá los datos del comercio.');
      return;
    }
    setGuardandoPerfil(true);
    try {
      if (esAlta) {
        await onRegistrarComercio(parsed.data);
        setMensaje('Solicitud enviada. Tu comercio quedó pendiente de habilitación por administración.');
      } else {
        await onActualizarPerfil(parsed.data);
        setMensaje('Datos físicos del local actualizados correctamente.');
      }
    } catch (err) {
      setErrorAccion(err instanceof Error ? err.message : 'No pudimos guardar los cambios.');
    } finally {
      setGuardandoPerfil(false);
    }
  };

  if (!comercio) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-10">
        <div className="bg-salinas border border-piedra rounded-xl p-6 sm:p-8 space-y-6">
          <div>
            <p className="text-xs font-semibold text-cardon">Alta de comercio</p>
            <h1 className="mt-1 text-2xl font-bold text-obsidiana">Registrá tu local en la Quebrada</h1>
            <p className="mt-2 text-sm text-tierra">
              Cargá la ubicación física de tu negocio (sin teléfonos ni WhatsApp). Tu solicitud quedará pendiente hasta que el administrador habilite la cuenta.
            </p>
          </div>

          {errorAccion && (
            <div role="alert" className="p-3 bg-terracota/10 border border-terracota/30 rounded-lg text-xs text-terracota-dark">
              {errorAccion}
            </div>
          )}

          <form onSubmit={(e) => handleSubmitComercio(e, true)} className="space-y-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-obsidiana">Nombre del comercio *</span>
              <input
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej: Almacén El Cardón"
                className="w-full px-3.5 py-2.5 bg-adobe border border-piedra rounded-lg text-sm"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-obsidiana">Localidad *</span>
                <select
                  value={localidad}
                  onChange={(e) => {
                    const loc = e.target.value;
                    setLocalidad(loc);
                    const b = config.localidades_barrios.find((l) => l.localidad === loc)?.barrios[0] ?? 'Centro';
                    setBarrio(b);
                  }}
                  className="w-full px-3.5 py-2.5 bg-adobe border border-piedra rounded-lg text-sm"
                >
                  {config.localidades_barrios.map((l) => (
                    <option key={l.localidad} value={l.localidad}>{l.localidad}</option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-obsidiana">Barrio *</span>
                <select
                  value={barrio}
                  onChange={(e) => setBarrio(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-adobe border border-piedra rounded-lg text-sm"
                >
                  {barriosDisponibles.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-obsidiana">Dirección o referencia física *</span>
              <input
                type="text"
                required
                value={direccion}
                onChange={(e) => setDireccion(e.target.value)}
                placeholder="Ej: Belgrano 240 (frente a la plaza)"
                className="w-full px-3.5 py-2.5 bg-adobe border border-piedra rounded-lg text-sm"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-obsidiana">Rubro principal *</span>
              <select
                value={rubro}
                onChange={(e) => setRubro(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-adobe border border-piedra rounded-lg text-sm"
              >
                {config.categorias.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>

            <button
              type="submit"
              disabled={guardandoPerfil}
              className="w-full py-3 text-sm font-medium bg-terracota text-white rounded-lg hover:bg-terracota-dark transition-colors disabled:opacity-60 cursor-pointer"
            >
              {guardandoPerfil ? 'Enviando solicitud...' : 'Enviar solicitud de alta'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const ahora = Date.now();
  const ofertasActivasVigentes = ofertas.filter(
    (o) => o.estado === 'activa' && o.fecha_fin.getTime() > ahora
  );
  const destacadasVigentes = ofertasActivasVigentes.filter((o) => o.es_destacada).length;
  const suscripcionOk = estaSuscripcionVigente(comercio.suscripcion_vence_en);
  const visiblePublico = comercio.estado_comercial === 'activo' && suscripcionOk;
  const estadoInfo = ETIQUETA_ESTADO[comercio.estado_comercial];
  const planNombre = config.planes[comercio.plan]?.nombre ?? comercio.plan;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-ceniza">
            Panel de comercio · Plan {planNombre}
            <span className="mx-1.5" aria-hidden="true">·</span>
            {comercio.barrio}, {comercio.localidad}
          </p>
          <h1 className="mt-0.5 text-2xl sm:text-3xl font-bold text-obsidiana">{comercio.nombre}</h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setOfertaEditando(null);
            setModalAbierto(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-terracota text-white rounded-lg hover:bg-terracota-dark transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Nueva oferta
        </button>
      </header>

      {/* Banner de estado comercial */}
      {!visiblePublico && (
        <div className="p-4 bg-ocre-soft border border-ocre/40 rounded-xl flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-ocre shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-sm">
            <p className="font-semibold text-obsidiana">
              Tus ofertas están ocultas para los vecinos en este momento
            </p>
            <p className="text-tierra mt-0.5">
              Estado actual: <strong>{estadoInfo.texto}</strong>
              {!suscripcionOk && comercio.suscripcion_vence_en
                ? ` (venció el ${formatearFechaCompleta(comercio.suscripcion_vence_en)})`
                : ''}
              . Podés cargar tus precios como borrador pausado mientras el administrador habilita o renueva tu cuenta.
            </p>
          </div>
        </div>
      )}

      {/* Resumen de cupos y vigencia */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-salinas border border-piedra rounded-xl p-4">
          <p className="text-xs text-ceniza">Estado comercial</p>
          <p className={`mt-1.5 inline-block px-2 py-0.5 rounded text-xs font-semibold ${estadoInfo.clase}`}>
            {estadoInfo.texto}
          </p>
          <p className="mt-2 text-xs text-tierra tabular-nums">
            {comercio.suscripcion_vence_en
              ? `Vigencia hasta ${formatearFechaCompleta(comercio.suscripcion_vence_en)}`
              : 'Sin vencimiento definido'}
          </p>
        </div>

        <div className="bg-salinas border border-piedra rounded-xl p-4">
          <p className="text-xs text-ceniza">Ofertas activas</p>
          <p className="mt-1 text-2xl font-bold text-obsidiana tabular-nums">
            {ofertasActivasVigentes.length} <span className="text-base font-normal text-ceniza">de {comercio.cupo_ofertas_activas}</span>
          </p>
          <div className="mt-2 h-1.5 bg-adobe-soft rounded-full overflow-hidden">
            <div
              className="h-full bg-cardon"
              style={{
                width: `${Math.min(100, (ofertasActivasVigentes.length / Math.max(1, comercio.cupo_ofertas_activas)) * 100)}%`,
              }}
            />
          </div>
        </div>

        <div className="bg-salinas border border-piedra rounded-xl p-4">
          <p className="text-xs text-ceniza">Cupo destacadas</p>
          <p className="mt-1 text-2xl font-bold text-obsidiana tabular-nums">
            {destacadasVigentes} <span className="text-base font-normal text-ceniza">de {comercio.cupo_destacadas}</span>
          </p>
          <p className="mt-2 text-xs text-ceniza">Plan actual: {planNombre}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-piedra">
        <button
          type="button"
          onClick={() => setTab('ofertas')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
            tab === 'ofertas' ? 'border-terracota text-obsidiana' : 'border-transparent text-ceniza hover:text-obsidiana'
          }`}
        >
          Mis ofertas ({ofertas.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setNombre(comercio.nombre);
            setLocalidad(comercio.localidad);
            setBarrio(comercio.barrio);
            setDireccion(comercio.direccion_referencia);
            setRubro(comercio.rubro_principal);
            setTab('perfil');
          }}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
            tab === 'perfil' ? 'border-terracota text-obsidiana' : 'border-transparent text-ceniza hover:text-obsidiana'
          }`}
        >
          Perfil físico del local
        </button>
      </div>

      {mensaje && (
        <div role="status" className="p-3 rounded-lg bg-cardon-soft text-cardon text-xs font-medium">
          {mensaje}
        </div>
      )}
      {errorAccion && (
        <div role="alert" className="p-3 rounded-lg bg-terracota/10 border border-terracota/30 text-terracota-dark text-xs font-medium">
          {errorAccion}
        </div>
      )}

      {tab === 'ofertas' ? (
        ofertas.length === 0 ? (
          <div className="bg-salinas border border-piedra rounded-xl p-10 text-center space-y-3">
            <h2 className="text-lg font-semibold text-obsidiana">Todavía no cargaste ofertas</h2>
            <p className="text-sm text-tierra">Publicá tu primer precio para aparecer en la vidriera de tu pueblo.</p>
            <button
              type="button"
              onClick={() => {
                setOfertaEditando(null);
                setModalAbierto(true);
              }}
              className="mt-2 px-4 py-2 text-sm font-medium bg-terracota text-white rounded-lg cursor-pointer"
            >
              Crear primera oferta
            </button>
          </div>
        ) : (
          <div className="bg-salinas border border-piedra rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-piedra text-left text-xs text-ceniza font-medium bg-adobe-soft/40">
                    <th className="px-4 py-3">Producto</th>
                    <th className="px-4 py-3 text-right">Precio</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3">Vence</th>
                    <th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-piedra">
                  {ofertas.map((o) => (
                    <tr key={o.id} className="hover:bg-adobe/50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-obsidiana">{o.titulo}</p>
                        <p className="text-xs text-ceniza">
                          {o.marca} · {o.categoria}
                          {o.es_destacada ? ' · Destacada' : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">
                        <p className="font-semibold text-obsidiana">{formatearARS(o.precio_actual)}</p>
                        {o.porcentaje_descuento > 0 && (
                          <p className="text-xs text-terracota">-{Math.round(o.porcentaje_descuento)}%</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        <span className={o.estado === 'activa' ? 'text-cardon font-semibold' : 'text-ceniza'}>
                          {o.estado === 'activa' ? 'Activa' : 'Pausada'}
                        </span>
                        {o.moderacion_estado === 'oculta' && (
                          <span className="ml-2 text-terracota font-semibold">(Oculta por admin)</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-ceniza tabular-nums whitespace-nowrap">
                        {formatearFechaCompleta(o.fecha_fin)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={async () => {
                            setErrorAccion(null);
                            try {
                              await onToggleEstadoOferta(o);
                            } catch (err) {
                              setErrorAccion(err instanceof Error ? err.message : 'No se pudo cambiar el estado.');
                            }
                          }}
                          className="text-xs font-medium text-tierra hover:text-obsidiana cursor-pointer"
                        >
                          {o.estado === 'activa' ? 'Pausar' : 'Activar'}
                        </button>
                        <button
                          type="button"
                          aria-label={`Editar ${o.titulo}`}
                          onClick={() => {
                            setOfertaEditando(o);
                            setModalAbierto(true);
                          }}
                          className="p-1.5 text-tierra hover:text-obsidiana cursor-pointer inline-flex"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Eliminar ${o.titulo}`}
                          onClick={async () => {
                            setErrorAccion(null);
                            try {
                              await onEliminarOferta(o.id);
                            } catch (err) {
                              setErrorAccion(err instanceof Error ? err.message : 'No se pudo eliminar.');
                            }
                          }}
                          className="p-1.5 text-terracota hover:text-terracota-dark cursor-pointer inline-flex"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : (
        <form
          onSubmit={(e) => handleSubmitComercio(e, false)}
          className="max-w-xl bg-salinas border border-piedra rounded-xl p-6 space-y-4"
        >
          <p className="text-xs text-ceniza">
            El plan, los cupos y la vigencia de suscripción son administrados exclusivamente por Quebrada Ofertas.
          </p>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-obsidiana">Nombre del comercio</span>
            <input
              type="text"
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="w-full px-3.5 py-2 bg-adobe border border-piedra rounded-lg text-sm"
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-obsidiana">Localidad</span>
              <select
                value={localidad}
                onChange={(e) => {
                  const loc = e.target.value;
                  setLocalidad(loc);
                  setBarrio(config.localidades_barrios.find((l) => l.localidad === loc)?.barrios[0] ?? 'Centro');
                }}
                className="w-full px-3.5 py-2 bg-adobe border border-piedra rounded-lg text-sm"
              >
                {config.localidades_barrios.map((l) => (
                  <option key={l.localidad} value={l.localidad}>{l.localidad}</option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-obsidiana">Barrio</span>
              <select
                value={barrio}
                onChange={(e) => setBarrio(e.target.value)}
                className="w-full px-3.5 py-2 bg-adobe border border-piedra rounded-lg text-sm"
              >
                {barriosDisponibles.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-obsidiana">Dirección de referencia</span>
            <input
              type="text"
              required
              value={direccion}
              onChange={(e) => setDireccion(e.target.value)}
              className="w-full px-3.5 py-2 bg-adobe border border-piedra rounded-lg text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-obsidiana">Rubro principal</span>
            <select
              value={rubro}
              onChange={(e) => setRubro(e.target.value)}
              className="w-full px-3.5 py-2 bg-adobe border border-piedra rounded-lg text-sm"
            >
              {config.categorias.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
          <GuardaAndina />
          <button
            type="submit"
            disabled={guardandoPerfil}
            className="px-5 py-2.5 text-sm font-medium bg-terracota text-white rounded-lg hover:bg-terracota-dark cursor-pointer disabled:opacity-60"
          >
            {guardandoPerfil ? 'Guardando...' : 'Guardar datos físicos'}
          </button>
        </form>
      )}

      {modalAbierto && (
        <FormularioOferta
          comercio={comercio}
          config={config}
          ofertasActuales={ofertas}
          ofertaEditando={ofertaEditando}
          onCerrar={() => {
            setModalAbierto(false);
            setOfertaEditando(null);
          }}
          onGuardar={onGuardarOferta}
        />
      )}
    </div>
  );
}
