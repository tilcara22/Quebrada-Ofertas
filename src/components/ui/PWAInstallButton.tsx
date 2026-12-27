import { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall.ts';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-obsidiana bg-adobe-soft border border-piedra-dark rounded-lg hover:bg-piedra transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        Instalar app
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-obsidiana bg-adobe-soft border border-piedra-dark rounded-lg hover:bg-piedra transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Instalar en iPhone
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-obsidiana/50 p-4">
            <div className="w-full max-w-sm bg-salinas border border-piedra rounded-xl p-6">
              <div className="flex items-start justify-between gap-4">
                <h3 className="text-lg font-semibold text-obsidiana">Instalar en iPhone o iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Cerrar guía"
                  className="p-1 text-ceniza hover:text-obsidiana cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm text-tierra list-decimal list-inside">
                <li>Tocá el botón <strong className="text-obsidiana">Compartir</strong> en Safari.</li>
                <li>Elegí <strong className="text-obsidiana">Agregar a pantalla de inicio</strong>.</li>
                <li>Confirmá para consultar precios guardados incluso sin señal.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full py-2 text-sm font-medium bg-terracota text-white rounded-lg hover:bg-terracota-dark transition-colors cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
