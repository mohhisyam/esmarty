import { useState, useEffect, useRef, useCallback } from 'react';
import { 
  QrCode, Camera, CheckCircle2, AlertCircle, 
  Loader2, X, Clock, Calendar, AlertTriangle,
  RotateCcw, Volume2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';

// Mapping hari: 0=Minggu, 1=Senin, ..., 6=Sabtu
const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

// 🔊 Fungsi untuk bunyi beep sukses
function playBeep() {
  try {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.frequency.value = 1000; // Frekuensi tinggi (beep jelas)
    oscillator.type = 'sine';
    
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
    
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.3);
  } catch (err) {
    console.error('Beep error:', err);
  }
}

// 📳 Fungsi untuk getar (mobile)
function vibrate(pattern: number | number[] = 100) {
  if ('vibrate' in navigator) {
    navigator.vibrate(pattern);
  }
}

export function StudentScan() {
  const { profile } = useAuth();
  const [student, setStudent] = useState<any>(null);
  const [className, setClassName] = useState('-');
  const [scanning, setScanning] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<{ type: 'success' | 'error'; message: string; detail?: any } | null>(null);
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

  // Auto-hide result setelah 5 detik (hanya untuk success)
  useEffect(() => {
    if (result?.type === 'success') {
      const timer = setTimeout(() => setResult(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [result]);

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

  // 🚀 SCANNER SUPER SENSITIF
  function startScanner() {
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
    setProcessing(false);
    
    // Delay sedikit biar DOM ready
    setTimeout(() => {
      try {
        // Bersihkan container dulu
        const container = document.getElementById(scannerContainerId);
        if (container) container.innerHTML = '';
        
        const scanner = new Html5Qrcode(scannerContainerId, {
          verbose: false, // Matikan log yang bikin lambat
          formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE] // Hanya scan QR (lebih cepat)
        });
        scannerRef.current = scanner;
        
        // 🔥 KONFIGURASI SUPER SENSITIF
        const config = {
          fps: 15, // Naikkan dari 10 ke 15 (scan lebih sering per detik)
          qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
            // Area scan responsif - 80% dari lebar layar, max 350px
            const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
            const qrboxSize = Math.floor(minEdge * 0.8);
            return {
              width: Math.min(qrboxSize, 350),
              height: Math.min(qrboxSize, 350)
            };
          },
          aspectRatio: 1.0, // Rasio 1:1 untuk fokus lebih baik
          disableFlip: false, // Tetap coba flip untuk QR yang terbalik
        };

        // 🔥 VIDEO CONSTRAINTS - Resolusi tinggi + kamera belakang
        const constraints = {
          facingMode: 'environment', // Kamera belakang
          width: { ideal: 1280, min: 640 }, // Resolusi tinggi
          height: { ideal: 720, min: 480 },
          focusMode: 'continuous' as MediaTrackConstraintSet['focusMode'], // Auto focus
          advanced: [
            {
              focusMode: 'continuous' as MediaTrackConstraintSet['focusMode'],
              exposureMode: 'continuous' as MediaTrackConstraintSet['exposureMode'],
              whiteBalanceMode: 'continuous' as MediaTrackConstraintSet['whiteBalanceMode'],
            }
          ]
        };

        scanner.start(
          constraints,
          config,
          onScanSuccess,
          onScanFailure
        ).catch((err) => {
          console.error('Scanner start error:', err);
          setResult({ 
            type: 'error', 
            message: 'Gagal mengakses kamera. Pastikan izin kamera diberikan dan tidak ada aplikasi lain yang menggunakan kamera.' 
          });
          setScanning(false);
        });
      } catch (err: any) {
        console.error('Scanner error:', err);
        setResult({ 
          type: 'error', 
          message: 'Gagal menginisialisasi scanner. Coba refresh halaman.' 
        });
        setScanning(false);
      }
    }, 200);
  }

  function stopScanner() {
    if (scannerRef.current) {
      scannerRef.current.stop().catch(console.error);
      scannerRef.current.clear();
      scannerRef.current = null;
    }
    setScanning(false);
    setProcessing(false);
  }

  const onScanSuccess = useCallback(async (decodedText: string) => {
    // Cegah double scan
    if (processing) return;
    setProcessing(true);
    
    // 🔊 Bunyi beep + getar saat QR terdeteksi
    playBeep();
    vibrate([100, 50, 100]); // Getar 2x
    
    // Stop scanner dulu biar tidak scan lagi
    stopScanner();
    
    try {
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
      
      // Ambil info sesi
      const { data: session, error: sessionError } = await supabase
        .from('attendance_sessions')
        .select('*')
        .eq('id', sessionId)
        .eq('status', 'open')
        .single();

      if (sessionError || !session) {
        throw new Error('Sesi absensi tidak ditemukan atau sudah ditutup');
      }

      // Cek duplikasi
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

      // Hitung status
      const status = calculateStatus(session.session_type);
      const scanTime = new Date();

      // Submit attendance
      const { error } = await supabase
        .from('attendance_records')
        .insert([{
          session_id: sessionId,
          student_id: student?.id,
          status: status,
          recorded_at: scanTime.toISOString()
        }]);
      
      if (error) throw error;
      
      // 🔊 Bunyi beep sukses + getar panjang
      playBeep();
      vibrate([200, 100, 200, 100, 200]); // Getar sukses
      
      const statusLabel = 
        status === 'hadir_tepat_waktu' ? 'Hadir Tepat Waktu ✅' :
        status === 'terlambat' ? 'Terlambat ⚠️' :
        status === 'pulang_cepat' ? 'Pulang Cepat ⚠️' :
        'Alfa ❌';

      setResult({ 
        type: 'success', 
        message: `Absensi ${session.session_type === 'masuk' ? 'Masuk' : 'Pulang'} Berhasil!`,
        detail: {
          status: statusLabel,
          time: scanTime.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
          sessionType: session.session_type === 'masuk' ? 'Masuk' : 'Pulang'
        }
      });
      
      loadTodayRecords();
    } catch (err: any) {
      vibrate([500]); // Getar panjang untuk error
      setResult({ 
        type: 'error', 
        message: err.message || 'Gagal memproses absensi' 
      });
    } finally {
      setProcessing(false);
    }
  }, [processing, student, schoolSettings]);

  function onScanFailure(error: any) {
    // Ignore - continuous scanning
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

      {/* Student Info */}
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
              <Button variant="ghost" size="sm" onClick={stopScanner} disabled={processing}>
                <X className="w-4 h-4" />
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {/* 🎯 Scanner Area - Lebih Besar & Responsif */}
            <div className="relative">
              <div 
                id={scannerContainerId} 
                className="w-full max-w-[500px] mx-auto rounded-xl overflow-hidden border-2 border-emerald-300"
                style={{ minHeight: '300px' }}
              />
              
              {/* 🔄 Loading overlay saat processing */}
              {processing && (
                <div className="absolute inset-0 bg-black/50 flex items-center justify-center rounded-xl">
                  <div className="bg-white rounded-lg p-4 flex items-center gap-3">
                    <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
                    <span className="text-sm font-medium">Memproses absensi...</span>
                  </div>
                </div>
              )}
            </div>
            
            <p className="text-sm text-muted-foreground text-center mt-4">
              📱 Arahkan kamera ke QR Code. Scanner akan otomatis mendeteksi.
            </p>
          </CardContent>
        </Card>
      )}

      {/* 🎉 NOTIFIKASI SUKSES - BESAR & JELAS */}
      {result?.type === 'success' && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden">
            {/* Header hijau */}
            <div className="bg-gradient-to-r from-emerald-500 to-green-600 p-6 text-center">
              <div className="w-20 h-20 rounded-full bg-white/20 flex items-center justify-center mx-auto mb-3 animate-bounce">
                <CheckCircle2 className="w-12 h-12 text-white" />
              </div>
              <h2 className="text-xl font-bold text-white">ABSENSI BERHASIL!</h2>
            </div>
            
            {/* Detail */}
            <div className="p-6 space-y-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between py-2 border-b border-slate-100">
                  <span className="text-sm text-slate-600">Nama</span>
                  <span className="text-sm font-semibold text-slate-900">{student?.full_name}</span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-slate-100">
                  <span className="text-sm text-slate-600">NIS</span>
                  <span className="text-sm font-semibold text-slate-900">{student?.nis}</span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-slate-100">
                  <span className="text-sm text-slate-600">Kelas</span>
                  <span className="text-sm font-semibold text-slate-900">{className}</span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-slate-100">
                  <span className="text-sm text-slate-600">Sesi</span>
                  <span className="text-sm font-semibold text-slate-900">{result.detail?.sessionType}</span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-slate-100">
                  <span className="text-sm text-slate-600">Waktu</span>
                  <span className="text-sm font-semibold text-slate-900">{result.detail?.time}</span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-sm text-slate-600">Status</span>
                  <span className="text-sm font-bold text-emerald-600">{result.detail?.status}</span>
                </div>
              </div>
              
              <p className="text-center text-sm text-emerald-700 font-medium pt-2">
                🎉 Selamat belajar!
              </p>
              
              <div className="flex gap-2 pt-2">
                <Button 
                  variant="outline" 
                  onClick={() => setResult(null)}
                  className="flex-1"
                >
                  Tutup
                </Button>
                <Button 
                  onClick={() => {
                    setResult(null);
                    setTimeout(() => startScanner(), 300);
                  }}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700"
                >
                  <RotateCcw className="w-4 h-4 mr-1" />
                  Scan Lagi
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ❌ NOTIFIKASI ERROR */}
      {result?.type === 'error' && (
        <div className="fixed bottom-4 left-4 right-4 z-50 flex items-start gap-3 p-4 rounded-xl shadow-lg bg-red-600 text-white">
          <AlertCircle className="w-6 h-6 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-semibold text-sm">Gagal Absen</p>
            <p className="text-xs mt-1 opacity-90">{result.message}</p>
          </div>
          <button 
            onClick={() => setResult(null)} 
            className="flex-shrink-0 p-1 hover:bg-white/20 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}