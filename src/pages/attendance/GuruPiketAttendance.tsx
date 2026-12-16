import { useState, useEffect } from 'react';
import {
  QrCode,
  LogIn,
  LogOut,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  Copy,
  ExternalLink,
  CalendarOff,
  Users,
  X,
  AlertTriangle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';

// Mapping hari: 0=Minggu, 1=Senin, ..., 6=Sabtu
const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function GuruPiketAttendance() {
  const { profile } = useAuth();
  const [activeSession, setActiveSession] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ type: string; msg: string } | null>(null);
  const [schoolSettings, setSchoolSettings] = useState<any>(null);
  const [isHoliday, setIsHoliday] = useState(false);
  
  // 🆕 State untuk Auto Alfa
  const [unscannedCount, setUnscannedCount] = useState(0);
  const [totalStudents, setTotalStudents] = useState(0);
  const [showCloseModal, setShowCloseModal] = useState(false);

  const notify = (type: string, msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3000);
  };

  const today = new Date().toISOString().split('T')[0];
  const hariIni = DAYS_ID[new Date().getDay()];
  const currentTime = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

  useEffect(() => {
    loadActiveSession();
    loadSchoolSettings();
  }, []);

  // 🆕 Update counter setiap 5 detik saat sesi aktif
  useEffect(() => {
    if (activeSession) {
      loadUnscannedCount();
      const interval = setInterval(loadUnscannedCount, 5000);
      return () => clearInterval(interval);
    }
  }, [activeSession]);

  // 🔒 Cek apakah hari ini hari aktif
  useEffect(() => {
    if (schoolSettings?.hari_aktif) {
      const aktif = schoolSettings.hari_aktif.includes(hariIni);
      setIsHoliday(!aktif);
    }
  }, [schoolSettings, hariIni]);

  const loadSchoolSettings = async () => {
    try {
      const { data } = await supabase
        .from('school_settings')
        .select('*')
        .limit(1)
        .single();
      setSchoolSettings(data);
    } catch (err) {
      console.error('Error loading settings:', err);
    }
  };

  const loadActiveSession = async () => {
    try {
      const { data } = await supabase
        .from('attendance_sessions')
        .select('*')
        .eq('session_date', today)
        .eq('status', 'open')
        .order('started_at', { ascending: false })
        .limit(1)
        .single();
      setActiveSession(data);
    } catch (err) {
      console.error('Error loading session:', err);
    }
  };

  // 🆕 Hitung siswa yang belum scan di sesi aktif
  const loadUnscannedCount = async () => {
    if (!activeSession) return;
    try {
      // Total siswa aktif
      const { count: total } = await supabase
        .from('students')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'aktif');
      setTotalStudents(total || 0);

      // Siswa yang sudah scan di sesi ini
      const { count: scanned } = await supabase
        .from('attendance_records')
        .select('*', { count: 'exact', head: true })
        .eq('session_id', activeSession.id);

      const unscanned = (total || 0) - (scanned || 0);
      setUnscannedCount(unscanned);
    } catch (err) {
      console.error('Error loading unscanned count:', err);
    }
  };

  const startSession = async (type: 'masuk' | 'pulang') => {
    // 🔒 CEK HARI AKTIF SEBELAM MEMBUKA SESI
    if (schoolSettings?.hari_aktif && !schoolSettings.hari_aktif.includes(hariIni)) {
      notify('error', `📅 Hari ini (${hariIni}) adalah hari libur. Tidak dapat membuka sesi absensi.`);
      return;
    }

    setLoading(true);
    try {
      // Cek apakah sudah ada sesi dengan tipe yang sama hari ini
      const { data: existing } = await supabase
        .from('attendance_sessions')
        .select('id')
        .eq('session_date', today)
        .eq('session_type', type)
        .eq('status', 'open');

      if (existing && existing.length > 0) {
        // Hapus sesi lama
        await supabase.from('attendance_sessions').delete().eq('id', existing[0].id);
      }

      const { data, error } = await supabase
        .from('attendance_sessions')
        .insert([{
          teacher_id: profile?.id,
          session_type: type,
          session_date: today,
          status: 'open'
        }])
        .select()
        .single();

      if (error) throw error;
      setActiveSession(data);
      notify('success', `Sesi ${type} berhasil dibuka!`);
    } catch (err: any) {
      notify('error', err.message);
    } finally {
      setLoading(false);
    }
  };

  // 🆕 Tampilkan modal konfirmasi (bukan confirm() browser)
  const handleCloseSessionClick = () => {
    if (!activeSession) return;
    loadUnscannedCount(); // Refresh data sebelum tampilkan modal
    setShowCloseModal(true);
  };

  // 🆕 Fungsi tutup sesi dengan auto Alfa
  const closeSession = async () => {
    if (!activeSession) return;
    setLoading(true);
    setShowCloseModal(false);

    try {
      // 🎯 LANGKAH 1: Panggil fungsi SQL untuk auto-mark Alfa
      const { error: alfaError } = await supabase.rpc('auto_mark_absent_as_alfa', {
        p_session_id: activeSession.id
      });

      if (alfaError) {
        console.error('Error auto-mark alfa:', alfaError);
        // Tetap lanjutkan tutup sesi meskipun auto-mark gagal
      }

      // 🎯 LANGKAH 2: Update status sesi jadi 'closed'
      const { error: sessionError } = await supabase
        .from('attendance_sessions')
        .update({ 
          status: 'closed',
          ended_at: new Date().toISOString()
        })
        .eq('id', activeSession.id);

      if (sessionError) throw sessionError;

      // 🎯 LANGKAH 3: Notifikasi & reset state
      setActiveSession(null);
      setUnscannedCount(0);
      
      if (unscannedCount > 0) {
        notify('success', `✅ Sesi ditutup. ${unscannedCount} siswa otomatis ditandai ALFA karena tidak scan.`);
      } else {
        notify('success', '✅ Sesi ditutup. Semua siswa sudah melakukan scan.');
      }
    } catch (err: any) {
      notify('error', `Gagal menutup sesi: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const getQRCodeUrl = () => {
    if (!activeSession) return '';
    return `${window.location.origin}/attendance/scan?session=${activeSession.id}`;
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div className={cn(
          'fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg text-white',
          toast.type === 'success' ? 'bg-emerald-600' : 'bg-red-600'
        )}>
          {toast.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
          <span className="text-sm">{toast.msg}</span>
        </div>
      )}

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Sesi Absensi</h1>
        <p className="text-muted-foreground">Guru Piket: {profile?.full_name}</p>
        <p className="text-sm text-muted-foreground mt-1">
          📅 {new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} • 🕐 {currentTime}
        </p>
      </div>

      {/* 🔒 Banner Hari Libur */}
      {isHoliday && (
        <Card className="bg-gradient-to-r from-red-50 to-orange-50 border-red-200">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center flex-shrink-0">
                <CalendarOff className="w-5 h-5 text-red-600" />
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-red-900 mb-1">📅 Hari Ini Libur ({hariIni})</h3>
                <p className="text-sm text-red-800">
                  Tidak dapat membuka sesi absensi karena hari ini adalah hari libur sekolah. 
                  Sesi absensi hanya dapat dibuka pada hari aktif: 
                  <strong> {schoolSettings?.hari_aktif?.join(', ') || '-'}</strong>
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Info Card */}
      {!isHoliday && (
        <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0">
                <QrCode className="w-5 h-5 text-blue-600" />
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-blue-900 mb-1">📱 Cara Penggunaan</h3>
                <ol className="text-sm text-blue-800 space-y-1 list-decimal list-inside">
                  <li>Pilih <strong>"Sesi Masuk"</strong> (pagi) atau <strong>"Sesi Pulang"</strong> (siang)</li>
                  <li>QR Code akan muncul di layar</li>
                  <li>Siswa scan QR Code menggunakan HP mereka</li>
                  <li>Saat sesi ditutup, siswa yang belum scan otomatis ditandai <strong>ALFA</strong></li>
                </ol>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tombol Sesi */}
      {!activeSession ? (
        <Card className={isHoliday ? 'opacity-50' : ''}>
          <CardContent className="p-6">
            <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
              <QrCode className="w-5 h-5" />
              Mulai Sesi Absensi
            </h2>
            <p className="text-sm text-muted-foreground mb-4">
              Pilih jenis sesi untuk menampilkan QR Code dinamis yang akan dipindai oleh siswa.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Button
                onClick={() => startSession('masuk')}
                disabled={loading || isHoliday}
                className="h-20 text-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <Loader2 className="w-6 h-6 animate-spin" />
                ) : (
                  <>
                    <LogIn className="w-6 h-6 mr-2" />
                    Sesi Masuk
                  </>
                )}
              </Button>
              <Button
                onClick={() => startSession('pulang')}
                disabled={loading || isHoliday}
                variant="outline"
                className="h-20 text-lg border-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <Loader2 className="w-6 h-6 animate-spin" />
                ) : (
                  <>
                    <LogOut className="w-6 h-6 mr-2" />
                    Sesi Pulang
                  </>
                )}
              </Button>
            </div>
            {isHoliday && (
              <p className="text-center text-sm text-red-600 mt-4 font-medium">
                🔒 Tombol dinonaktifkan karena hari ini ({hariIni}) adalah hari libur
              </p>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card className="border-2 border-emerald-500">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  Sesi {activeSession.session_type === 'masuk' ? 'Masuk' : 'Pulang'} Aktif
                </h2>
                <p className="text-sm text-muted-foreground">
                  Dimulai: {new Date(activeSession.started_at).toLocaleTimeString('id-ID')}
                </p>
              </div>
              <Button 
                variant="destructive" 
                onClick={handleCloseSessionClick}
                disabled={loading}
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <LogOut className="w-4 h-4 mr-2" />
                    Tutup Sesi
                  </>
                )}
              </Button>
            </div>

            {/* 🆕 Statistik Real-time */}
            <div className="grid grid-cols-3 gap-3 mb-4">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-center">
                <Users className="w-5 h-5 text-blue-600 mx-auto mb-1" />
                <p className="text-2xl font-bold text-blue-900">{totalStudents}</p>
                <p className="text-xs text-blue-700">Total Siswa</p>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-center">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 mx-auto mb-1" />
                <p className="text-2xl font-bold text-emerald-900">{totalStudents - unscannedCount}</p>
                <p className="text-xs text-emerald-700">Sudah Scan</p>
              </div>
              <div className={cn(
                'border rounded-lg p-3 text-center',
                unscannedCount > 0 
                  ? 'bg-amber-50 border-amber-200' 
                  : 'bg-slate-50 border-slate-200'
              )}>
                <AlertCircle className={cn(
                  'w-5 h-5 mx-auto mb-1',
                  unscannedCount > 0 ? 'text-amber-600' : 'text-slate-400'
                )} />
                <p className={cn(
                  'text-2xl font-bold',
                  unscannedCount > 0 ? 'text-amber-900' : 'text-slate-600'
                )}>
                  {unscannedCount}
                </p>
                <p className={cn(
                  'text-xs',
                  unscannedCount > 0 ? 'text-amber-700' : 'text-slate-500'
                )}>
                  Belum Scan
                </p>
              </div>
            </div>

            {/* 🆕 Warning jika ada yang belum scan */}
            {unscannedCount > 0 && (
              <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm text-amber-800">
                  <strong>⚠️ Ada {unscannedCount} siswa belum scan!</strong>
                  <p className="text-xs text-amber-700 mt-1">
                    Jika sesi ditutup sekarang, mereka akan otomatis ditandai <strong>ALFA</strong>.
                  </p>
                </div>
              </div>
            )}

            {/* QR Code Display */}
            <div className="bg-white p-8 rounded-xl border-2 border-dashed border-emerald-300 text-center">
              <div className="mb-4">
                <QrCode className="w-64 h-64 mx-auto text-emerald-600" />
              </div>
              <p className="text-lg font-bold text-emerald-900 mb-2">
                Scan QR Code Ini untuk Absen {activeSession.session_type === 'masuk' ? 'Masuk' : 'Pulang'}
              </p>
              <p className="text-sm text-muted-foreground mb-4">
                Arahkan kamera HP siswa ke QR Code di atas
              </p>
              <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <Clock className="w-4 h-4" />
                <span>Sesi aktif sejak {new Date(activeSession.started_at).toLocaleTimeString('id-ID')}</span>
              </div>
            </div>

            {/* URL untuk testing */}
            <div className="mt-4 p-3 bg-slate-100 rounded-lg">
              <p className="text-xs font-medium text-slate-700 mb-1">URL Scan (untuk testing):</p>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-xs bg-white px-2 py-1 rounded border truncate">
                  {getQRCodeUrl()}
                </code>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard.writeText(getQRCodeUrl());
                    notify('success', 'URL disalin!');
                  }}
                >
                  <Copy className="w-4 h-4" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => window.open(getQRCodeUrl(), '_blank')}
                >
                  <ExternalLink className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 🆕 MODAL KONFIRMASI TUTUP SESI */}
      {showCloseModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
                Konfirmasi Tutup Sesi
              </h2>
              <button 
                onClick={() => setShowCloseModal(false)} 
                className="p-1 hover:bg-muted rounded-lg"
                disabled={loading}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className={cn(
                'p-4 rounded-lg border',
                unscannedCount > 0 
                  ? 'bg-amber-50 border-amber-200' 
                  : 'bg-emerald-50 border-emerald-200'
              )}>
                <p className="text-sm font-semibold mb-2">
                  {unscannedCount > 0 
                    ? `⚠️ Ada ${unscannedCount} siswa yang BELUM SCAN!` 
                    : '✅ Semua siswa sudah melakukan scan'}
                </p>
                <div className="text-xs space-y-1 text-slate-700">
                  <p>• Total Siswa: <strong>{totalStudents}</strong></p>
                  <p>• Sudah Scan: <strong>{totalStudents - unscannedCount}</strong></p>
                  <p>• Belum Scan: <strong>{unscannedCount}</strong></p>
                </div>
              </div>

              {unscannedCount > 0 ? (
                <p className="text-sm text-slate-700">
                  Jika sesi ditutup sekarang, <strong>{unscannedCount} siswa</strong> yang belum scan akan 
                  <strong> OTOMATIS ditandai ALFA</strong> oleh sistem.
                </p>
              ) : (
                <p className="text-sm text-slate-700">
                  Semua siswa sudah scan. Sesi bisa ditutup dengan aman.
                </p>
              )}

              <div className="flex gap-2 pt-2">
                <Button 
                  variant="outline" 
                  onClick={() => setShowCloseModal(false)} 
                  className="flex-1"
                  disabled={loading}
                >
                  Batal
                </Button>
                <Button 
                  onClick={closeSession} 
                  disabled={loading}
                  className="flex-1 bg-red-600 hover:bg-red-700"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                      Memproses...
                    </>
                  ) : (
                    <>
                      <LogOut className="w-4 h-4 mr-2" />
                      Ya, Tutup Sesi
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}