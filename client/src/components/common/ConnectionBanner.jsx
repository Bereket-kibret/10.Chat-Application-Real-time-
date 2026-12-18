import { WifiOff, RefreshCw } from 'lucide-react';
import { useSocket } from '../../context/SocketContext';

export default function ConnectionBanner() {
  const { connected, reconnecting } = useSocket();

  if (connected) return null;

  return (
    <div
      role="status"
      className="bg-amber-500/90 text-slate-950 text-xs font-medium px-3 py-1.5 flex items-center justify-center gap-2"
    >
      {reconnecting ? (
        <>
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          <span>Reconnecting to real-time server... Queued messages will send automatically.</span>
        </>
      ) : (
        <>
          <WifiOff className="w-3.5 h-3.5" />
          <span>Offline mode — messages are cached locally and queued for delivery.</span>
        </>
      )}
    </div>
  );
}
