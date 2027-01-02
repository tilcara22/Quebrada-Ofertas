import { useMemo, useState } from 'react';
import { Database, Eye, EyeOff, Plus, Store, Trash2 } from 'lucide-react';
import type {
  AvisoVecino,
  Comercio,
  ComercioAdminNota,
  ConfiguracionGlobal,
  EstadoComercial,
  ModeracionEstado,
  Oferta,
  PlanTipo,
} from '../types/models.ts';
import { formatearARS, formatearFechaCompleta, slugify } from '../lib/precios.ts';
import { calcularComerciosSugeridos, tiempoRestanteAviso } from '../lib/avisos.ts';

interface AdminViewProps {
  config: ConfiguracionGlobal;
  comercios: Comercio[];
  notasAdmin: Record<string, ComercioAdminNota>;
  ofertas: Oferta[];
  avisos: AvisoVecino[];
  onActualizarComercio: (
    comercioId: string,
    cambios: {
      plan: PlanTipo;
      estado_comercial: EstadoComercial;
      suscripcion_vence_en: Date | null;
      cupo_ofertas_activas: number;
      cupo_destacadas: number;
      notas_admin: string;
    }
  ) => Promise<void>;
  onModerarOferta: (ofertaId: string, estado: ModeracionEstado) => Promise<void>;
  onModerarAviso: (avisoId: string, estado: ModeracionEstado) => Promise<void>;
  onEliminarAviso: (avisoId: string) => Promise<void>;
  onEliminarComercio: (comercioId: string) => Promise<void>;
  onGuardarConfig: (config: Omit<ConfiguracionGlobal, 'actualizadoEn'>) => Promise<void>;
  onSembrarCatalogo: () => Promise<void>;
}

