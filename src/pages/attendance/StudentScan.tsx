import { useState, useEffect, useRef } from 'react';
import { 
  QrCode, Camera, CheckCircle2, AlertCircle, 
  Loader2, X, Clock, Calendar, AlertTriangle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { Html5Qrcode } from 'html5-qrcode';

// Mapping hari: 0=Minggu, 1=Senin, ..., 6=Sabtu
const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function StudentScan() {
  const { profile } = useAuth();
  const [student, setStudent] = useState<any>(null);
  const [className, setClassName] = useState('-');
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [todayRecords, setTodayRecords] = useState<any[]>([]);
  const [schoolSettings, setSchoolSettings] = useState<any>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const scannerContainerId = 'qr-scanner-container';

  useEffect(() => {
    loadStudentData();
    loadSchoolSettings();
  }, []);

  useEffect(() => {
    if (student) loadTodayRecords();
  }, [student]);

  useEffect(() => {
    return () => {
      stopScanner();
    };
  }, []);

  async function loadStudentData() {
    if (!profile?.id) return;
    try {
      const { data, error } = await supabase
        .from('students')
        .select('*, classes(name, code)')
        .eq('user_id', profile.id)
        .single();
      
      if (!error && data) {
        setStudent(data);
        setClassName((data as any).classes?.name || '-');
      }
    } catch (err) {
      console.error('Error loading student:', err);
    }
  }

  async function loadSchoolSettings() {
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
  }

  async function loadTodayRecords() {
    if (!student) return;
    const today = new Date().toISOString().split('T')[0];
    try {
      const { data, error } = await supabase
        .from('attendance_records')
        .select('*, attendance_sessions(session_type, session_date)')
        .eq('student_id', student.id)
        .gte('recorded_at', `${today}T00:00:00`)
        .order('recorded_at', { ascending: false });
      
      if (!error && data) setTodayRecords(data);
    } catch (err) {
      console.error('Error loading records:', err);
    }
  }

  // Hitung status berdasarkan jam scan & pengaturan sekolah
  function calculateStatus(sessionType: string): string {
    if (!schoolSettings) return 'hadir_tepat_waktu';

    const now = new Date();

    if (sessionType === 'masuk') {
      const jamMasuk = schoolSettings.jam_masuk || '07:00';
      const toleransi = schoolSettings.toleransi_menit || 15;

      const [jam, menit] = jamMasuk.split(':').map(Number);
      const batasTepat = new Date(now);
      batasTepat.setHours(jam, menit, 0, 0);

      const batasTerlambat = new Date(now);
      batasTerlambat.setHours(jam, menit + toleransi, 0, 0);

      if (now <= batasTepat) return 'hadir_tepat_waktu';
      if (now <= batasTerlambat) return 'terlambat';
      return 'alfa';
    } else {
      const jamPulang = schoolSettings.jam_pulang || '15:00';
      const [jam, menit] = jamPulang.split(':').map(Number);
      const batasPulang = new Date(now);
      batasPulang.setHours(jam, menit, 0, 0);

      if (now >= batasPulang) return 'hadir_tepat_waktu';
      return 'pulang_cepat';
    }
  }

  function startScanner() {
    // 🔒 CEK HARI AKTIF SEBELAM BUKA KAMERA
    const hariIni = DAYS_ID[new Date().getDay()];
    if (schoolSettings?.hari_aktif && !schoolSettings.hari_aktif.includes(hariIni)) {
      setResult({ 
        type: 'error', 
        message: `📅 Hari ini (${hariIni}) adalah hari libur. Absensi tidak dapat dilakukan.` 
      });
      return;
    }

    setScanning(true);
    setResult(null);
    
    setTimeout(() => {
      try {
        const scanner = new Html5Qrcode(scannerContainerId);
        scannerRef.current = scanner;
        
        scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          onScanSuccess,
          onScanFailure
        );
      } catch (err) {
        console.error('Scanner error:', err);
        setResult({ type: 'error', message: 'Gagal mengakses kamera. Pastikan izin kamera diberikan.' });
        setScanning(false);
      }
    }, 100);
  }

  function stopScanner() {
    if (scannerRef.current) {
      scannerRef.current.stop().catch(console.error);
      scannerRef.current.clear();
      scannerRef.current = null;
    }
    setScanning(false);
  }

  async function onScanSuccess(decodedText: string) {
    stopScanner();
    
    try {
      // 🔒 CEK HARI AKTIF (double check)
      const hariIni = DAYS_ID[new Date().getDay()];
      if (schoolSettings?.hari_aktif && !schoolSettings.hari_aktif.includes(hariIni)) {
        setResult({ 
          type: 'error', 
          message: `📅 Hari ini (${hariIni}) adalah hari libur. Absensi tidak dapat dilakukan.` 
        });
        return;
      }

      // Parse QR data
      let qrData: any;
      try {
        qrData = JSON.parse(decodedText);
      } catch {
        qrData = { session_id: decodedText };
      }

      const sessionId = qrData.session_id || qrData.id;
      if (!sessionId) {
        throw new Error('QR Code tidak valid');
      }
      
      // Ambil info sesi dari database
      const { data: session, error: sessionError } = await supabase
        .from('attendance_sessions')
        .select('*')
        .eq('id', sessionId)
        .eq('status', 'open')
        .single();

      if (sessionError || !session) {
        throw new Error('Sesi absensi tidak ditemukan atau sudah ditutup');
      }

      // Cek apakah sudah absen untuk sesi ini
      const { data: existingRecord } = await supabase
        .from('attendance_records')
        .select('id')
        .eq('session_id', sessionId)
        .eq('student_id', student?.id)
        .single();
      
      if (existingRecord) {
        setResult({ 
          type: 'error', 
          message: `Anda sudah absen ${session.session_type === 'masuk' ? 'masuk' : 'pulang'} untuk sesi ini.` 
        });
        return;
      }

      // Hitung status berdasarkan jam
      const status = calculateStatus(session.session_type);

      // Submit attendance
      const { error } = await supabase
        .from('attendance_records')
        .insert([{
          session_id: sessionId,
          student_id: student?.id,
          status: status,
          recorded_at: new Date().toISOString()
        }]);
      
      if (error) throw error;
      
      const statusLabel = 
        status === 'hadir_tepat_waktu' ? 'Tepat Waktu ✅' :
        status === 'terlambat' ? 'Terlambat ⚠️' :
        status === 'pulang_cepat' ? 'Pulang Cepat ⚠️' :
        'Alfa ❌';

      setResult({ 
        type: 'success', 
        message: `Absensi ${session.session_type === 'masuk' ? 'masuk' : 'pulang'} berhasil! Status: ${statusLabel}` 
      });
      loadTodayRecords();
    } catch (err: any) {
      setResult({ 
        type: 'error', 
        message: err.message || 'Gagal memproses absensi' 
      });
    }
  }

  function onScanFailure(error: any) {
    // Ignore scan failures (continuous scanning)
  }

  const masukRecord = todayRecords.find(
    r => (r as any).attendance_sessions?.session_type === 'masuk'
  );
  const pulangRecord = todayRecords.find(
    r => (r as any).attendance_sessions?.session_type === 'pulang'
  );

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'hadir_tepat_waktu':
        return <span className="inline-flex px-2 py-1 rounded-md text-xs font-medium bg-emerald-100 text-emerald-700">Tepat Waktu</span>;
      case 'terlambat':
        return <span className="inline-flex px-2 py-1 rounded-md text-xs font-medium bg-amber-100 text-amber-700">Terlambat</span>;
      case 'pulang_cepat':
        return <span className="inline-flex px-2 py-1 rounded-md text-xs font-medium bg-orange-100 text-orange-700">Pulang Cepat</span>;
      case 'alfa':
        return <span className="inline-flex px-2 py-1 rounded-md text-xs font-medium bg-red-100 text-red-700">Alfa</span>;
      default:
        return <span className="inline-flex px-2 py-1 rounded-md text-xs font-medium bg-gray-100 text-gray-700">{status}</span>;
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Absensi Siswa</h1>
        <p className="text-muted-foreground">
          Halo, {student?.full_name || profile?.full_name} 👋
        </p>
      </div>

      {/* Info Pengaturan Jam */}
      {schoolSettings && (
        <Card className="bg-blue-50 border-blue-200">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Clock className="w-5 h-5 text-blue-600 flex-shrink-0" />
              <div className="text-sm text-blue-900">
                <strong>Jam Masuk:</strong> {schoolSettings.jam_masuk} • 
                <strong className="ml-2">Jam Pulang:</strong> {schoolSettings.jam_pulang} • 
                <strong className="ml-2">Toleransi:</strong> {schoolSettings.toleransi_menit} menit
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Student Info Card */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center overflow-hidden flex-shrink-0">
              {student?.photo_url ? (
                <img src={student.photo_url} alt={student.full_name} className="w-full h-full object-cover" />
              ) : (
                <span className="text-emerald-700 font-bold text-xl">
                  {student?.full_name?.split(' ').map((n: string) => n[0]).slice(0, 2).join('')}
                </span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-lg font-semibold truncate">{student?.full_name}</h2>
              <p className="text-sm text-muted-foreground">NIS: {student?.nis || '-'}</p>
              <p className="text-sm text-muted-foreground">Kelas: {className}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Today's Status */}
      <div className="grid grid-cols-2 gap-4">
        <Card className={cn(
          'border-2 transition-all',
          masukRecord ? 'border-emerald-500 bg-emerald-50' : 'border-dashed border-muted'
        )}>
          <CardContent className="p-4 text-center">
            <Clock className={cn(
              'w-8 h-8 mx-auto mb-2',
              masukRecord ? 'text-emerald-600' : 'text-muted-foreground'
            )} />
            <p className="text-sm font-medium">Absen Masuk</p>
            {masukRecord ? (
              <>
                <p className="text-lg font-bold text-emerald-600 mt-1">
                  {new Date(masukRecord.recorded_at).toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </p>
                <div className="mt-1">
                  {getStatusBadge(masukRecord.status)}
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground mt-1">Belum absen</p>
            )}
          </CardContent>
        </Card>

        <Card className={cn(
          'border-2 transition-all',
          pulangRecord ? 'border-blue-500 bg-blue-50' : 'border-dashed border-muted'
        )}>
          <CardContent className="p-4 text-center">
            <Calendar className={cn(
              'w-8 h-8 mx-auto mb-2',
              pulangRecord ? 'text-blue-600' : 'text-muted-foreground'
            )} />
            <p className="text-sm font-medium">Absen Pulang</p>
            {pulangRecord ? (
              <>
                <p className="text-lg font-bold text-blue-600 mt-1">
                  {new Date(pulangRecord.recorded_at).toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </p>
                <div className="mt-1">
                  {getStatusBadge(pulangRecord.status)}
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground mt-1">Belum absen</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Scanner Section */}
      {!scanning ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <QrCode className="w-5 h-5" />
              Scan QR Code
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-sm text-amber-800">
              <AlertTriangle className="w-4 h-4 inline mr-1" />
              <strong>Cara Scan:</strong> Tekan tombol di bawah, lalu arahkan kamera ke QR Code yang ditampilkan guru piket.
            </div>
            <Button 
              size="lg" 
              className="w-full h-14 text-base"
              onClick={startScanner}
            >
              <Camera className="w-5 h-5 mr-2" />
              Buka Kamera & Scan QR
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Camera className="w-5 h-5" />
                Pindai QR Code
              </span>
              <Button variant="ghost" size="sm" onClick={stopScanner}>
                <X className="w-4 h-4" />
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div id={scannerContainerId} className="w-full max-w-[400px] mx-auto rounded-lg overflow-hidden" />
            <p className="text-sm text-muted-foreground text-center mt-4">
              📱 Arahkan kamera ke QR Code yang ditampilkan guru piket
            </p>
          </CardContent>
        </Card>
      )}

      {/* Result Toast */}
      {result && (
        <div className={cn(
          'fixed bottom-4 left-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg',
          result.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'
        )}>
          {result.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
          )}
          <span className="text-sm font-medium flex-1">{result.message}</span>
          <button onClick={() => setResult(null)} className="flex-shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}