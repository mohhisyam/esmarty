import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle,
  FileText,
  MessageSquare,
  Users,
  Brain,
  ShieldAlert,
  TrendingUp,
  AlertTriangle,
  Loader2
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';

interface FeatureCard {
  id: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  bgColor: string;
  route: string;
}

const FEATURES: FeatureCard[] = [
  {
    id: 'akpd',
    title: 'Asesmen AKPD & Jurnal Kaih',
    description: 'Sebar asesmen online dan dapatkan analisis individu serta klasikal secara instan. Bentuk Karakter dengan Jurnal Kaih, Praktek Ibadah dan Jurnal Ramadhan.',
    icon: CheckCircle,
    color: 'text-emerald-600',
    bgColor: 'bg-emerald-100',
    route: '/bk/akpd'
  },
  {
    id: 'program',
    title: 'Program BK Otomatis',
    description: 'Generate PROTA, PROSEM, dan RPL (Deep Learning) otomatis dari hasil AKPD. Lengkap dengan Jadwalnya.',
    icon: FileText,
    color: 'text-amber-600',
    bgColor: 'bg-amber-100',
    route: '/bk/programs'
  },
  {
    id: 'counseling',
    title: 'Konseling dan Pengaduan Online',
    description: 'Catat konseling individu & kelompok dengan rekomendasi cerdas menggunakan AI lengkap RPL dan Hasil catatan Konselingnya. Siswa bisa adukan masalah secara online.',
    icon: MessageSquare,
    color: 'text-blue-600',
    bgColor: 'bg-blue-100',
    route: '/bk/counseling'
  },
  {
    id: 'classical',
    title: 'Bimbingan Klasikal',
    description: 'Atur jadwal, catat jurnal layanan, buat RPL klasikal sesuai materi, metoda, media berdasarkan hasil asesmen AKPD siswa.',
    icon: Users,
    color: 'text-purple-600',
    bgColor: 'bg-purple-100',
    route: '/bk/classical'
  },
  {
    id: 'psychological',
    title: 'Analisis Psikologis Komprehensif',
    description: 'Pemetaan mendalam mencakup IQ, Minat, Bakat, Kepribadian, dan aspek psikologis siswa secara holistik.',
    icon: Brain,
    color: 'text-pink-600',
    bgColor: 'bg-pink-100',
    route: '/bk/psychological'
  },
  {
    id: 'vulnerability',
    title: 'Peta Kerawanan & Deteksi Bullying',
    description: 'Pantau tingkat kerawanan siswa dan deteksi dini risiko perundungan (bullying) untuk lingkungan sekolah yang aman.',
    icon: ShieldAlert,
    color: 'text-red-600',
    bgColor: 'bg-red-100',
    route: '/bk/vulnerability'
  }
];

export function BKDashboard() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    totalStudents: 0,
    highRisk: 0,
    pendingCounseling: 0,
    thisMonthAssessments: 0
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, []);

  async function loadStats() {
  setLoading(true);
  try {
    // Gunakan Promise.allSettled agar tidak gagal semua jika 1 tabel belum ada
    const results = await Promise.allSettled([
      supabase.from('students').select('id').eq('status', 'aktif'),
      supabase.from('bk_bullying').select('id').eq('risk_level', 'tinggi'),
      supabase.from('bk_counseling').select('id'),
      supabase.from('bk_programs').select('id')
    ]);

    const getValue = (result: PromiseSettledResult<any>) =>
      result.status === 'fulfilled' && result.value.data ? result.value.data.length : 0;

    setStats({
      totalStudents: getValue(results[0]),
      highRisk: getValue(results[1]),
      pendingCounseling: getValue(results[2]),
      thisMonthAssessments: getValue(results[3])
    });
  } catch (err) {
    console.error('Error loading stats:', err);
  } finally {
    setLoading(false);
  }
}

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Dashboard BK</h1>
        <p className="text-muted-foreground">Bimbingan Konseling - SMA Dr. Musta'in Romly</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard label="Total Siswa" value={stats.totalStudents} icon={Users} color="emerald" />
        <StatCard label="Risiko Tinggi" value={stats.highRisk} icon={AlertTriangle} color="red" />
        <StatCard label="Konseling Pending" value={stats.pendingCounseling} icon={MessageSquare} color="amber" />
        <StatCard label="Asesmen Bulan Ini" value={stats.thisMonthAssessments} icon={TrendingUp} color="blue" />
      </div>

      {/* 6 Feature Cards */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((feature) => (
            <Card
              key={feature.id}
              className="cursor-pointer hover:shadow-lg transition-all hover:-translate-y-1"
              onClick={() => navigate(feature.route)}
            >
              <CardContent className="p-6">
                <div className={cn('w-12 h-12 rounded-lg flex items-center justify-center mb-4', feature.bgColor)}>
                  <feature.icon className={cn('w-6 h-6', feature.color)} />
                </div>
                <h3 className="font-semibold text-lg mb-2">{feature.title}</h3>
                <p className="text-sm text-muted-foreground">{feature.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, icon: Icon, color }: {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  color: 'emerald' | 'blue' | 'amber' | 'red';
}) {
  const colorClasses = {
    emerald: 'bg-emerald-100 text-emerald-600',
    blue: 'bg-blue-100 text-blue-600',
    amber: 'bg-amber-100 text-amber-600',
    red: 'bg-red-100 text-red-600'
  };

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center', colorClasses[color])}>
            <Icon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-2xl font-bold">{value}</p>
            <p className="text-xs text-muted-foreground">{label}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}