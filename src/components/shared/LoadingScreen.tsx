import { Loader2 } from 'lucide-react';
import { APP_CONFIG } from '@/lib/constants';

export function LoadingScreen() {
  return (
    <div className="fixed inset-0 bg-background flex items-center justify-center z-50">
      <div className="flex flex-col items-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-emerald-600 flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-white animate-spin" />
        </div>
        <div className="text-center">
          <h2 className="font-bold text-lg">{APP_CONFIG.name}</h2>
          <p className="text-sm text-muted-foreground">Memuat data...</p>
        </div>
      </div>
    </div>
  );
}