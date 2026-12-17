import { useState, useEffect, useRef, useCallback } from 'react';
import { 
  QrCode, Camera, CheckCircle2, AlertCircle, 
  Loader2, X, Clock, Calendar, AlertTriangle,
  RotateCcw
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';

const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function playBeep() {
  try {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    oscillator.frequency.value = 1000;
    oscillator.type = 'sine';
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.3);
  } catch (err) {
    console.error('Beep error:', err);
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
    console.log('🔍 [DEBUG] Profile:', profile);
    loadStudentData();
    loadSchoolSettings();
  }, []);

  useEffect(() => {
    if (student) {
      console.log('🔍 [DEBUG] Student loaded:', student);
      loadTodayRecords();
    }
  }, [student]);

  useEffect(() => {
    return () => {
      stopScanner();
    };
  }, []);

  useEffect(() => {
    if (result?.type === 'success') {
      const timer = setTimeout(() => setResult(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [result]);

  async function loadStudentData() {
    if (!profile?.id) {
      console.error('❌ [DEBUG] Profile ID tidak ada! Siswa belum login?');
      return;
    }
    try {
      console.log('🔍 [DEBUG] Loading student data untuk user_id:', profile.id);
      const { data, error } = await supabase
        .from('students')
        .select('*, classes(name, code)')
        .eq('user_id', profile.id)
        .single();
      
      console.log('🔍 [DEBUG] Student data result:', { data, error });
      
      if (!error && data) {
        setStudent(data);
        setClassName((data as any).classes?.name || '-');
      } else if (error) {
        console.error('❌ [DEBUG] Error load student:', error);
      }
    } catch (err) {
      console.error('❌ [DEBUG] Exception load student:', err);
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
      
      console.log('🔍 [DEBUG] Today records:', { data, error });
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

  function startScanner() {
    const hariIni = DAYS_ID[new Date().getDay()];
    if (schoolSettings?.hari_aktif && !schoolSettings.hari_aktif.includes(hariIni)) {
      setResult({ 
        type: 'error', 
        message: `📅 Hari ini (${hariIni}) adalah hari libur.` 
      });
      return;
    }

    // ✅ CEK: Apakah siswa sudah login dan data student sudah load?
    if (!student) {
      setResult({ 
        type: 'error', 
        message: '⚠️ Data siswa belum termuat. Pastikan Anda sudah login dengan akun siswa yang valid.' 
      });
      return;
    }

    setScanning(true);
    setResult(null);
    setProcessing(false);
    
    setTimeout(() => {
      try {
        const container = document.getElementById(scannerContainerId);
        if (container) container.innerHTML = '';
        
        const scanner = new Html5Qrcode(scannerContainerId, {
          verbose: false,
          formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE]
        });
        scannerRef.current = scanner;
        
        const config = {
          fps: 15,
          qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
            const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
            const qrboxSize = Math.floor(minEdge * 0.8);
            return {
              width: Math.min(qrboxSize, 350),
              height: Math.min(qrboxSize, 350)
            };
          },
          aspectRatio: 1.0,
          disableFlip: false,
        };

        const constraints = {
          facingMode: 'environment',
          width: { ideal: 1280, min: 640 },
          height: { ideal: 720, min: 480 },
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
          console.error('❌ [DEBUG] Scanner start error:', err);
          setResult({ 
            type: 'error', 
            message: 'Gagal mengakses kamera. Pastikan izin kamera diberikan.' 
          });
          setScanning(false);
        });
      } catch (err: any) {
        console.error('❌ [DEBUG] Scanner init error:', err);
        setResult({ 
          type: 'error', 
          message: 'Gagal menginisialisasi scanner.' 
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
    console.log('🔍 [DEBUG] QR terdeteksi! Isi QR:', decodedText);
    
    if (processing) {
      console.log('⚠️ [DEBUG] Processing masih berjalan, skip scan');
      return;
    }
    setProcessing(true);
    
    playBeep();
    stopScanner();
    
    try {
      // Step 1: Parse QR Data
      console.log('🔍 [DEBUG] Step 1: Parse QR data...');
      let qrData: any;
      try {
        qrData = JSON.parse(decodedText);
        console.log('🔍 [DEBUG] QR data parsed:', qrData);
      } catch {
        qrData = { session_id: decodedText };
        console.log('🔍 [DEBUG] QR data fallback:', qrData);
      }

      const sessionId = qrData.session_id || qrData.id;
      console.log('🔍 [DEBUG] Session ID:', sessionId);
      
      if (!sessionId) {
        throw new Error('QR Code tidak valid (tidak ada session_id)');
      }
      
      // Step 2: Cek session di database
      console.log('🔍 [DEBUG] Step 2: Cek session di database...');
      const { data: session, error: sessionError } = await supabase
        .from('attendance_sessions')
        .select('*')
        .eq('id', sessionId)
        .eq('status', 'open')
        .single();

      console.log('🔍 [DEBUG] Session result:', { session, sessionError });

      if (sessionError || !session) {
        throw new Error('Sesi absensi tidak ditemukan atau sudah ditutup');
      }

      // Step 3: Cek duplikasi
      console.log('🔍 [DEBUG] Step 3: Cek duplikasi absensi...');
      const { data: existingRecord, error: existingError } = await supabase
        .from('attendance_records')
        .select('id')
        .eq('session_id', sessionId)
        .eq('student_id', student?.id)
        .single();
      
      console.log('🔍 [DEBUG] Existing record:', { existingRecord, existingError });

      if (existingRecord) {
        setResult({ 
          type: 'error', 
          message: `Anda sudah absen ${session.session_type === 'masuk' ? 'masuk' : 'pulang'} untuk sesi ini.` 
        });
        return;
      }

      // Step 4: Hitung status
      console.log('🔍 [DEBUG] Step 4: Hitung status...');
      const status = calculateStatus(session.session_type);
      console.log('🔍 [DEBUG] Status calculated:', status);
      const scanTime = new Date();

      // Step 5: Insert ke database
      console.log('🔍 [DEBUG] Step 5: Insert attendance record...');
      console.log('🔍 [DEBUG] Data yang akan diinsert:', {
        session_id: sessionId,
        student_id: student?.id,
        status: status,
        recorded_at: scanTime.toISOString()
      });

      const { data: insertData, error } = await supabase
        .from('attendance_records')
        .insert([{
          session_id: sessionId,
          student_id: student?.id,
          status: status,
          recorded_at: scanTime.toISOString()
        }])
        .select()
        .single();
      
      console.log('🔍 [DEBUG] Insert result:', { insertData, error });
      
      if (error) {
        console.error('❌ [DEBUG] Insert error:', error);
        throw new Error(`Gagal menyimpan absensi: ${error.message}`);
      }

      // Step 6: Sukses!
      console.log('✅ [DEBUG] Absensi berhasil!');
      playBeep();
      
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
      console.error('❌ [DEBUG] ERROR di onScanSuccess:', err);
      console.error('❌ [DEBUG] Error message:', err.message);
      console.error('❌ [DEBUG] Error details:', err);
      
      setResult({ 
        type: 'error', 
        message: err.message || 'Gagal memproses absensi' 
      });
    } finally {
      setProcessing(false);
    }
  }, [processing, student, schoolSettings]);

  function onScanFailure(error: any) {
    // Ignore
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
        {/* ✅ DEBUG INFO - Hapus nanti setelah fix */}
        <div className="mt-2 p-2 bg-yellow-50 border border-yellow-200 rounded text-xs">
          <p><strong>Debug Info:</strong></p>
          <p>Profile ID: {profile?.id || '❌ Tidak ada'}</p>
          <p>Student ID: {student?.id || '❌ Belum load'}</p>
          <p>Student Name: {student?.full_name || '❌ Belum load'}</p>
        </div>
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
              <h2 className="text-lg font-semibold truncate">{student?.full_name || 'Data siswa belum termuat'}</h2>
              <p className="text-sm text-muted-foreground">NIS: {student?.nis || '-'}</p>
              <p className="text-sm text-muted-foreground">Kelas: {className}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-4">
        <Card className={cn(
          'border-2 transition-all',
          masukRecord ? 'border-emerald-500 bg-emerald-50' : 'border-dashed border-muted'
        )}>
          <CardContent className="p-4 text-center">
            <Clock className={cn('w-8 h-8 mx-auto mb-2', masukRecord ? 'text-emerald-600' : 'text-muted-foreground')} />
            <p className="text-sm font-medium">Absen Masuk</p>
            {masukRecord ? (
              <>
                <p className="text-lg font-bold text-emerald-600 mt-1">
                  {new Date(masukRecord.recorded_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                </p>
                <div className="mt-1">{getStatusBadge(masukRecord.status)}</div>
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
            <Calendar className={cn('w-8 h-8 mx-auto mb-2', pulangRecord ? 'text-blue-600' : 'text-muted-foreground')} />
            <p className="text-sm font-medium">Absen Pulang</p>
            {pulangRecord ? (
              <>
                <p className="text-lg font-bold text-blue-600 mt-1">
                  {new Date(pulangRecord.recorded_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                </p>
                <div className="mt-1">{getStatusBadge(pulangRecord.status)}</div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground mt-1">Belum absen</p>
            )}
          </CardContent>
        </Card>
      </div>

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
              <strong>Cara Scan:</strong> Tekan tombol di bawah, lalu arahkan kamera ke QR Code.
            </div>
            <Button 
              size="lg" 
              className="w-full h-14 text-base"
              onClick={startScanner}
              disabled={!student}
            >
              <Camera className="w-5 h-5 mr-2" />
              {!student ? 'Data Siswa Belum Termuat' : 'Buka Kamera & Scan QR'}
            </Button>
            {!student && (
              <p className="text-xs text-red-600 text-center">
                ⚠️ Pastikan Anda login dengan akun siswa yang terdaftar di sistem
              </p>
            )}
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
            <div className="relative">
              <div 
                id={scannerContainerId} 
                className="w-full max-w-[500px] mx-auto rounded-xl overflow-hidden border-2 border-emerald-300"
                style={{ minHeight: '300px' }}
              />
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
              📱 Arahkan kamera ke QR Code
            </p>
          </CardContent>
        </Card>
      )}

      {result?.type === 'success' && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden">
            <div className="bg-gradient-to-r from-emerald-500 to-green-600 p-6 text-center">
              <div className="w-20 h-20 rounded-full bg-white/20 flex items-center justify-center mx-auto mb-3">
                <CheckCircle2 className="w-12 h-12 text-white" />
              </div>
              <h2 className="text-xl font-bold text-white">ABSENSI BERHASIL!</h2>
            </div>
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
              <p className="text-center text-sm text-emerald-700 font-medium pt-2">🎉 Selamat belajar!</p>
              <div className="flex gap-2 pt-2">
                <Button variant="outline" onClick={() => setResult(null)} className="flex-1">Tutup</Button>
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

      {result?.type === 'error' && (
        <div className="fixed bottom-4 left-4 right-4 z-50 flex items-start gap-3 p-4 rounded-xl shadow-lg bg-red-600 text-white">
          <AlertCircle className="w-6 h-6 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-semibold text-sm">Gagal Absen</p>
            <p className="text-xs mt-1 opacity-90">{result.message}</p>
          </div>
          <button onClick={() => setResult(null)} className="flex-shrink-0 p-1 hover:bg-white/20 rounded">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}