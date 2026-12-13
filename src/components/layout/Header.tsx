import { APP_CONFIG } from '@/lib/constants';
import { useAuth } from '@/hooks/useAuth';
import { Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function Header() {
  const { profile } = useAuth();

  return (
    <header className="bg-white border-b border-border px-4 lg:px-8 py-4 flex items-center justify-between">
      <div className="pl-12 lg:pl-0">
        <h2 className="text-lg font-semibold text-foreground">
          Selamat datang, {profile?.full_name.split(' ')[0]} 👋
        </h2>
        <p className="text-sm text-muted-foreground">
          {APP_CONFIG.school}
        </p>
      </div>

      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" aria-label="Notifikasi">
          <Bell className="w-5 h-5" />
        </Button>
      </div>
    </header>
  );
}