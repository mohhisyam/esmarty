import { useState, useEffect } from 'react';
import {
  Calendar,
  Clock,
  Users,
  CheckCircle2,
  XCircle,
  Download,
  Filter,
  Loader2,
  AlertCircle,
  FileText,
  TrendingUp,
  MessageCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { sendWhatsAppManual, templateTerlambat, templateAlfa } from '@/lib/whatsapp';

type AttendanceSession = {
  id: string;
  teacher_id: string;
  session_date: string;
  session_type: 'masuk' | 'pulang';
  status: 'open' | 'closed' | 'expired';
  started_at: string;
  ended_at: string | null;
  created_at: string;
};

type AttendanceRecord = {
  id: string;
  session_id: string;
  student_id: string;
  status: string;
  recorded_at: string;
  recorded_by: string | null;
  gps_latitude: number | null;
  gps_longitude: number | null;
  notes: string | null;
  corrected_at: string | null;
  corrected_by: string | null;
  correction_reason: string | null;
};

type Student = {
  id: string;
  full_name: string;
  nis: string;
  photo_url: string | null;
  parent_phone?: string;
  class_id?: string;
  classes?: { name: string };
};

const SESSION_TYPE_LABELS: Record<string, string> = {
  masuk: 'Absen Masuk',
  pulang: 'Absen Pulang'
};

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  hadir_tepat_waktu: { label: 'Tepat Waktu', color: 'bg-emerald-100 text-emerald-700', icon: CheckCircle2 },
  terlambat: { label: 'Terlambat', color: 'bg-amber-100 text-amber-700', icon: Clock },
  izin: { label: 'Izin', color: 'bg-blue-100 text-blue-700', icon: FileText },
  sakit: { label: 'Sakit', color: 'bg-purple-100 text-purple-700', icon: AlertCircle },
  alfa: { label: 'Alfa', color: 'bg-red-100 text-red-700', icon: XCircle }
};

