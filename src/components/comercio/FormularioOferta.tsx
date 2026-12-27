import { useState, type FormEvent } from 'react';
import { Lock, X } from 'lucide-react';
import type { Comercio, ConfiguracionGlobal, Oferta, UnidadMedida } from '../../types/models.ts';
import { calcularAhorro, formatearARS } from '../../lib/precios.ts';
import { ofertaFormSchema } from '../../lib/validators.ts';
import { MiniaturaCategoria } from '../ui/MiniaturaCategoria.tsx';

interface FormularioOfertaProps {
  comercio: Comercio;
  config: ConfiguracionGlobal;
  ofertasActuales: Oferta[];
  ofertaEditando: Oferta | null;
  onCerrar: () => void;
  onGuardar: (payload: {
    id?: string;
    titulo: string;
    marca: string;
    descripcion_corta: string | null;
    categoria: string;
    etiqueta_comparable: string | null;
    precio_actual: number;
    precio_anterior: number | null;
    unidad_medida: UnidadMedida;
    imagen_url: string | null;
    estado: Oferta['estado'];
    es_destacada: boolean;
    dias_vigencia: number;
  }) => Promise<void>;
}

export function FormularioOferta({
  comercio,
  config,
  ofertasActuales,
  ofertaEditando,
  onCerrar,
  onGuardar,
}: FormularioOfertaProps) {
  const [titulo, setTitulo] = useState(ofertaEditando?.titulo ?? '');
  const [marca, setMarca] = useState(ofertaEditando?.marca ?? 'Genérica');
  const [descripcion, setDescripcion] = useState(ofertaEditando?.descripcion_corta ?? '');
  const [categoria, setCategoria] = useState(ofertaEditando?.categoria ?? config.categorias[0] ?? 'Almacén');
  const [etiquetaComparable, setEtiquetaComparable] = useState(ofertaEditando?.etiqueta_comparable ?? '');
  const [precioActual, setPrecioActual] = useState(ofertaEditando ? String(ofertaEditando.precio_actual) : '');
  const [precioAnterior, setPrecioAnterior] = useState(
    ofertaEditando?.precio_anterior ? String(ofertaEditando.precio_anterior) : ''
  );
  const [unidadMedida, setUnidadMedida] = useState<UnidadMedida>(ofertaEditando?.unidad_medida ?? 'unidad');
  const [diasVigencia, setDiasVigencia] = useState(7);
  const [estado, setEstado] = useState<Oferta['estado']>(
    ofertaEditando?.estado ?? (comercio.estado_comercial === 'activo' ? 'activa' : 'pausada')
  );
  const [esDestacada, setEsDestacada] = useState(Boolean(ofertaEditando?.es_destacada));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pActualNum = Number(precioActual.replace(',', '.'));
  const pAnteriorNum = precioAnterior.trim() ? Number(precioAnterior.replace(',', '.')) : null;
  const previewAhorro = calcularAhorro(
    Number.isFinite(pActualNum) ? pActualNum : 0,
    pAnteriorNum && Number.isFinite(pAnteriorNum) ? pAnteriorNum : null
  );

  const ahora = Date.now();
  const destacadasOtras = ofertasActuales.filter(
    (o) => o.id !== ofertaEditando?.id && o.estado === 'activa' && o.fecha_fin.getTime() > ahora && o.es_destacada
  ).length;
  const puedeDestacar = comercio.cupo_destacadas > 0 && destacadasOtras < comercio.cupo_destacadas;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = ofertaFormSchema.safeParse({
      titulo,
      marca,
      descripcion_corta: descripcion.trim() || null,
      categoria,
      etiqueta_comparable: etiquetaComparable || null,
      precio_actual: pActualNum,
      precio_anterior: pAnteriorNum,
      unidad_medida: unidadMedida,
      dias_vigencia: diasVigencia,
      estado,
      es_destacada: puedeDestacar ? esDestacada : false,
      imagen_url: null,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Revisá los campos del formulario.');
      return;
    }

    setGuardando(true);
    try {
      await onGuardar({
        id: ofertaEditando?.id,
        titulo: parsed.data.titulo,
        marca: parsed.data.marca,
        descripcion_corta: parsed.data.descripcion_corta ?? null,
        categoria: parsed.data.categoria,
        etiqueta_comparable: parsed.data.etiqueta_comparable ?? null,
        precio_actual: parsed.data.precio_actual,
        precio_anterior: parsed.data.precio_anterior ?? null,
        unidad_medida: parsed.data.unidad_medida,
        imagen_url: null,
        estado: parsed.data.estado,
        es_destacada: parsed.data.es_destacada,
        dias_vigencia: parsed.data.dias_vigencia,
      });
      onCerrar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la oferta.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-obsidiana/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="form-oferta-titulo"
      onClick={onCerrar}
    >
      <div
        className="w-full max-w-2xl bg-salinas border border-piedra rounded-xl overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-piedra flex items-center justify-between">
          <h2 id="form-oferta-titulo" className="text-xl font-semibold text-obsidiana">
            {ofertaEditando ? 'Editar oferta' : 'Nueva oferta'}
          </h2>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar formulario"
            className="p-1.5 text-ceniza hover:text-obsidiana cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          {error && (
            <div role="alert" className="p-3 rounded-lg bg-terracota/10 border border-terracota/30 text-xs text-terracota-dark">
              {error}
            </div>
          )}

          {/* Vista previa de la miniatura automática por categoría */}
          <div className="p-3.5 bg-adobe-soft border border-piedra rounded-xl flex items-center gap-3">
            <MiniaturaCategoria categoria={categoria} size="md" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-obsidiana">Miniatura automática de {categoria}</p>
              <p className="text-xs text-ceniza">
                No hace falta subir fotos: la tarjeta usa una miniatura liviana para cargar rápido con datos móviles.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-obsidiana">Producto o menú *</span>
              <input
                type="text"
                required
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Ej: Yerba Mate Suave 1 kg o Menú del día"
                className="w-full px-3.5 py-2 bg-adobe border border-piedra rounded-lg text-sm text-obsidiana focus:outline-none focus:ring-2 focus:ring-terracota/30"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-obsidiana">Marca o elaboración *</span>
              <input
                type="text"
                required
                value={marca}
                onChange={(e) => setMarca(e.target.value)}
                placeholder="Ej: Playadito o Cocina propia"
                className="w-full px-3.5 py-2 bg-adobe border border-piedra rounded-lg text-sm text-obsidiana focus:outline-none focus:ring-2 focus:ring-terracota/30"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-obsidiana">Categoría *</span>
              <select
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
                className="w-full px-3.5 py-2 bg-adobe border border-piedra rounded-lg text-sm text-obsidiana focus:outline-none focus:ring-2 focus:ring-terracota/30"
              >
                {config.categorias.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-obsidiana">Canasta básica comparable (opcional)</span>
              <select
                value={etiquetaComparable}
                onChange={(e) => setEtiquetaComparable(e.target.value)}
                className="w-full px-3.5 py-2 bg-adobe border border-piedra rounded-lg text-sm text-obsidiana focus:outline-none focus:ring-2 focus:ring-terracota/30"
              >
                <option value="">Sin etiqueta comparable</option>
                {config.etiquetas_comparables.map((et) => (
                  <option key={et.slug} value={et.slug}>{et.nombre}</option>
                ))}
              </select>
            </label>
          </div>

          {/* Precios + Vista previa de ahorro en vivo */}
          <div className="p-4 bg-adobe-soft border border-piedra rounded-xl space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-obsidiana">Precio actual (ARS) *</span>
                <input
                  type="number"
                  step="any"
                  min="1"
                  required
                  value={precioActual}
                  onChange={(e) => setPrecioActual(e.target.value)}
                  placeholder="3650"
                  className="w-full px-3 py-2 bg-salinas border border-piedra rounded-lg text-sm tabular-nums text-obsidiana focus:outline-none focus:ring-2 focus:ring-terracota/30"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-obsidiana">Precio anterior (opcional)</span>
                <input
                  type="number"
                  step="any"
                  min="1"
                  value={precioAnterior}
                  onChange={(e) => setPrecioAnterior(e.target.value)}
                  placeholder="4550"
                  className="w-full px-3 py-2 bg-salinas border border-piedra rounded-lg text-sm tabular-nums text-obsidiana focus:outline-none focus:ring-2 focus:ring-terracota/30"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-obsidiana">Unidad</span>
                <select
                  value={unidadMedida}
                  onChange={(e) => setUnidadMedida(e.target.value as UnidadMedida)}
                  className="w-full px-3 py-2 bg-salinas border border-piedra rounded-lg text-sm text-obsidiana focus:outline-none focus:ring-2 focus:ring-terracota/30"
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

            {previewAhorro.ahorroMonto > 0 && (
              <p className="text-xs font-semibold text-cardon tabular-nums">
                Vista previa de ahorro: -{Math.round(previewAhorro.porcentajeDescuento)}% · El vecino ahorra {formatearARS(previewAhorro.ahorroMonto)}
              </p>
            )}
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-obsidiana">Nota breve (sin teléfonos ni WhatsApp)</span>
            <input
              type="text"
              maxLength={220}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Ej: Pago en mostrador, o mediodía de 12 a 15 h."
              className="w-full px-3.5 py-2 bg-adobe border border-piedra rounded-lg text-sm text-obsidiana focus:outline-none focus:ring-2 focus:ring-terracota/30"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-piedra">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-obsidiana">Vigencia</span>
              <select
                value={diasVigencia}
                onChange={(e) => setDiasVigencia(Number(e.target.value))}
                className="w-full px-3 py-2 bg-adobe border border-piedra rounded-lg text-sm text-obsidiana"
              >
                <option value={3}>3 días</option>
                <option value={7}>7 días (recomendado)</option>
                <option value={15}>15 días</option>
                <option value={30}>30 días (máximo)</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-obsidiana">Estado inicial</span>
              <select
                value={estado}
                onChange={(e) => setEstado(e.target.value as Oferta['estado'])}
                className="w-full px-3 py-2 bg-adobe border border-piedra rounded-lg text-sm text-obsidiana"
              >
                <option value="activa" disabled={comercio.estado_comercial !== 'activo'}>
                  Activa {comercio.estado_comercial !== 'activo' ? '(requiere comercio activo)' : ''}
                </option>
                <option value="pausada">Pausada (borrador)</option>
              </select>
            </label>
          </div>

          <div className={`p-3.5 rounded-lg border flex items-start justify-between gap-3 ${puedeDestacar ? 'bg-adobe border-piedra' : 'bg-adobe-soft border-piedra text-ceniza'}`}>
            <div>
              <p className="text-sm font-medium text-obsidiana flex items-center gap-1.5">
                {!puedeDestacar && <Lock className="w-3.5 h-3.5 text-ceniza" />}
                Destacar oferta en búsquedas
              </p>
              <p className="text-xs text-ceniza">
                {puedeDestacar
                  ? `Tenés ${comercio.cupo_destacadas - destacadasOtras} cupo(s) de destaque disponible(s).`
                  : 'Disponible en planes Impulso y Quebrada Pro.'}
              </p>
            </div>
            <input
              type="checkbox"
              checked={puedeDestacar && esDestacada}
              disabled={!puedeDestacar}
              onChange={(e) => setEsDestacada(e.target.checked)}
              className="mt-1 h-4 w-4 accent-terracota cursor-pointer disabled:cursor-not-allowed"
            />
          </div>

          <div className="pt-3 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onCerrar}
              className="px-4 py-2.5 text-sm font-medium text-obsidiana bg-adobe-soft border border-piedra rounded-lg hover:bg-piedra cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando}
              className="px-5 py-2.5 text-sm font-medium bg-terracota text-white rounded-lg hover:bg-terracota-dark transition-colors disabled:opacity-60 cursor-pointer"
            >
              {guardando ? 'Guardando...' : ofertaEditando ? 'Guardar cambios' : 'Publicar oferta'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
