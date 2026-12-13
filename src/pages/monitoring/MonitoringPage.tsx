import { useState, useEffect } from 'react';
import {
  Users,
  Clock,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  Activity,
  UserX,
  Calendar,
  School,
  Loader2,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import type { Database } from '@/types/database';

type Student = Database['public']['Tables']['students']['Row'];
type Class = Database['public']['Tables']['classes']['Row'];
type AttendanceSession = Database['public']['Tables']['attendance_sessions']['Row'];
type AttendanceRecord = Database['public']['Tables']['attendance_records']['Row'];

const STATUS_CONFIG = {
  hadir_tepat_waktu: { label: 'Tepat Waktu', color: 'bg-emerald-100 text-emerald-700', icon: CheckCircle2 },
  terlambat: { label: 'Terlambat', color: 'bg-amber-100 text-amber-700', icon: Clock },
  izin: { label: 'Izin', color: 'bg-blue-100 text-blue-700', icon: AlertCircle },
  sakit: { label: 'Sakit', color: 'bg-purple-100 text-purple-700', icon: AlertCircle },
  alfa: { label: 'Alfa', color: 'bg-red-100 text-red-700', icon: UserX }
};

export function MonitoringPage() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [today, setToday] = useState(new Date().toISOString().split('T')[0]);
  const [stats, setStats] = useState({
    totalStudents: 0,
    presentToday: 0,
    lateToday: 0,
    absentToday: 0,
    onTimeToday: 0,
    permissionToday: 0,
    sickToday: 0,
    alphaToday: 0
  });
  const [classes, setClasses] = useState<Class[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [todaySessions, setTodaySessions] = useState<AttendanceSession[]>([]);
  const [todayRecords, setTodayRecords] = useState<(AttendanceRecord & { students?: Student })[]>([]);
  const [lateStudents, setLateStudents] = useState<any[]>([]);
  const [absentStudents, setAbsentStudents] = useState<any[]>([]);
  const [classStats, setClassStats] = useState<any[]>([]);
  const [weeklyTrend, setWeeklyTrend] = useState<any[]>([]);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    loadData();
    
    // Auto-refresh setiap 30 detik
    const interval = setInterval(() => {
      loadData(true);
    }, 30000);

    return () => clearInterval(interval);
  }, [today]);

  function showToast(type: 'success' | 'error', message: string) {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3000);
  }

  async function loadData(isRefresh = false) {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    
    try {
      // Load data dasar
      const [studentsRes, classesRes, sessionsRes] = await Promise.all([
        supabase.from('students').select('*').eq('status', 'aktif'),
        supabase.from('classes').select('*').order('code'),
        supabase.from('attendance_sessions')
          .select('*')
          .eq('session_date', today)
          .order('started_at', { ascending: false })
      ]);

      if (studentsRes.error) throw studentsRes.error;
      if (classesRes.error) throw classesRes.error;
      if (sessionsRes.error) throw sessionsRes.error;

      const studentsData = studentsRes.data || [];
      const classesData = classesRes.data || [];
      const sessionsData = sessionsRes.data || [];
      const sessionIds = sessionsData.map(s => s.id);

      setStudents(studentsData);
      setClasses(classesData);
      setTodaySessions(sessionsData);

      // Load records untuk hari ini
      let recordsData: any[] = [];
      if (sessionIds.length > 0) {
        const { data, error } = await supabase
          .from('attendance_records')
          .select('*, students(full_name, nis, photo_url, class_id)')
          .in('session_id', sessionIds)
          .order('recorded_at', { ascending: false });
        
        if (error) throw error;
        recordsData = data || [];
      }
      setTodayRecords(recordsData);

      // Hitung statistik
      const totalStudents = studentsData.length;
      const presentToday = recordsData.filter(r => 
        r.status === 'hadir_tepat_waktu' || r.status === 'terlambat'
      ).length;
      const onTimeToday = recordsData.filter(r => r.status === 'hadir_tepat_waktu').length;
      const lateToday = recordsData.filter(r => r.status === 'terlambat').length;
      const permissionToday = recordsData.filter(r => r.status === 'izin').length;
      const sickToday = recordsData.filter(r => r.status === 'sakit').length;
      const alphaToday = recordsData.filter(r => r.status === 'alfa').length;
      const absentToday = totalStudents - presentToday;

      setStats({
        totalStudents,
        presentToday,
        lateToday,
        absentToday,
        onTimeToday,
        permissionToday,
        sickToday,
        alphaToday
      });

      // Siswa terlambat hari ini
      const lateList = recordsData
        .filter(r => r.status === 'terlambat')
        .map(r => ({
          ...r,
          studentName: (r as any).students?.full_name || '-',
          studentNis: (r as any).students?.nis || '-',
          className: classesData.find(c => c.id === (r as any).students?.class_id)?.name || '-'
        }))
        .sort((a, b) => new Date(b.recorded_at).getTime() - new Date(a.recorded_at).getTime());
      setLateStudents(lateList);

      // Siswa yang belum absen
      const presentStudentIds = new Set(recordsData.map(r => r.student_id));
      const absentList = studentsData
        .filter(s => !presentStudentIds.has(s.id))
        .map(s => ({
          ...s,
          className: classesData.find(c => c.id === s.class_id)?.name || '-'
        }));
      setAbsentStudents(absentList);

      // Statistik per kelas
      const classStatsData = classesData.map(cls => {
        const classStudents = studentsData.filter(s => s.class_id === cls.id);
        const classRecords = recordsData.filter(r => (r as any).students?.class_id === cls.id);
        const classPresent = classRecords.filter(r => 
          r.status === 'hadir_tepat_waktu' || r.status === 'terlambat'
        ).length;
        const classLate = classRecords.filter(r => r.status === 'terlambat').length;
        const attendanceRate = classStudents.length > 0 
          ? (classPresent / classStudents.length) * 100 
          : 0;
        
        return {
          classId: cls.id,
          className: cls.name,
          code: cls.code,
          totalStudents: classStudents.length,
          present: classPresent,
          late: classLate,
          absent: classStudents.length - classPresent,
          attendanceRate: Math.round(attendanceRate * 10) / 10
        };
      }).sort((a, b) => a.attendanceRate - b.attendanceRate);
      setClassStats(classStatsData);

      // Tren 7 hari terakhir
      await loadWeeklyTrend();

    } catch (err: any) {
      showToast('error', `Gagal memuat data: ${err.message}`);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  async function loadWeeklyTrend() {
    const trendData = [];
    const todayDate = new Date(today);
    
    for (let i = 6; i >= 0; i--) {
      const date = new Date(todayDate);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      
      const { data: sessions } = await supabase
        .from('attendance_sessions')
        .select('id')
        .eq('session_date', dateStr);
      
      const sessionIds = (sessions || []).map(s => s.id);
      let presentCount = 0;
      
      if (sessionIds.length > 0) {
        const { data: records } = await supabase
          .from('attendance_records')
          .select('id')
          .in('session_id', sessionIds);
        presentCount = (records || []).length;
      }
      
      const rate = stats.totalStudents > 0 
        ? (presentCount / stats.totalStudents) * 100 
        : 0;
      
      trendData.push({
        date: dateStr,
        dateLabel: date.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric' }),
        present: presentCount,
        rate: Math.round(rate * 10) / 10
      });
    }
    
    setWeeklyTrend(trendData);
  }

  const attendanceRate = stats.totalStudents > 0 
    ? Math.round((stats.presentToday / stats.totalStudents) * 1000) / 10 
    : 0;

  const lowestClass = classStats.length > 0 ? classStats[0] : null;
  const highestClass = classStats.length > 0 ? classStats[classStats.length - 1] : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Monitoring Kehadiran</h1>
          <p className="text-muted-foreground">
            Pantau kehadiran siswa secara real-time
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={today}
            onChange={(e) => setToday(e.target.value)}
            className="flex h-10 rounded-lg border border-input bg-background px-3 py-2 text-sm"
          />
          <Button
            variant="outline"
            onClick={() => loadData(true)}
            disabled={refreshing}
          >
            <RefreshCw className={cn('w-4 h-4', refreshing && 'animate-spin')} />
            Refresh
          </Button>
        </div>
      </div>

      {toast && (
        <div className={cn(
          'fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg',
          toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'
        )}>
          {toast.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
          <span className="text-sm font-medium">{toast.message}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
        </div>
      ) : (
        <>
          {/* Statistik Utama */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <StatCard
              label="Persentase Kehadiran"
              value={`${attendanceRate}%`}
              icon={Activity}
              color={attendanceRate >= 90 ? 'emerald' : attendanceRate >= 75 ? 'amber' : 'red'}
              subtitle={`${stats.presentToday} dari ${stats.totalStudents} siswa`}
            />
            <StatCard
              label="Tepat Waktu"
              value={stats.onTimeToday}
              icon={CheckCircle2}
              color="emerald"
              subtitle="Hadir sebelum jam masuk"
            />
            <StatCard
              label="Terlambat"
              value={stats.lateToday}
              icon={Clock}
              color="amber"
              subtitle="Hadir setelah jam masuk"
            />
            <StatCard
              label="Belum Absen"
              value={stats.absentToday}
              icon={UserX}
              color="red"
              subtitle="Siswa yang belum scan"
            />
          </div>

          {/* Detail Status */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <MiniStatCard label="Izin" value={stats.permissionToday} color="blue" />
            <MiniStatCard label="Sakit" value={stats.sickToday} color="purple" />
            <MiniStatCard label="Alfa" value={stats.alphaToday} color="red" />
            <MiniStatCard label="Total Sesi Hari Ini" value={todaySessions.length} color="emerald" />
          </div>

          {/* Alert */}
          {stats.absentToday > 0 && (
            <Card className="border-amber-200 bg-amber-50">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0" />
                  <div className="flex-1">
                    <p className="font-medium text-amber-900">
                      Ada {stats.absentToday} siswa yang belum melakukan absensi
                    </p>
                    <p className="text-sm text-amber-700">
                      Segera hubungi wali kelas untuk konfirmasi kehadiran
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Grafik & Statistik Kelas */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Tren 7 Hari */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <TrendingUp className="w-4 h-4" />
                  Tren Kehadiran 7 Hari Terakhir
                </CardTitle>
              </CardHeader>
              <CardContent>
                {weeklyTrend.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    Belum ada data tren
                  </p>
                ) : (
                  <div className="space-y-3">
                    {weeklyTrend.map((day, idx) => (
                      <div key={idx}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium capitalize">{day.dateLabel}</span>
                          <span className="text-sm font-semibold">{day.rate}%</span>
                        </div>
                        <div className="w-full bg-muted rounded-full h-2">
                          <div
                            className={cn(
                              'h-2 rounded-full transition-all',
                              day.rate >= 90 ? 'bg-emerald-600' :
                              day.rate >= 75 ? 'bg-amber-500' : 'bg-red-500'
                            )}
                            style={{ width: `${day.rate}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Ranking Kelas */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <School className="w-4 h-4" />
                  Ranking Kehadiran per Kelas
                </CardTitle>
              </CardHeader>
              <CardContent>
                {classStats.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    Belum ada data kelas
                  </p>
                ) : (
                  <div className="space-y-2">
                    {classStats.map((cls, idx) => (
                      <div key={cls.classId} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/30">
                        <div className={cn(
                          'w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm',
                          idx === 0 ? 'bg-red-100 text-red-700' :
                          idx === classStats.length - 1 ? 'bg-emerald-100 text-emerald-700' :
                          'bg-muted'
                        )}>
                          {idx + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <p className="text-sm font-medium truncate">{cls.className}</p>
                            <p className="text-sm font-semibold">{cls.attendanceRate}%</p>
                          </div>
                          <div className="w-full bg-muted rounded-full h-1.5 mt-1">
                            <div
                              className={cn(
                                'h-1.5 rounded-full',
                                cls.attendanceRate >= 90 ? 'bg-emerald-600' :
                                cls.attendanceRate >= 75 ? 'bg-amber-500' : 'bg-red-500'
                              )}
                              style={{ width: `${cls.attendanceRate}%` }}
                            />
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {cls.present} hadir • {cls.late} terlambat • {cls.absent} belum
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Siswa Terlambat & Belum Absen */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Siswa Terlambat */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-600" />
                  Siswa Terlambat Hari Ini
                  {lateStudents.length > 0 && (
                    <span className="ml-auto text-xs bg-amber-100 text-amber-700 px-2 py-1 rounded-full">
                      {lateStudents.length}
                    </span>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {lateStudents.length === 0 ? (
                  <div className="text-center py-8">
                    <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">
                      Tidak ada siswa terlambat hari ini 🎉
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[300px] overflow-y-auto">
                    {lateStudents.map((s) => (
                      <div key={s.id} className="flex items-center gap-3 p-2 bg-amber-50 rounded-lg">
                        <div className="w-9 h-9 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
                          <span className="text-amber-700 font-semibold text-sm">
                            {s.studentName.split(' ').map((n: string) => n[0]).slice(0, 2).join('')}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{s.studentName}</p>
                          <p className="text-xs text-muted-foreground">
                            {s.studentNis} • {s.className}
                          </p>
                        </div>
                        <span className="text-xs text-amber-700 font-medium">
                          {new Date(s.recorded_at).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Siswa Belum Absen */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <UserX className="w-4 h-4 text-red-600" />
                  Siswa Belum Absen
                  {absentStudents.length > 0 && (
                    <span className="ml-auto text-xs bg-red-100 text-red-700 px-2 py-1 rounded-full">
                      {absentStudents.length}
                    </span>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {absentStudents.length === 0 ? (
                  <div className="text-center py-8">
                    <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">
                      Semua siswa sudah absen hari ini 🎉
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[300px] overflow-y-auto">
                    {absentStudents.slice(0, 20).map((s) => (
                      <div key={s.id} className="flex items-center gap-3 p-2 bg-red-50 rounded-lg">
                        <div className="w-9 h-9 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
                          <span className="text-red-700 font-semibold text-sm">
                            {s.full_name.split(' ').map(n => n[0]).slice(0, 2).join('')}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{s.full_name}</p>
                          <p className="text-xs text-muted-foreground">
                            {s.nis} • {s.className}
                          </p>
                        </div>
                      </div>
                    ))}
                    {absentStudents.length > 20 && (
                      <p className="text-xs text-muted-foreground text-center pt-2">
                        ...dan {absentStudents.length - 20} siswa lainnya
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Info Footer */}
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Activity className="w-4 h-4" />
                <span>
                  Data diperbarui otomatis setiap 30 detik • Terakhir update: {new Date().toLocaleTimeString('id-ID')}
                </span>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

// ============ STAT CARD ============
function StatCard({ label, value, icon: Icon, color, subtitle }: {
  label: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  color: 'emerald' | 'amber' | 'red' | 'blue';
  subtitle: string;
}) {
  const colorClasses = {
    emerald: 'bg-emerald-100 text-emerald-600',
    amber: 'bg-amber-100 text-amber-600',
    red: 'bg-red-100 text-red-600',
    blue: 'bg-blue-100 text-blue-600'
  };

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">{label}</p>
            <p className="text-2xl font-bold">{value}</p>
            <p className="text-xs text-muted-foreground">{subtitle}</p>
          </div>
          <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center', colorClasses[color])}>
            <Icon className="w-5 h-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ============ MINI STAT CARD ============
function MiniStatCard({ label, value, color }: {
  label: string;
  value: number;
  color: 'emerald' | 'amber' | 'red' | 'blue' | 'purple';
}) {
  const colorClasses = {
    emerald: 'bg-emerald-100 text-emerald-600',
    amber: 'bg-amber-100 text-amber-600',
    red: 'bg-red-100 text-red-600',
    blue: 'bg-blue-100 text-blue-600',
    purple: 'bg-purple-100 text-purple-600'
  };

  return (
    <Card>
      <CardContent className="p-3">
        <div className="flex items-center gap-2">
          <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center', colorClasses[color])}>
            <span className="text-sm font-bold">{value}</span>
          </div>
          <p className="text-xs text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}