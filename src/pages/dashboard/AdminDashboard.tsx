import { useState, useEffect } from 'react';
import { Users, School, Calendar, UserCheck, TrendingUp, Clock } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

export function AdminDashboard() {
  const [stats, setStats] = useState({
    totalStudents: 0,
    totalClasses: 0,
    activeYear: '-',
    totalUsers: 0,
    studentsThisMonth: 0,
    classesByLevel: { '10': 0, '11': 0, '12': 0 }
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  async function loadDashboardData() {
    setLoading(true);
    try {
      // Parallel queries untuk performa
      const [
        studentsRes,
        classesRes,
        yearsRes,
        usersRes
      ] = await Promise.all([
        supabase.from('students').select('id, created_at, class_id'),
        supabase.from('classes').select('id, level'),
        supabase.from('school_years').select('id, name, is_active'),
        supabase.from('profiles').select('id')
      ]);

      if (studentsRes.error) throw studentsRes.error;
      if (classesRes.error) throw classesRes.error;
      if (yearsRes.error) throw yearsRes.error;
      if (usersRes.error) throw usersRes.error;

      const students = studentsRes.data || [];
      const classes = classesRes.data || [];
      const years = yearsRes.data || [];
      const users = usersRes.data || [];

      // Hitung siswa baru bulan ini
      const now = new Date();
      const thisMonth = now.getMonth();
      const thisYear = now.getFullYear();
      const studentsThisMonth = students.filter(s => {
        const created = new Date(s.created_at);
        return created.getMonth() === thisMonth && created.getFullYear() === thisYear;
      }).length;

      // Hitung kelas per tingkat
      const classesByLevel = { '10': 0, '11': 0, '12': 0 };
      classes.forEach(c => {
        if (c.level in classesByLevel) {
          classesByLevel[c.level as keyof typeof classesByLevel]++;
        }
      });

      // Tahun ajaran aktif
      const activeYear = years.find(y => y.is_active)?.name || '-';

      setStats({
        totalStudents: students.length,
        totalClasses: classes.length,
        activeYear,
        totalUsers: users.length,
        studentsThisMonth,
        classesByLevel
      });
    } catch (err) {
      console.error('Dashboard error:', err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Dashboard Admin</h1>
        <p className="text-muted-foreground">Kelola data sekolah dan pengguna</p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <>
          {/* Statistik Utama */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Total Siswa"
              value={stats.totalStudents}
              icon={Users}
              color="emerald"
              subtitle={`${stats.studentsThisMonth} siswa baru bulan ini`}
            />
            <StatCard
              title="Total Kelas"
              value={stats.totalClasses}
              icon={School}
              color="blue"
              subtitle={`Kelas 10: ${stats.classesByLevel['10']}, 11: ${stats.classesByLevel['11']}, 12: ${stats.classesByLevel['12']}`}
            />
            <StatCard
              title="Tahun Ajaran Aktif"
              value={stats.activeYear}
              icon={Calendar}
              color="amber"
              subtitle="Tahun ajaran berjalan"
            />
            <StatCard
              title="Pengguna Aktif"
              value={stats.totalUsers}
              icon={UserCheck}
              color="purple"
              subtitle="Total akun terdaftar"
            />
          </div>

          {/* Info Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Distribusi Kelas */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <School className="w-4 h-4" />
                  Distribusi Kelas per Tingkat
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {Object.entries(stats.classesByLevel).map(([level, count]) => {
                    const percentage = stats.totalClasses > 0 
                      ? (count / stats.totalClasses) * 100 
                      : 0;
                    return (
                      <div key={level}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium">Kelas {level}</span>
                          <span className="text-sm text-muted-foreground">{count} kelas</span>
                        </div>
                        <div className="w-full bg-muted rounded-full h-2">
                          <div
                            className="bg-emerald-600 h-2 rounded-full transition-all"
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Quick Actions */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <TrendingUp className="w-4 h-4" />
                  Aksi Cepat
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <QuickAction
                    label="Tambah Siswa Baru"
                    description="Input data siswa baru ke sistem"
                    icon={Users}
                    href="/students"
                  />
                  <QuickAction
                    label="Buat Kelas Baru"
                    description="Tambah rombongan belajar"
                    icon={School}
                    href="/classes"
                  />
                  <QuickAction
                    label="Kelola Tahun Ajaran"
                    description="Atur tahun ajaran aktif"
                    icon={Calendar}
                    href="/school-years"
                  />
                  <QuickAction
                    label="Mulai Sesi Absensi"
                    description="Generate QR Code untuk absensi"
                    icon={Clock}
                    href="/attendance/session"
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Welcome Card */}
          <Card>
            <CardContent className="p-6">
              <h3 className="font-semibold mb-3">Selamat Datang di eSMARTLY</h3>
              <p className="text-sm text-muted-foreground mb-3">
                Sistem manajemen absensi dan data siswa untuk SMA Dr. Musta'in Romly.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="flex items-start gap-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-600 mt-1.5" />
                  <span>FASE 1: Autentikasi & Role System ✅</span>
                </div>
                <div className="flex items-start gap-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-600 mt-1.5" />
                  <span>FASE 2: Data Master (Siswa, Kelas, Tahun Ajaran) ✅</span>
                </div>
                <div className="flex items-start gap-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-600 mt-1.5" />
                  <span>FASE 3: Smart Attendance (QR Code) ✅</span>
                </div>
                <div className="flex items-start gap-2">
                  <div className="w-2 h-2 rounded-full bg-amber-500 mt-1.5" />
                  <span>FASE 4: Dashboard Real-time & Laporan 🔄</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

// ============ KOMPONEN STAT CARD ============
function StatCard({
  title,
  value,
  icon: Icon,
  color,
  subtitle
}: {
  title: string;
  value: number | string;
  icon: React.ComponentType<{ className?: string }>;
  color: 'emerald' | 'blue' | 'amber' | 'purple';
  subtitle: string;
}) {
  const colorClasses = {
    emerald: 'bg-emerald-100 text-emerald-600',
    blue: 'bg-blue-100 text-blue-600',
    amber: 'bg-amber-100 text-amber-600',
    purple: 'bg-purple-100 text-purple-600'
  };

  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className="text-3xl font-bold">{value}</p>
            <p className="text-xs text-muted-foreground">{subtitle}</p>
          </div>
          <div className={cn('w-12 h-12 rounded-lg flex items-center justify-center', colorClasses[color])}>
            <Icon className="w-6 h-6" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ============ KOMPONEN QUICK ACTION ============
function QuickAction({
  label,
  description,
  icon: Icon,
  href
}: {
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  href: string;
}) {
  return (
    <a
      href={href}
      className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted transition-colors group"
    >
      <div className="w-10 h-10 rounded-lg bg-emerald-100 flex items-center justify-center flex-shrink-0 group-hover:bg-emerald-200">
        <Icon className="w-5 h-5 text-emerald-600" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-muted-foreground truncate">{description}</p>
      </div>
    </a>
  );
}