import { useNavigate } from 'react-router-dom';
import {
  User, QrCode, Trophy, TrendingUp,
  CheckCircle2, Clock, AlertCircle
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';

export function SiswaDashboard() {
  const { profile } = useAuth();
  const navigate = useNavigate();

  const menuItems = [
    {
      id: 'profile',
      title: 'Data Siswa',
      description: 'Lihat profil dan data diri Anda',
      icon: User,
      color: 'emerald',
      route: '/students'
    },
    {
      id: 'scan',
      title: 'Scan Absensi',
      description: 'Scan QR Code untuk absen masuk/pulang',
      icon: QrCode,
      color: 'blue',
      route: '/attendance/scan'
    },
    {
      id: 'achievements',
      title: 'Prestasi Saya',
      description: 'Upload & kelola prestasi akademik/non-akademik',
      icon: Trophy,
      color: 'amber',
      route: '/achievements'
    }
  ];

  const colorClasses: Record<string, string> = {
    emerald: 'bg-emerald-100 text-emerald-600',
    blue: 'bg-blue-100 text-blue-600',
    amber: 'bg-amber-100 text-amber-600'
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Selamat Datang, {profile?.full_name}! 👋</h1>
        <p className="text-muted-foreground">Portal Siswa SMA Dr. Musta'in Romly</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {menuItems.map(item => {
          const Icon = item.icon;
          return (
            <Card
              key={item.id}
              className="cursor-pointer hover:shadow-lg transition-all hover:-translate-y-1"
              onClick={() => navigate(item.route)}
            >
              <CardContent className="p-6">
                <div className={cn('w-12 h-12 rounded-lg flex items-center justify-center mb-4', colorClasses[item.color])}>
                  <Icon className="w-6 h-6" />
                </div>
                <h3 className="font-semibold text-lg mb-1">{item.title}</h3>
                <p className="text-sm text-muted-foreground">{item.description}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="bg-gradient-to-r from-emerald-50 to-blue-50 border-emerald-200">
        <CardContent className="p-6">
          <h3 className="font-bold text-lg mb-2">💡 Informasi Akun</h3>
          <ul className="text-sm space-y-1 text-muted-foreground">
            <li>• <strong>Username:</strong> NIS Anda (format: nis@siswa.sekolah.sch.id)</li>
            <li>• <strong>Password default:</strong> smartly123</li>
            <li>• Segera ganti password setelah login pertama</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}