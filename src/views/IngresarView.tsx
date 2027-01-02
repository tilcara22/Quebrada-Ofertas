import { useState } from 'react';
import { Store, ShieldCheck } from 'lucide-react';
import { ChakanaMark } from '../components/ui/GuardaAndina.tsx';

interface IngresarViewProps {
  onIngresarGoogle: () => Promise<void>;
  onIrPrivacidad?: () => void;
  onIrTerminos?: () => void;
}

export function IngresarView({
  onIngresarGoogle,
  onIrPrivacidad,
  onIrTerminos,
}: IngresarViewProps) {
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    setError(null);
    setCargando(true);
    try {
      await onIngresarGoogle();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos iniciar sesión. Intentá nuevamente.');
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-12 sm:py-16">
      <div className="bg-salinas border border-piedra rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-2.5 text-terracota">
          <ChakanaMark className="w-6 h-6" />
          <span className="font-display font-bold text-lg text-obsidiana">Quebrada Ofertas</span>
        </div>

        <div>
          <h1 className="text-2xl font-bold text-obsidiana">Ingresar al panel</h1>
          <p className="mt-2 text-sm text-tierra leading-relaxed">
            Acceso exclusivo para comerciantes de la Quebrada y administración. Los vecinos pueden consultar todas las ofertas sin crear cuenta.
          </p>
        </div>

        <div className="space-y-3 py-4 border-y border-piedra text-sm text-tierra">
          <div className="flex items-start gap-2.5">
            <Store className="w-4 h-4 text-cardon shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              <strong className="text-obsidiana">Comerciantes:</strong> publicá tus precios semanales, administrá tu cupo y solicitá el alta de tu local.
            </p>
          </div>
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-terracota shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              <strong className="text-obsidiana">Administración:</strong> habilitá comercios, controlá planes, vencimientos y moderación de ofertas.
            </p>
          </div>
        </div>

        {error && (
          <div role="alert" className="p-3 bg-terracota/10 border border-terracota/30 rounded-lg text-xs text-terracota-dark">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handleLogin}
          disabled={cargando}
          className="w-full py-3 px-4 bg-terracota text-white font-medium text-sm rounded-lg hover:bg-terracota-dark transition-colors disabled:opacity-60 cursor-pointer"
        >
          {cargando ? 'Conectando...' : 'Continuar con Google'}
        </button>

        <p className="text-xs text-ceniza text-center leading-relaxed">
          Al ingresar, aceptás nuestros{' '}
          {onIrTerminos ? (
            <button type="button" onClick={onIrTerminos} className="underline hover:text-obsidiana cursor-pointer">
              Términos de uso
            </button>
          ) : (
            'Términos de uso'
          )}{' '}
          y la{' '}
          {onIrPrivacidad ? (
            <button type="button" onClick={onIrPrivacidad} className="underline hover:text-obsidiana cursor-pointer">
              Política de privacidad
            </button>
          ) : (
            'Política de privacidad'
          )}
          .
        </p>
      </div>
    </div>
  );
}