export function AdminView({
  config,
  comercios,
  notasAdmin,
  ofertas,
  avisos,
  onActualizarComercio,
  onModerarOferta,
  onModerarAviso,
  onEliminarAviso,
  onEliminarComercio,
  onGuardarConfig,
  onSembrarCatalogo,
}: AdminViewProps) {
  const [tab, setTab] = useState<'comercios' | 'moderacion' | 'avisos' | 'config'>('comercios');
  const comerciosSugeridos = useMemo(() => calcularComerciosSugeridos(avisos), [avisos]);
  const [editandoComercio, setEditandoComercio] = useState<Comercio | null>(null);
  const [formPlan, setFormPlan] = useState<PlanTipo>('inicial');
  const [formEstado, setFormEstado] = useState<EstadoComercial>('activo');
  const [formCupoOfertas, setFormCupoOfertas] = useState(5);
  const [formCupoDestacadas, setFormCupoDestacadas] = useState(0);
  const [formVence, setFormVence] = useState('');
  const [formNotas, setFormNotas] = useState('');
  const [filtroMod, setFiltroMod] = useState<'todas' | 'aprobada' | 'oculta'>('todas');
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  // Config draft state
  const [nuevaCategoria, setNuevaCategoria] = useState('');
  const [nuevaEtiquetaNombre, setNuevaEtiquetaNombre] = useState('');
  const [exigirPaga, setExigirPaga] = useState(config.monetizacion.exigir_suscripcion_paga);
  const [diasPrueba, setDiasPrueba] = useState(config.monetizacion.dias_prueba_default);

  const abrirEditor = (c: Comercio) => {
    setEditandoComercio(c);
    setFormPlan(c.plan);
    setFormEstado(c.estado_comercial);
    setFormCupoOfertas(c.cupo_ofertas_activas);
    setFormCupoDestacadas(c.cupo_destacadas);
    setFormVence(c.suscripcion_vence_en ? c.suscripcion_vence_en.toISOString().slice(0, 10) : '');
    setFormNotas(notasAdmin[c.id]?.notas_admin ?? '');
    setError(null);
    setMensaje(null);
  };

  const handleGuardarComercio = async () => {
    if (!editandoComercio) return;
    setOcupado(true);
    setError(null);
    setMensaje(null);
    try {
      const venceDate = formVence ? new Date(`${formVence}T23:59:59`) : null;
      await onActualizarComercio(editandoComercio.id, {
        plan: formPlan,
        estado_comercial: formEstado,
        suscripcion_vence_en: venceDate,
        cupo_ofertas_activas: formCupoOfertas,
        cupo_destacadas: formCupoDestacadas,
        notas_admin: formNotas,
      });
      setMensaje(`Comercio "${editandoComercio.nombre}" actualizado y sincronizado en sus ofertas.`);
      setEditandoComercio(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos actualizar el comercio.');
    } finally {
      setOcupado(false);
    }
  };

  const extenderDias = (dias: number) => {
    const base = formVence ? new Date(`${formVence}T12:00:00`).getTime() : Date.now();
    const desde = Math.max(base, Date.now());
    const nueva = new Date(desde + dias * 24 * 60 * 60 * 1000);
    setFormVence(nueva.toISOString().slice(0, 10));
  };

  const ofertasFiltradas = ofertas.filter((o) =>
    filtroMod === 'todas' ? true : o.moderacion_estado === filtroMod
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-terracota">Backoffice · Quebrada Ofertas</p>
          <h1 className="mt-0.5 text-2xl sm:text-3xl font-bold text-obsidiana">Administración</h1>
        </div>
        {import.meta.env.DEV && (
          <button
            type="button"
            disabled={ocupado}
            onClick={async () => {
              setOcupado(true);
              setError(null);
              setMensaje(null);
              try {
                await onSembrarCatalogo();
                setMensaje('Catálogo de prueba cargado en Firestore (solo entorno de desarrollo).');
              } catch (e) {
                setError(e instanceof Error ? e.message : 'No se pudo cargar el catálogo inicial.');
              } finally {
                setOcupado(false);
              }
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium bg-adobe-soft border border-piedra-dark text-obsidiana rounded-lg hover:bg-piedra cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <Database className="w-3.5 h-3.5" />
            Cargar datos de prueba (dev)
          </button>
        )}
      </header>

      <div className="flex items-center gap-2 border-b border-piedra overflow-x-auto">
        <button
          type="button"
          onClick={() => setTab('comercios')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap cursor-pointer ${
            tab === 'comercios' ? 'border-terracota text-obsidiana' : 'border-transparent text-ceniza'
          }`}
        >
          Comercios ({comercios.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('moderacion')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap cursor-pointer ${
            tab === 'moderacion' ? 'border-terracota text-obsidiana' : 'border-transparent text-ceniza'
          }`}
        >
          Moderación ({ofertas.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('avisos')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap cursor-pointer ${
            tab === 'avisos' ? 'border-terracota text-obsidiana' : 'border-transparent text-ceniza'
          }`}
        >
          Avisos y sugeridos ({avisos.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('config')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap cursor-pointer ${
            tab === 'config' ? 'border-terracota text-obsidiana' : 'border-transparent text-ceniza'
          }`}
        >
          Configuración global
        </button>
      </div>

      {mensaje && (
        <div role="status" className="p-3 bg-cardon-soft text-cardon rounded-lg text-xs font-medium">
          {mensaje}
        </div>
      )}
      {error && (
        <div role="alert" className="p-3 bg-terracota/10 border border-terracota/30 text-terracota-dark rounded-lg text-xs font-medium">
          {error}
        </div>
      )}

      {tab === 'comercios' && (
        <div className="bg-salinas border border-piedra rounded-xl overflow-hidden">
          {comercios.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm text-tierra">Aún no hay comercios registrados en Firestore.</p>
              <p className="text-xs text-ceniza">Usá "Publicar catálogo inicial" para cargar los locales de ejemplo.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-piedra text-left text-xs text-ceniza font-medium bg-adobe-soft/40">
                    <th className="px-4 py-3">Comercio</th>
                    <th className="px-4 py-3">Ubicación</th>
                    <th className="px-4 py-3">Plan / Cupos</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3">Vencimiento</th>
                    <th className="px-4 py-3 text-right">Gestión</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-piedra">
                  {comercios.map((c) => (
                    <tr key={c.id} className="hover:bg-adobe/50">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-obsidiana">{c.nombre}</p>
                        <p className="text-xs text-ceniza">{c.rubro_principal}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-tierra">
                        {c.localidad} · {c.barrio}
                      </td>
                      <td className="px-4 py-3 text-xs text-tierra tabular-nums">
                        <span className="font-semibold text-obsidiana">
                          {config.planes[c.plan]?.nombre ?? c.plan}
                        </span>
                        <p>{c.cupo_ofertas_activas} ofertas · {c.cupo_destacadas} dest.</p>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        <span
                          className={
                            c.estado_comercial === 'activo'
                              ? 'text-cardon'
                              : c.estado_comercial === 'pendiente'
                              ? 'text-ocre'
                              : 'text-terracota'
                          }
                        >
                          {c.estado_comercial}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-ceniza tabular-nums">
                        {c.suscripcion_vence_en ? formatearFechaCompleta(c.suscripcion_vence_en) : 'Sin venc.'}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => abrirEditor(c)}
                            className="px-3 py-1.5 text-xs font-medium bg-adobe-soft border border-piedra rounded-lg text-obsidiana hover:bg-piedra cursor-pointer"
                          >
                            Editar plan
                          </button>
                          <button
                            type="button"
                            disabled={ocupado}
                            aria-label={`Eliminar comercio ${c.nombre}`}
                            onClick={async () => {
                              setError(null);
                              setMensaje(null);
                              setOcupado(true);
                              try {
                                await onEliminarComercio(c.id);
                                setMensaje(`Comercio "${c.nombre}" y sus ofertas fueron eliminados.`);
                              } catch (e) {
                                setError(e instanceof Error ? e.message : 'No se pudo eliminar el comercio.');
                              } finally {
                                setOcupado(false);
                              }
                            }}
                            className="p-1.5 text-terracota hover:bg-terracota/10 rounded-lg cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'moderacion' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            {(['todas', 'aprobada', 'oculta'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFiltroMod(f)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                  filtroMod === f ? 'bg-obsidiana text-adobe' : 'bg-salinas border border-piedra text-tierra'
                }`}
              >
                {f === 'todas' ? 'Todas' : f === 'aprobada' ? 'Aprobadas' : 'Ocultas'}
              </button>
            ))}
          </div>

          <div className="bg-salinas border border-piedra rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-piedra text-left text-xs text-ceniza font-medium bg-adobe-soft/40">
                    <th className="px-4 py-3">Oferta</th>
                    <th className="px-4 py-3">Comercio</th>
                    <th className="px-4 py-3 text-right">Precio</th>
                    <th className="px-4 py-3">Moderación</th>
                    <th className="px-4 py-3 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-piedra">
                  {ofertasFiltradas.map((o) => (
                    <tr key={o.id} className="hover:bg-adobe/50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-obsidiana">{o.titulo}</p>
                        <p className="text-xs text-ceniza">{o.marca} · {o.categoria}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-tierra">
                        {o.comercio_nombre}
                        <p className="text-ceniza">{o.localidad}</p>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold text-obsidiana">
                        {formatearARS(o.precio_actual)}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        <span className={o.moderacion_estado === 'aprobada' ? 'text-cardon' : 'text-terracota'}>
                          {o.moderacion_estado === 'aprobada' ? 'Visible' : 'Oculta'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            setError(null);
                            try {
                              await onModerarOferta(
                                o.id,
                                o.moderacion_estado === 'aprobada' ? 'oculta' : 'aprobada'
                              );
                            } catch (e) {
                              setError(e instanceof Error ? e.message : 'No se pudo moderar la oferta.');
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-adobe-soft border border-piedra rounded-lg hover:bg-piedra cursor-pointer"
                        >
                          {o.moderacion_estado === 'aprobada' ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" /> Ocultar
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" /> Aprobar
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'avisos' && (
        <div className="space-y-6">
          <section className="bg-salinas border border-piedra rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-piedra flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-obsidiana flex items-center gap-2">
                  <Store className="w-4 h-4 text-cardon" aria-hidden="true" />
                  Comercios sugeridos por vecinos ({comerciosSugeridos.length})
                </h2>
                <p className="text-xs text-ceniza mt-0.5">
                  Ranking para invitar a sumarse con plan Inicial a los locales más elegidos por la comunidad.
                </p>
              </div>
            </div>
            {comerciosSugeridos.length === 0 ? (
              <p className="p-6 text-sm text-tierra text-center">
                Todavía no hay comercios sugeridos en avisos vecinales.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-piedra text-left text-xs text-ceniza font-medium bg-adobe-soft/40">
                      <th className="px-4 py-3">Comercio</th>
                      <th className="px-4 py-3">Ubicación</th>
                      <th className="px-4 py-3 text-right">Avisos</th>
                      <th className="px-4 py-3 text-right">Confirmaciones</th>
                      <th className="px-4 py-3 text-right">Puntaje</th>
                      <th className="px-4 py-3">Productos destacados</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-piedra">
                    {comerciosSugeridos.map((cs) => (
                      <tr key={cs.clave} className="hover:bg-adobe/50">
                        <td className="px-4 py-3 font-semibold text-obsidiana">
                          {cs.comercio_nombre}
                        </td>
                        <td className="px-4 py-3 text-xs text-tierra">
                          {cs.localidad} · {cs.barrio}
                          <p className="text-ceniza">{cs.direccion_referencia}</p>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-obsidiana">
                          {cs.total_avisos}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums font-semibold text-cardon">
                          {cs.total_confirmaciones}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums font-semibold text-terracota">
                          {cs.puntaje_total}
                        </td>
                        <td className="px-4 py-3 text-xs text-tierra">
                          {cs.productos_destacados.join(', ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="bg-salinas border border-piedra rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-piedra">
              <h2 className="text-base font-semibold text-obsidiana">
                Moderación de avisos vecinales (48 h)
              </h2>
              <p className="text-xs text-ceniza mt-0.5">
                Los avisos vencidos o con 3 reportes de "Ya subió" dejan de verse automáticamente en la vidriera.
              </p>
            </div>
            {avisos.length === 0 ? (
              <p className="p-6 text-sm text-tierra text-center">
                No hay avisos vecinales cargados en Firestore.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-piedra text-left text-xs text-ceniza font-medium bg-adobe-soft/40">
                      <th className="px-4 py-3">Producto / Precio</th>
                      <th className="px-4 py-3">Comercio</th>
                      <th className="px-4 py-3 text-right">Votos</th>
                      <th className="px-4 py-3">Vigencia</th>
                      <th className="px-4 py-3">Estado</th>
                      <th className="px-4 py-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-piedra">
                    {avisos.map((av) => (
                      <tr key={av.id} className="hover:bg-adobe/50">
                        <td className="px-4 py-3">
                          <p className="font-medium text-obsidiana">{av.producto}</p>
                          <p className="text-xs text-ceniza tabular-nums">
                            {formatearARS(av.precio_reportado)} · {av.marca}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-tierra">
                          {av.comercio_nombre}
                          <p className="text-ceniza">{av.localidad} · {av.barrio}</p>
                        </td>
                        <td className="px-4 py-3 text-right text-xs tabular-nums">
                          <span className="text-cardon font-semibold">+{av.confirmaciones}</span>
                          <span className="text-piedra-dark mx-1">/</span>
                          <span className="text-terracota font-semibold">-{av.desactualizados}</span>
                        </td>
                        <td className="px-4 py-3 text-xs text-tierra tabular-nums whitespace-nowrap">
                          {tiempoRestanteAviso(av.venceEn)}
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold">
                          <span className={av.moderacion_estado === 'aprobada' ? 'text-cardon' : 'text-terracota'}>
                            {av.moderacion_estado === 'aprobada' ? 'Visible' : 'Oculto'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                setError(null);
                                try {
                                  await onModerarAviso(
                                    av.id,
                                    av.moderacion_estado === 'aprobada' ? 'oculta' : 'aprobada'
                                  );
                                } catch (e) {
                                  setError(e instanceof Error ? e.message : 'No se pudo moderar el aviso.');
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-adobe-soft border border-piedra rounded-lg hover:bg-piedra cursor-pointer"
                            >
                              {av.moderacion_estado === 'aprobada' ? (
                                <>
                                  <EyeOff className="w-3.5 h-3.5" /> Ocultar
                                </>
                              ) : (
                                <>
                                  <Eye className="w-3.5 h-3.5" /> Aprobar
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                setError(null);
                                try {
                                  await onEliminarAviso(av.id);
                                  setMensaje(`Aviso "${av.producto}" eliminado.`);
                                } catch (e) {
                                  setError(e instanceof Error ? e.message : 'No se pudo eliminar el aviso.');
                                }
                              }}
                              aria-label={`Eliminar aviso ${av.producto}`}
                              className="p-1.5 text-terracota hover:bg-terracota/10 rounded-lg cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'config' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-salinas border border-piedra rounded-xl p-5 space-y-4">
            <h2 className="text-base font-semibold text-obsidiana">Categorías comerciales</h2>
            <div className="space-y-2">
              {config.categorias.map((cat) => (
                <div key={cat} className="flex items-center justify-between text-sm py-1.5 border-b border-piedra last:border-0">
                  <span>{cat}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onGuardarConfig({
                        ...config,
                        categorias: config.categorias.filter((c) => c !== cat),
                      })
                    }
                    className="text-terracota hover:text-terracota-dark p-1 cursor-pointer"
                    aria-label={`Quitar ${cat}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={nuevaCategoria}
                onChange={(e) => setNuevaCategoria(e.target.value)}
                placeholder="Nueva categoría"
                className="flex-1 px-3 py-2 bg-adobe border border-piedra rounded-lg text-sm"
              />
              <button
                type="button"
                onClick={async () => {
                  const val = nuevaCategoria.trim();
                  if (!val || config.categorias.includes(val)) return;
                  await onGuardarConfig({ ...config, categorias: [...config.categorias, val] });
                  setNuevaCategoria('');
                  setMensaje('Categoría agregada.');
                }}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium bg-terracota text-white rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Agregar
              </button>
            </div>
          </section>

          <section className="bg-salinas border border-piedra rounded-xl p-5 space-y-4">
            <h2 className="text-base font-semibold text-obsidiana">Etiquetas comparables (Canasta básica)</h2>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {config.etiquetas_comparables.map((et) => (
                <div key={et.slug} className="flex items-center justify-between text-sm py-1.5 border-b border-piedra last:border-0">
                  <div>
                    <span className="font-medium text-obsidiana">{et.nombre}</span>
                    <span className="ml-2 text-xs text-ceniza">{et.slug}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onGuardarConfig({
                        ...config,
                        etiquetas_comparables: config.etiquetas_comparables.filter((x) => x.slug !== et.slug),
                      })
                    }
                    className="text-terracota p-1 cursor-pointer"
                    aria-label={`Quitar ${et.nombre}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={nuevaEtiquetaNombre}
                onChange={(e) => setNuevaEtiquetaNombre(e.target.value)}
                placeholder="Ej: Leche entera 1 L"
                className="flex-1 px-3 py-2 bg-adobe border border-piedra rounded-lg text-sm"
              />
              <button
                type="button"
                onClick={async () => {
                  const val = nuevaEtiquetaNombre.trim();
                  if (!val) return;
                  const slug = slugify(val);
                  if (config.etiquetas_comparables.some((e) => e.slug === slug)) return;
                  await onGuardarConfig({
                    ...config,
                    etiquetas_comparables: [...config.etiquetas_comparables, { slug, nombre: val }],
                  });
                  setNuevaEtiquetaNombre('');
                  setMensaje('Etiqueta comparable agregada.');
                }}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium bg-terracota text-white rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Agregar
              </button>
            </div>
          </section>

          <section className="lg:col-span-2 bg-salinas border border-piedra rounded-xl p-5 space-y-4">
            <h2 className="text-base font-semibold text-obsidiana">Monetización y planes de referencia</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              {(['inicial', 'impulso', 'quebrada_pro'] as PlanTipo[]).map((k) => {
                const p = config.planes[k];
                return (
                  <div key={k} className="p-4 bg-adobe-soft border border-piedra rounded-lg space-y-1">
                    <p className="font-semibold text-obsidiana">{p.nombre}</p>
                    <p className="text-lg font-bold text-terracota tabular-nums">
                      {p.precio_ref === 0 ? 'Sin costo' : `${formatearARS(p.precio_ref)} / mes`}
                    </p>
                    <p className="text-xs text-tierra tabular-nums">
                      {p.max_ofertas} ofertas activas · {p.max_destacadas} destacadas
                    </p>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-piedra">
              <label className="flex items-center gap-2 text-sm text-obsidiana cursor-pointer">
                <input
                  type="checkbox"
                  checked={exigirPaga}
                  onChange={(e) => setExigirPaga(e.target.checked)}
                  className="accent-terracota"
                />
                Exigir suscripción paga al activar nuevos comercios
              </label>
              <div className="flex items-center gap-3">
                <label className="text-xs text-tierra flex items-center gap-2">
                  Días prueba default:
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={diasPrueba}
                    onChange={(e) => setDiasPrueba(Number(e.target.value))}
                    className="w-20 px-2 py-1.5 bg-adobe border border-piedra rounded-lg text-sm tabular-nums"
                  />
                </label>
                <button
                  type="button"
                  onClick={async () => {
                    await onGuardarConfig({
                      ...config,
                      monetizacion: {
                        exigir_suscripcion_paga: exigirPaga,
                        dias_prueba_default: diasPrueba,
                      },
                    });
                    setMensaje('Reglas de monetización actualizadas.');
                  }}
                  className="px-4 py-2 text-xs font-medium bg-cardon text-white rounded-lg cursor-pointer"
                >
                  Guardar reglas
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Modal edición comercial y notas privadas */}
      {editandoComercio && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-obsidiana/55 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditandoComercio(null)}
        >
          <div
            className="w-full max-w-lg bg-salinas border border-piedra rounded-xl p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <p className="text-xs text-ceniza">Gestión comercial manual</p>
              <h2 className="text-xl font-semibold text-obsidiana">{editandoComercio.nombre}</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-obsidiana">Plan</span>
                <select
                  value={formPlan}
                  onChange={(e) => {
                    const p = e.target.value as PlanTipo;
                    setFormPlan(p);
                    const def = config.planes[p];
                    if (def) {
                      setFormCupoOfertas(def.max_ofertas);
                      setFormCupoDestacadas(def.max_destacadas);
                    }
                  }}
                  className="w-full px-3 py-2 bg-adobe border border-piedra rounded-lg text-sm"
                >
                  <option value="inicial">Inicial</option>
                  <option value="impulso">Impulso</option>
                  <option value="quebrada_pro">Quebrada Pro</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-obsidiana">Estado comercial</span>
                <select
                  value={formEstado}
                  onChange={(e) => setFormEstado(e.target.value as EstadoComercial)}
                  className="w-full px-3 py-2 bg-adobe border border-piedra rounded-lg text-sm"
                >
                  <option value="pendiente">Pendiente</option>
                  <option value="activo">Activo</option>
                  <option value="vencido">Vencido</option>
                  <option value="suspendido">Suspendido</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-obsidiana">Cupo ofertas activas</span>
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={formCupoOfertas}
                  onChange={(e) => setFormCupoOfertas(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-adobe border border-piedra rounded-lg text-sm tabular-nums"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-obsidiana">Cupo destacadas</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={formCupoDestacadas}
                  onChange={(e) => setFormCupoDestacadas(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-adobe border border-piedra rounded-lg text-sm tabular-nums"
                />
              </label>
            </div>

            <div className="space-y-2">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-obsidiana">Vencimiento de suscripción</span>
                <input
                  type="date"
                  value={formVence}
                  onChange={(e) => setFormVence(e.target.value)}
                  className="w-full px-3 py-2 bg-adobe border border-piedra rounded-lg text-sm tabular-nums"
                />
              </label>
              <div className="flex flex-wrap gap-2 text-xs">
                <button type="button" onClick={() => extenderDias(30)} className="px-2.5 py-1 bg-adobe-soft border border-piedra rounded hover:bg-piedra cursor-pointer">+30 días</button>
                <button type="button" onClick={() => extenderDias(60)} className="px-2.5 py-1 bg-adobe-soft border border-piedra rounded hover:bg-piedra cursor-pointer">+60 días</button>
                <button type="button" onClick={() => setFormVence('')} className="px-2.5 py-1 bg-adobe-soft border border-piedra rounded hover:bg-piedra cursor-pointer">Sin vencimiento</button>
              </div>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-obsidiana">Notas internas privadas (pagos / acuerdos)</span>
              <textarea
                rows={3}
                maxLength={1500}
                value={formNotas}
                onChange={(e) => setFormNotas(e.target.value)}
                placeholder="Solo visible para administración..."
                className="w-full px-3 py-2 bg-adobe border border-piedra rounded-lg text-sm"
              />
            </label>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditandoComercio(null)}
                className="px-4 py-2 text-sm font-medium bg-adobe-soft border border-piedra rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={ocupado}
                onClick={handleGuardarComercio}
                className="px-5 py-2 text-sm font-medium bg-terracota text-white rounded-lg hover:bg-terracota-dark cursor-pointer disabled:opacity-60"
              >
                {ocupado ? 'Guardando...' : 'Guardar cambios'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
