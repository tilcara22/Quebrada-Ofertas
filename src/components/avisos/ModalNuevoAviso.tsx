import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Clock, X } from 'lucide-react';
import type { ConfiguracionGlobal, UnidadMedida } from '../../types/models.ts';
import { avisoVecinoSchema } from '../../lib/validators.ts';
import { avisosRestantesHoy, VIGENCIA_AVISO_HORAS } from '../../lib/avisos.ts';

interface ModalNuevoAvisoProps {
  abierto: boolean;
  config: ConfiguracionGlobal;
  localidadInicial?: string;
  autenticado: boolean;
  onIngresarGoogle: () => Promise<void>;
  onCerrar: () => void;
  onGuardar: (datos: {
    producto: string;
    marca: string;
    categoria: string;
    etiqueta_comparable: string | null;
    precio_reportado: number;
    unidad_medida: UnidadMedida;
    comercio_nombre: string;
    localidad: string;
    barrio: string;
    direccion_referencia: string;
  }) => Promise<void>;
}

export function ModalNuevoAviso({
  abierto,
  config,
  localidadInicial,
  autenticado,
  onIngresarGoogle,
  onCerrar,
  onGuardar,
}: ModalNuevoAvisoProps) {
  const defaultLoc =
    localidadInicial && config.localidades_barrios.some((l) => l.localidad === localidadInicial)
      ? localidadInicial
      : config.localidades_barrios[4]?.localidad ?? 'Tilcara';

  const [producto, setProducto] = useState('');
  const [marca, setMarca] = useState('');
  const [categoria, setCategoria] = useState(config.categorias[0] ?? 'Almacén');
  const [etiquetaComparable, setEtiquetaComparable] = useState('');
  const [precio, setPrecio] = useState('');
  const [unidad, setUnidad] = useState<UnidadMedida>('unidad');
  const [comercioNombre, setComercioNombre] = useState('');
  const [localidad, setLocalidad] = useState(defaultLoc);
  const [barrio, setBarrio] = useState(
    config.localidades_barrios.find((l) => l.localidad === defaultLoc)?.barrios[0] ?? 'Centro'
  );
  const [direccion, setDireccion] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    setLocalidad(defaultLoc);
    setBarrio(
      config.localidades_barrios.find((l) => l.localidad === defaultLoc)?.barrios[0] ?? 'Centro'
    );
    setError(null);
  }, [abierto, defaultLoc, config.localidades_barrios]);

  useEffect(() => {
    if (!abierto) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCerrar();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [abierto, onCerrar]);

  const barriosDisponibles = useMemo(() => {
    return config.localidades_barrios.find((l) => l.localidad === localidad)?.barrios ?? ['Centro'];
  }, [config.localidades_barrios, localidad]);

  if (!abierto) return null;

  const restantes = avisosRestantesHoy();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (restantes <= 0) {
      setError('Ya enviaste el máximo de avisos por hoy desde este dispositivo. ¡Gracias por colaborar!');
      return;
    }

    const precioNum = Number(precio.replace(',', '.'));
    const parsed = avisoVecinoSchema.safeParse({
      producto,
      marca: marca.trim() || 'Genérica',
      categoria,
      etiqueta_comparable: etiquetaComparable || null,
      precio_reportado: precioNum,
      unidad_medida: unidad,
      comercio_nombre: comercioNombre,
      localidad,
      barrio,
      direccion_referencia: direccion,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Revisá los datos del aviso.');
      return;
    }

    setEnviando(true);
    try {
      await onGuardar({
        ...parsed.data,
        etiqueta_comparable: parsed.data.etiqueta_comparable ?? null,
      });
      setProducto('');
      setMarca('');
      setPrecio('');
      setComercioNombre('');
      setDireccion('');
      setEtiquetaComparable('');
      onCerrar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos guardar el aviso. Probá de nuevo.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-obsidiana/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-aviso-titulo"
      onClick={onCerrar}
    >
      <div
        className="w-full max-w-lg bg-salinas border border-piedra rounded-xl overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-piedra flex items-start justify-between gap-4">
          <div>
            <h2 id="modal-aviso-titulo" className="text-xl font-semibold text-obsidiana">
              Avisar un precio barato
            </h2>
            <p className="mt-0.5 text-xs text-ceniza flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-ocre" aria-hidden="true" />
              Dura {VIGENCIA_AVISO_HORAS} horas y vence solo
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar formulario"
            className="p-1 text-ceniza hover:text-obsidiana cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!autenticado ? (
          <div className="p-6 space-y-4">
            <p className="text-sm text-tierra leading-relaxed">
              Para evitar precios falsos y avisos automáticos, te pedimos ingresar un segundo con tu cuenta de Google antes de publicar. No mostramos tu correo ni tus datos personales.
            </p>
            {error && (
              <div role="alert" className="p-3 bg-terracota/10 border border-terracota/30 rounded-lg text-xs text-terracota-dark">
                {error}
              </div>
            )}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onCerrar}
                className="px-4 py-2 text-sm font-medium bg-adobe-soft border border-piedra rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={enviando}
                onClick={async () => {
                  setError(null);
                  setEnviando(true);
                  try {
                    await onIngresarGoogle();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'No pudimos iniciar sesión.');
                  } finally {
                    setEnviando(false);
                  }
                }}
                className="px-5 py-2 text-sm font-medium bg-terracota text-white rounded-lg hover:bg-terracota-dark transition-colors disabled:opacity-60 cursor-pointer"
              >
                {enviando ? 'Conectando...' : 'Continuar con Google'}
              </button>
            </div>
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          {error && (
            <div role="alert" className="p-3 bg-terracota/10 border border-terracota/30 rounded-lg text-xs text-terracota-dark">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-obsidiana">Producto visto *</span>
              <input
                type="text"
                required
                value={producto}
                onChange={(e) => setProducto(e.target.value)}
                placeholder="Ej: Arroz largo fino 1 kg"
                className="w-full px-3.5 py-2 bg-adobe border border-piedra rounded-lg text-sm text-obsidiana focus:outline-none focus:ring-2 focus:ring-terracota/30"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-obsidiana">Marca</span>
              <input
                type="text"
                value={marca}
                onChange={(e) => setMarca(e.target.value)}
                placeholder="Ej: Gallo Oro o Genérica"
                className="w-full px-3.5 py-2 bg-adobe border border-piedra rounded-lg text-sm text-obsidiana focus:outline-none focus:ring-2 focus:ring-terracota/30"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs font-semibold text-obsidiana">Precio visto en mostrador (ARS) *</span>
              <input
                type="number"
                step="any"
                min="1"
                required
                value={precio}
                onChange={(e) => setPrecio(e.target.value)}
                placeholder="1580"
                className="w-full px-3.5 py-2 bg-adobe border border-piedra rounded-lg text-sm tabular-nums text-obsidiana focus:outline-none focus:ring-2 focus:ring-terracota/30"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-obsidiana">Unidad</span>
              <select
                value={unidad}
                onChange={(e) => setUnidad(e.target.value as UnidadMedida)}
                className="w-full px-3 py-2 bg-adobe border border-piedra rounded-lg text-sm text-obsidiana"
              >
                <option value="unidad">unidad</option>
                <option value="kg">kg</option>
                <option value="g">g</option>
                <option value="l">l</option>
                <option value="ml">ml</option>
                <option value="pack">pack</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-obsidiana">Categoría *</span>
              <select
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
                className="w-full px-3.5 py-2 bg-adobe border border-piedra rounded-lg text-sm text-obsidiana"
              >
                {config.categorias.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-obsidiana">Canasta básica (opcional)</span>
              <select
                value={etiquetaComparable}
                onChange={(e) => setEtiquetaComparable(e.target.value)}
                className="w-full px-3.5 py-2 bg-adobe border border-piedra rounded-lg text-sm text-obsidiana"
              >
                <option value="">Otro producto</option>
                {config.etiquetas_comparables.map((et) => (
                  <option key={et.slug} value={et.slug}>{et.nombre}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="pt-2 border-t border-piedra space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-obsidiana">Nombre del comercio *</span>
              <input
                type="text"
                required
                value={comercioNombre}
                onChange={(e) => setComercioNombre(e.target.value)}
                placeholder="Ej: Despensa Doña Rosa"
                className="w-full px-3.5 py-2 bg-adobe border border-piedra rounded-lg text-sm text-obsidiana focus:outline-none focus:ring-2 focus:ring-terracota/30"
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
                    setBarrio(
                      config.localidades_barrios.find((l) => l.localidad === loc)?.barrios[0] ?? 'Centro'
                    );
                  }}
                  className="w-full px-3.5 py-2 bg-adobe border border-piedra rounded-lg text-sm text-obsidiana"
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
                  className="w-full px-3.5 py-2 bg-adobe border border-piedra rounded-lg text-sm text-obsidiana"
                >
                  {barriosDisponibles.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-obsidiana">Referencia física (sin teléfonos) *</span>
              <input
                type="text"
                required
                value={direccion}
                onChange={(e) => setDireccion(e.target.value)}
                placeholder="Ej: Pasaje Jujuy 82, portón verde"
                className="w-full px-3.5 py-2 bg-adobe border border-piedra rounded-lg text-sm text-obsidiana focus:outline-none focus:ring-2 focus:ring-terracota/30"
              />
            </label>
          </div>

          <div className="pt-2 flex items-center justify-between gap-3 flex-wrap">
            <span className="text-xs text-ceniza tabular-nums">
              Te quedan {restantes} avisos disponibles hoy.
            </span>
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onCerrar}
                className="px-4 py-2 text-sm font-medium bg-adobe-soft border border-piedra rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={enviando || restantes <= 0}
                className="px-5 py-2 text-sm font-medium bg-terracota text-white rounded-lg hover:bg-terracota-dark transition-colors disabled:opacity-55 cursor-pointer"
              >
                {enviando ? 'Publicando...' : 'Publicar aviso'}
              </button>
            </div>
          </div>
        </form>
        )}
      </div>
    </div>
  );
}