export function AttendanceHistory() {
  const { profile } = useAuth();
  const isStudent = profile?.role === 'siswa';
  const isTeacher = ['guru_piket', 'super_admin', 'admin', 'waka_kesiswaan'].includes(profile?.role || '');

  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [records, setRecords] = useState<(AttendanceRecord & { students?: Student })[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterDate, setFilterDate] = useState('');
  const [filterType, setFilterType] = useState('');
  const [selectedSession, setSelectedSession] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  function showToast(type: 'success' | 'error', message: string) {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3000);
  }

  async function loadData() {
    setLoading(true);
    try {
      let sessionQuery = supabase
        .from('attendance_sessions')
        .select('*')
        .order('started_at', { ascending: false });

      if (isTeacher && !['super_admin', 'admin', 'waka_kesiswaan'].includes(profile?.role || '')) {
        sessionQuery = sessionQuery.eq('teacher_id', profile?.id);
      }

      const { data: sessionsData, error: sessionError } = await sessionQuery;
      if (sessionError) throw sessionError;
      setSessions(sessionsData || []);

      let recordQuery = supabase
        .from('attendance_records')
        .select('*, students(full_name, nis, photo_url, parent_phone, class_id, classes(name))')
        .order('recorded_at', { ascending: false });

      if (isStudent) {
        const { data: studentData } = await supabase
          .from('students')
          .select('id')
          .eq('user_id', profile?.id)
          .single();
        
        if (studentData) {
          recordQuery = recordQuery.eq('student_id', studentData.id);
        }
      }

      const { data: recordsData, error: recordError } = await recordQuery;
      if (recordError) throw recordError;
      setRecords(recordsData || []);
    } catch (err: any) {
      showToast('error', `Gagal memuat data: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  const filteredSessions = sessions.filter(s => {
    const matchDate = !filterDate || s.session_date === filterDate;
    const matchType = !filterType || s.session_type === filterType;
    return matchDate && matchType;
  });

  const filteredRecords = selectedSession
    ? records.filter(r => r.session_id === selectedSession)
    : records;

  const totalRecords = filteredRecords.length;
  const presentCount = filteredRecords.filter(r => 
    r.status === 'hadir_tepat_waktu' || r.status === 'terlambat'
  ).length;
  const onTimeCount = filteredRecords.filter(r => r.status === 'hadir_tepat_waktu').length;
  const lateCount = filteredRecords.filter(r => r.status === 'terlambat').length;

  function handleExport() {
    const data = filteredRecords.map(r => ({
      Tanggal: (r as any).attendance_sessions?.session_date || '-',
      Sesi: SESSION_TYPE_LABELS[(r as any).attendance_sessions?.session_type || 'masuk'] || '-',
      Nama: (r as any).students?.full_name || '-',
      NIS: (r as any).students?.nis || '-',
      Status: STATUS_CONFIG[r.status as keyof typeof STATUS_CONFIG]?.label || r.status,
      Waktu: new Date(r.recorded_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
    }));

    if (data.length === 0) {
      showToast('error', 'Tidak ada data untuk diexport');
      return;
    }

    const headers = Object.keys(data[0]);
    const csv = [
      headers.join(','),
      ...data.map(row => headers.map(h => `"${(row as any)[h] || ''}"`).join(','))
    ].join('\n');

    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `riwayat-absensi-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('success', 'Data berhasil diexport');
  }

  // 📱 FUNGSI KIRIM WHATSAPP
  function handleSendWhatsApp(record: any) {
    const student = record.students;
    if (!student) {
      showToast('error', 'Data siswa tidak ditemukan');
      return;
    }

    const parentPhone = student.parent_phone;
    if (!parentPhone) {
      showToast('error', `Nomor HP orang tua belum diisi untuk siswa ${student.full_name}`);
      return;
    }

    const nama = student.full_name || '';
    const kelas = (student as any).classes?.name || '-';
    const jamScan = new Date(record.recorded_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

    let pesan = '';
    if (record.status === 'terlambat') {
      pesan = templateTerlambat(nama, kelas, '07:00', jamScan);
    } else if (record.status === 'alfa') {
      pesan = templateAlfa(nama, kelas);
    } else {
      showToast('error', 'Hanya siswa terlambat/alfa yang bisa dikirim notifikasi');
      return;
    }

    sendWhatsAppManual(parentPhone, pesan);
    showToast('success', `Membuka WhatsApp untuk ${nama}`);
  }

  function getSessionById(sessionId: string) {
    return sessions.find(s => s.id === sessionId);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Riwayat Absensi</h1>
          <p className="text-muted-foreground">
            {isStudent ? 'Riwayat absensi Anda' : 'Riwayat semua sesi absensi'}
          </p>
        </div>
        <Button variant="outline" onClick={handleExport}>
          <Download className="w-4 h-4 mr-2" />
          Export CSV
        </Button>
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

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard label="Total Absen" value={totalRecords} icon={FileText} color="blue" />
        <StatCard label="Hadir" value={presentCount} icon={CheckCircle2} color="emerald" />
        <StatCard label="Tepat Waktu" value={onTimeCount} icon={TrendingUp} color="green" />
        <StatCard label="Terlambat" value={lateCount} icon={Clock} color="amber" />
      </div>

      {!isStudent && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <Filter className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm font-medium">Filter</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Tanggal</label>
                <input
                  type="date"
                  value={filterDate}
                  onChange={(e) => setFilterDate(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Jenis Sesi</label>
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">Semua Sesi</option>
                  <option value="masuk">Absen Masuk</option>
                  <option value="pulang">Absen Pulang</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Sesi Spesifik</label>
                <select
                  value={selectedSession || ''}
                  onChange={(e) => setSelectedSession(e.target.value || null)}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">Semua Sesi</option>
                  {filteredSessions.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.session_date} - {SESSION_TYPE_LABELS[s.session_type] || s.session_type}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
        </div>
      ) : filteredRecords.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
              <Calendar className="w-8 h-8 text-muted-foreground" />
            </div>
            <h3 className="font-semibold mb-1">Belum ada riwayat absensi</h3>
            <p className="text-sm text-muted-foreground">
              {isStudent 
                ? 'Anda belum melakukan absensi' 
                : 'Belum ada sesi absensi yang tercatat'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {selectedSession ? (
            <SessionRecords
              session={getSessionById(selectedSession)!}
              records={filteredRecords}
              onSendWhatsApp={handleSendWhatsApp}
              isTeacher={isTeacher}
            />
          ) : (
            filteredSessions.map(session => {
              const sessionRecords = records.filter(r => r.session_id === session.id);
              return (
                <SessionSummary
                  key={session.id}
                  session={session}
                  records={sessionRecords}
                  onViewDetails={() => setSelectedSession(session.id)}
                />
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, icon: Icon, color }: {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  color: 'emerald' | 'blue' | 'amber' | 'green';
}) {
  const colorClasses = {
    emerald: 'bg-emerald-100 text-emerald-600',
    blue: 'bg-blue-100 text-blue-600',
    amber: 'bg-amber-100 text-amber-600',
    green: 'bg-green-100 text-green-600'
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

function SessionSummary({ session, records, onViewDetails }: {
  session: AttendanceSession;
  records: (AttendanceRecord & { students?: Student })[];
  onViewDetails: () => void;
}) {
  const presentCount = records.filter(r => 
    r.status === 'hadir_tepat_waktu' || r.status === 'terlambat'
  ).length;
  const lateCount = records.filter(r => r.status === 'terlambat').length;

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-lg bg-emerald-100 flex items-center justify-center">
              <Calendar className="w-6 h-6 text-emerald-600" />
            </div>
            <div>
              <p className="font-semibold">
                {SESSION_TYPE_LABELS[session.session_type] || session.session_type}
              </p>
              <p className="text-sm text-muted-foreground">
                {new Date(session.session_date).toLocaleDateString('id-ID', {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {records.length} siswa absen • {presentCount} hadir • {lateCount} terlambat
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={onViewDetails}>
            <Users className="w-4 h-4 mr-1" />
            Detail
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ✅ SESSION RECORDS DENGAN TOMBOL WHATSAPP
function SessionRecords({ session, records, onSendWhatsApp, isTeacher }: {
  session: AttendanceSession;
  records: (AttendanceRecord & { students?: Student })[];
  onSendWhatsApp: (record: any) => void;
  isTeacher: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Detail: {SESSION_TYPE_LABELS[session.session_type] || session.session_type} - {session.session_date}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">SISWA</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">NIS</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">STATUS</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">WAKTU</th>
                {isTeacher && (
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">AKSI</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {records.map(record => {
                const StatusIcon = STATUS_CONFIG[record.status as keyof typeof STATUS_CONFIG]?.icon || FileText;
                const isProblem = record.status === 'terlambat' || record.status === 'alfa';
                const hasPhone = (record as any).students?.parent_phone;

                return (
                  <tr key={record.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-emerald-100 flex items-center justify-center overflow-hidden flex-shrink-0">
                          {(record as any).students?.photo_url ? (
                            <img src={(record as any).students.photo_url} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-emerald-700 font-semibold text-sm">
                              {((record as any).students?.full_name || '?').split(' ').map((n: string) => n[0]).slice(0, 2).join('')}
                            </span>
                          )}
                        </div>
                        <div>
                          <span className="font-medium text-sm block">
                            {(record as any).students?.full_name || 'Siswa'}
                          </span>
                          {isProblem && !hasPhone && (
                            <span className="text-[10px] text-red-600">⚠️ No HP kosong</span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm">{(record as any).students?.nis || '-'}</td>
                    <td className="px-4 py-3">
                      <span className={cn(
                        'inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium',
                        STATUS_CONFIG[record.status as keyof typeof STATUS_CONFIG]?.color
                      )}>
                        <StatusIcon className="w-3 h-3" />
                        {STATUS_CONFIG[record.status as keyof typeof STATUS_CONFIG]?.label || record.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">
                      {new Date(record.recorded_at).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </td>
                    {isTeacher && (
                      <td className="px-4 py-3">
                        {isProblem ? (
                          <button
                            onClick={() => onSendWhatsApp(record)}
                            disabled={!hasPhone}
                            className={cn(
                              'inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
                              hasPhone
                                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                            )}
                            title={hasPhone ? 'Kirim WhatsApp ke Orang Tua' : 'Nomor HP belum diisi'}
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            {hasPhone ? 'Kirim WA' : 'No HP Kosong'}
                          </button>
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}