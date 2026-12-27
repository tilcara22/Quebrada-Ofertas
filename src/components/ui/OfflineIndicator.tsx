import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus.ts';
import { formatearFechaCorta } from '../../lib/precios.ts';

export function OfflineIndicator({ cachedAt }: { cachedAt?: Date | null }) {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 sm:right-auto z-50 flex items-center gap-2.5 px-4 py-2.5 bg-obsidiana text-adobe text-xs font-medium rounded-lg shadow-lg max-w-md"
    >
      <WifiOff className="w-4 h-4 text-ocre shrink-0" aria-hidden="true" />
      <span>
        Sin conexión — mostrando precios guardados
        {cachedAt ? ` (${formatearFechaCorta(cachedAt)})` : ''}.
      </span>
    </div>
  );
}
