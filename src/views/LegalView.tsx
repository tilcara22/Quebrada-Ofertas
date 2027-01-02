import { ArrowLeft } from 'lucide-react';

interface LegalViewProps {
  tipo: 'privacidad' | 'terminos';
  onVolver: () => void;
}

export function LegalView({ tipo, onVolver }: LegalViewProps) {
  const esPrivacidad = tipo === 'privacidad';

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      <button
        type="button"
        onClick={onVolver}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-tierra hover:text-obsidiana cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Volver al inicio
      </button>

      <article className="bg-salinas border border-piedra rounded-xl p-6 sm:p-8 space-y-5 text-sm text-tierra leading-relaxed">
        <header className="space-y-1 border-b border-piedra pb-4">
          <p className="text-xs font-semibold text-cardon">Quebrada Ofertas · Documentación legal</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-obsidiana">
            {esPrivacidad ? 'Política de Privacidad' : 'Términos de Uso'}
          </h1>
          <p className="text-xs text-ceniza">Última actualización: diciembre de 2026</p>
        </header>

        {esPrivacidad ? (
          <>
            <section className="space-y-2">
              <h2 className="text-base font-semibold text-obsidiana">1. Qué datos recopilamos</h2>
              <p>
                Los vecinos pueden navegar y comparar precios sin crear cuenta. Solo solicitamos iniciar sesión con Google a quienes desean publicar un aviso vecinal, confirmar/reportar precios o gestionar un comercio adherido.
              </p>
              <p>
                De Google únicamente recibimos el identificador de usuario, correo verificado y estado de verificación para prevenir abusos y evitar votos duplicados. Nunca publicamos correos, teléfonos ni números de WhatsApp en la vidriera.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-obsidiana">2. Cómo usamos los datos</h2>
              <p>
                Los datos de comercios (nombre, localidad, barrio y referencia física) y las ofertas vigentes son públicos para orientar compras presenciales en la Quebrada de Humahuaca. Los avisos vecinales expiran automáticamente a las 48 horas.
              </p>
              <p>
                La búsqueda inteligente procesa únicamente el texto breve de la consulta en el servidor para convertirlo en filtros; no guarda historial personal ni perfiles publicitarios.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-obsidiana">3. Almacenamiento local y sin conexión</h2>
              <p>
                La aplicación guarda en tu navegador la última copia pública de precios y tus preferencias de filtros para funcionar mejor cuando hay señal móvil inestable. Podés borrar estos datos en cualquier momento desde la configuración de tu navegador.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-obsidiana">4. Baja y eliminación</h2>
              <p>
                Los comerciantes pueden pausar o eliminar sus ofertas desde el panel en cualquier momento. La administración también puede ocultar o eliminar contenidos que incumplan estos términos.
              </p>
            </section>
          </>
        ) : (
          <>
            <section className="space-y-2">
              <h2 className="text-base font-semibold text-obsidiana">1. Finalidad del servicio</h2>
              <p>
                Quebrada Ofertas es una vidriera informativa de precios presenciales para Volcán, Tumbaya, Purmamarca, Maimará, Tilcara, Huacalera, Uquía y Humahuaca. No procesa pagos, envíos ni ventas en línea.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-obsidiana">2. Exactitud de los precios</h2>
              <p>
                Las ofertas oficiales son responsabilidad del comercio que las publica. Los avisos vecinales son datos colaborativos orientativos con vigencia automática de 48 horas y pueden cambiar en mostrador sin previo aviso. Verificá siempre el precio final en el local.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-obsidiana">3. Uso responsable y contenido prohibido</h2>
              <p>
                No está permitido publicar precios falsos, votos manipulados, datos de contacto (teléfonos, WhatsApp, correos o enlaces externos), publicidad ajena al producto ni contenido ofensivo. Cada usuario verificado puede registrar un único voto por aviso.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-semibold text-obsidiana">4. Moderación y disponibilidad</h2>
              <p>
                La administración se reserva el derecho de ocultar o dar de baja avisos, ofertas o cuentas de comercios que infrinjan estas reglas. El servicio se ofrece tal cual está, sujeto a disponibilidad de red e infraestructura.
              </p>
            </section>
          </>
        )}
      </article>
    </div>
  );
}
