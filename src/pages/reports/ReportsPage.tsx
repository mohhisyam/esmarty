import { useState, useEffect } from 'react';
import {
  FileText,
  Download,
  Calendar,
  AlertTriangle,
  Trophy,
  Users,
  Clock,
  CheckCircle2,
  XCircle,
  Loader2,
  Filter,
  TrendingDown,
  Award,
  Printer,
  Star,
  Medal
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

const CATEGORY_LABELS: Record<string, string> = {
  akademik: 'Akademik',
  non_akademik: 'Non-Akademik',
  olahraga: 'Olahraga',
  seni: 'Seni',
  teknologi: 'Teknologi',
  lainnya: 'Lainnya'
};

const LEVEL_LABELS: Record<string, string> = {
  sekolah: 'Sekolah',
  kecamatan: 'Kecamatan',
  kabupaten: 'Kabupaten',
  provinsi: 'Provinsi',
  nasional: 'Nasional',
  internasional: 'Internasional'
};

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

type TabType = 'attendance' | 'problem-students' | 'disciplined' | 'achievements';

export function ReportsPage() {
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('attendance');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  // Filter
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());

  // Data
  const [students, setStudents] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [achievements, setAchievements] = useState<any[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<any[]>([]);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    loadData();
  }, [activeTab, selectedMonth, selectedYear]);

  function showToast(type: 'success' | 'error', message: string) {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3000);
  }

  async function loadData() {
    setLoading(true);
    try {
      const [studentsRes, classesRes] = await Promise.all([
        supabase.from('students').select('*').eq('status', 'aktif'),
        supabase.from('classes').select('*').order('code')
      ]);

      if (studentsRes.error) throw studentsRes.error;
      if (classesRes.error) throw classesRes.error;

      setStudents(studentsRes.data || []);
      setClasses(classesRes.data || []);

      if (activeTab === 'achievements') {
        const { data, error } = await supabase
          .from('student_achievements')
          .select('*, students(full_name, nis, class_id)')
          .gte('achievement_date', `${selectedYear}-01-01`)
          .lte('achievement_date', `${selectedYear}-12-31`)
          .order('achievement_date', { ascending: false });

        if (error) throw error;
        setAchievements(data || []);
      }

      if (activeTab === 'attendance' || activeTab === 'problem-students' || activeTab === 'disciplined') {
        const monthStart = `${selectedMonth}-01`;
        const monthEnd = `${selectedMonth}-31`;

        const { data: sessions, error: sessionError } = await supabase
          .from('attendance_sessions')
          .select('id, session_date, session_type')
          .gte('session_date', monthStart)
          .lte('session_date', monthEnd);

        if (sessionError) throw sessionError;

        const sessionIds = (sessions || []).map((s: any) => s.id);

        if (sessionIds.length > 0) {
          const { data: records, error: recordError } = await supabase
            .from('attendance_records')
            .select('*, students(full_name, nis, class_id)')
            .in('session_id', sessionIds);

          if (recordError) throw recordError;
          setAttendanceRecords(records || []);
        } else {
          setAttendanceRecords([]);
        }
      }
    } catch (err: any) {
      showToast('error', `Gagal memuat data: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  // ============ HELPER FUNCTIONS ============

  function getMonthLabel() {
    const [year, month] = selectedMonth.split('-');
    return `${MONTH_NAMES[parseInt(month) - 1]} ${year}`;
  }

  function getAttendanceStats() {
    const total = attendanceRecords.length;
    const onTime = attendanceRecords.filter(r => r.status === 'hadir_tepat_waktu').length;
    const late = attendanceRecords.filter(r => r.status === 'terlambat').length;
    const permission = attendanceRecords.filter(r => r.status === 'izin').length;
    const sick = attendanceRecords.filter(r => r.status === 'sakit').length;
    const alpha = attendanceRecords.filter(r => r.status === 'alfa').length;
    const present = onTime + late;
    const rate = total > 0 ? (present / total) * 100 : 0;

    return { total, onTime, late, permission, sick, alpha, present, rate };
  }

  function getDisciplinedStudents(): any[] {
    const disciplined = students.map(student => {
      const studentRecords = attendanceRecords.filter(r => r.student_id === student.id);
      const onTime = studentRecords.filter(r => r.status === 'hadir_tepat_waktu').length;
      const late = studentRecords.filter(r => r.status === 'terlambat').length;
      const alpha = studentRecords.filter(r => r.status === 'alfa').length;
      const totalSessions = studentRecords.length;
      const attendanceRate = totalSessions > 0 ? ((totalSessions - alpha) / totalSessions) * 100 : 100;
      const className = classes.find(c => c.id === student.class_id)?.name || '-';

      const disciplineScore = (onTime * 10) - (late * 5) - (alpha * 20);

      return {
        ...student,
        className,
        onTime,
        late,
        alpha,
        totalSessions,
        attendanceRate,
        disciplineScore
      } as any;
    })
    .filter((s: any) => s.totalSessions > 0)
    .sort((a: any, b: any) => b.disciplineScore - a.disciplineScore)
    .slice(0, 5);

    return disciplined;
  }

  function getProblemStudents(): any[] {
    return students.map(student => {
      const studentRecords = attendanceRecords.filter(r => r.student_id === student.id);
      const late = studentRecords.filter(r => r.status === 'terlambat').length;
      const alpha = studentRecords.filter(r => r.status === 'alfa').length;
      const totalSessions = studentRecords.length;
      const attendanceRate = totalSessions > 0 
        ? ((totalSessions - alpha) / totalSessions) * 100 
        : 100;
      const className = classes.find(c => c.id === student.class_id)?.name || '-';

      return {
        ...student,
        className,
        late,
        alpha,
        attendanceRate,
        problemScore: (late * 5) + (alpha * 20)
      } as any;
    }).filter((s: any) => s.late > 0 || s.alpha > 0)
      .sort((a: any, b: any) => b.problemScore - a.problemScore);
  }

  function getAchievementStats() {
    const byCategory = achievements.reduce((acc: any, a: any) => {
      acc[a.category] = (acc[a.category] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const byLevel = achievements.reduce((acc: any, a: any) => {
      acc[a.level] = (acc[a.level] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const topStudents = achievements.reduce((acc: any, a: any) => {
      const studentId = a.student_id;
      acc[studentId] = (acc[studentId] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    return { byCategory, byLevel, topStudents };
  }

  // ============ EXPORT FUNCTIONS ============

  async function exportAttendanceExcel() {
    setExporting(true);
    try {
      const studentStats = students.map(student => {
        const studentRecords = attendanceRecords.filter(r => r.student_id === student.id);
        const onTime = studentRecords.filter(r => r.status === 'hadir_tepat_waktu').length;
        const late = studentRecords.filter(r => r.status === 'terlambat').length;
        const permission = studentRecords.filter(r => r.status === 'izin').length;
        const sick = studentRecords.filter(r => r.status === 'sakit').length;
        const alpha = studentRecords.filter(r => r.status === 'alfa').length;
        const present = onTime + late;
        const totalSessions = studentRecords.length;
        const attendanceRate = totalSessions > 0 ? (present / totalSessions) * 100 : 0;
        const className = classes.find(c => c.id === student.class_id)?.name || '-';

        return {
          NIS: student.nis,
          Nama: student.full_name,
          Kelas: className,
          'Tepat Waktu': onTime,
          Terlambat: late,
          Izin: permission,
          Sakit: sick,
          Alfa: alpha,
          'Total Hadir': present,
          'Persentase Kehadiran': `${attendanceRate.toFixed(1)}%`
        };
      });

      const ws = XLSX.utils.json_to_sheet(studentStats);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Rekap Absensi');
      XLSX.writeFile(wb, `rekap-absensi-${selectedMonth}.xlsx`);
      showToast('success', 'File Excel berhasil diunduh');
    } catch (err: any) {
      showToast('error', `Gagal export: ${err.message}`);
    } finally {
      setExporting(false);
    }
  }

  async function exportProblemStudentsPDF() {
    setExporting(true);
    try {
      const doc = new jsPDF();
      const problemStudents = getProblemStudents();

      doc.setFontSize(16);
      doc.text('LAPORAN SISWA BERMASALAH', 105, 15, { align: 'center' });
      doc.setFontSize(10);
      doc.text(`SMA Dr. Musta'in Romly - Periode: ${getMonthLabel()}`, 105, 22, { align: 'center' });
      doc.text(`Dicetak: ${new Date().toLocaleDateString('id-ID')}`, 105, 28, { align: 'center' });

      const tableData = problemStudents.map((s: any, idx: number) => [
        idx + 1,
        s.nis,
        s.full_name,
        s.className,
        s.late,
        s.alpha,
        `${s.attendanceRate.toFixed(1)}%`
      ]);

      autoTable(doc, {
        startY: 35,
        head: [['No', 'NIS', 'Nama', 'Kelas', 'Terlambat', 'Alfa', 'Kehadiran']],
        body: tableData,
        styles: { fontSize: 9 },
        headStyles: { fillColor: [220, 38, 38] }
      });

      const finalY = (doc as any).lastAutoTable.finalY + 10;
      doc.setFontSize(9);
      doc.text('Catatan: Siswa dengan skor masalah tinggi direkomendasikan untuk dipanggil orang tuanya.', 14, finalY);
      doc.text(`Skor masalah = (Terlambat × 5) + (Alfa × 20)`, 14, finalY + 5);

      doc.save(`siswa-bermasalah-${selectedMonth}.pdf`);
      showToast('success', 'PDF berhasil diunduh');
    } catch (err: any) {
      showToast('error', `Gagal export: ${err.message}`);
    } finally {
      setExporting(false);
    }
  }

  async function exportDisciplinedPDF() {
    setExporting(true);
    try {
      const doc = new jsPDF();
      const disciplined = getDisciplinedStudents();

      doc.setFillColor(212, 175, 55);
      doc.rect(0, 0, 210, 25, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(16);
      doc.text('TOP 5 SISWA TERDISIPLIN', 105, 12, { align: 'center' });
      doc.setFontSize(10);
      doc.text(`SMA Dr. Musta'in Romly - Periode: ${getMonthLabel()}`, 105, 20, { align: 'center' });

      doc.setTextColor(0, 0, 0);
      doc.setFontSize(9);
      doc.text(`Dicetak: ${new Date().toLocaleDateString('id-ID')}`, 105, 32, { align: 'center' });

      const tableData = disciplined.map((s: any, idx: number) => {
        const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}`;
        return [
          medal,
          s.nis,
          s.full_name,
          s.className,
          s.onTime,
          s.late,
          s.alpha,
          `${s.attendanceRate.toFixed(1)}%`,
          s.disciplineScore
        ];
      });

      autoTable(doc, {
        startY: 38,
        head: [['Peringkat', 'NIS', 'Nama', 'Kelas', 'Tepat Waktu', 'Terlambat', 'Alfa', 'Kehadiran', 'Skor']],
        body: tableData,
        styles: { fontSize: 9 },
        headStyles: { fillColor: [16, 185, 129] },
        columnStyles: {
          0: { halign: 'center' },
          4: { halign: 'center' },
          5: { halign: 'center' },
          6: { halign: 'center' },
          7: { halign: 'center' },
          8: { halign: 'center', fontStyle: 'bold' }
        }
      });

      const finalY = (doc as any).lastAutoTable.finalY + 10;
      doc.setFontSize(9);
      doc.text('Keterangan:', 14, finalY);
      doc.text('• Skor Kedisiplinan = (Tepat Waktu × 10) - (Terlambat × 5) - (Alfa × 20)', 14, finalY + 5);
      doc.text('• Siswa dengan skor tertinggi adalah yang paling disiplin', 14, finalY + 10);
      doc.text('• Penghargaan diberikan sebagai apresiasi atas kedisiplinan', 14, finalY + 15);

      doc.save(`siswa-terdisiplin-${selectedMonth}.pdf`);
      showToast('success', 'PDF berhasil diunduh');
    } catch (err: any) {
      showToast('error', `Gagal export: ${err.message}`);
    } finally {
      setExporting(false);
    }
  }

  async function exportAchievementsPDF() {
    setExporting(true);
    try {
      const doc = new jsPDF();

      doc.setFontSize(16);
      doc.text('REKAP PRESTASI SISWA', 105, 15, { align: 'center' });
      doc.setFontSize(10);
      doc.text(`SMA Dr. Musta'in Romly - Tahun ${selectedYear}`, 105, 22, { align: 'center' });
      doc.text(`Dicetak: ${new Date().toLocaleDateString('id-ID')}`, 105, 28, { align: 'center' });

      const tableData = achievements.map((a: any, idx: number) => [
        idx + 1,
        a.students?.full_name || '-',
        a.students?.nis || '-',
        a.title,
        CATEGORY_LABELS[a.category] || a.category,
        LEVEL_LABELS[a.level] || a.level,
        new Date(a.achievement_date).toLocaleDateString('id-ID')
      ]);

      autoTable(doc, {
        startY: 35,
        head: [['No', 'Nama', 'NIS', 'Prestasi', 'Kategori', 'Tingkat', 'Tanggal']],
        body: tableData,
        styles: { fontSize: 8 },
        headStyles: { fillColor: [16, 185, 129] }
      });

      const finalY = (doc as any).lastAutoTable.finalY + 10;
      doc.setFontSize(10);
      doc.text(`Total Prestasi: ${achievements.length}`, 14, finalY);

      const byCategory = achievements.reduce((acc: any, a: any) => {
        acc[a.category] = (acc[a.category] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      let yOffset = finalY + 7;
      doc.setFontSize(9);
      doc.text('Distribusi per Kategori:', 14, yOffset);
      yOffset += 5;
      Object.entries(byCategory).forEach(([cat, count]: [string, number]) => {
        doc.text(`- ${CATEGORY_LABELS[cat] || cat}: ${count}`, 14, yOffset);
        yOffset += 5;
      });

      doc.save(`rekap-prestasi-${selectedYear}.pdf`);
      showToast('success', 'PDF berhasil diunduh');
    } catch (err: any) {
      showToast('error', `Gagal export: ${err.message}`);
    } finally {
      setExporting(false);
    }
  }

  const attendanceStats = getAttendanceStats();
  const problemStudents = getProblemStudents();
  const disciplinedStudents = getDisciplinedStudents();
  const achievementStats = getAchievementStats();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Laporan</h1>
          <p className="text-muted-foreground">Rekap dan export data untuk dokumentasi</p>
        </div>
      </div>

      {toast && (
        <div className={cn(
          'fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg',
          toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'
        )}>
          {toast.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
          <span className="text-sm font-medium">{toast.message}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 border-b overflow-x-auto">
        <button
          onClick={() => setActiveTab('attendance')}
          className={cn(
            'px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap',
            activeTab === 'attendance'
              ? 'border-b-2 border-emerald-600 text-emerald-600'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <FileText className="w-4 h-4 inline mr-2" />
          Rekap Absensi
        </button>
        <button
          onClick={() => setActiveTab('problem-students')}
          className={cn(
            'px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap',
            activeTab === 'problem-students'
              ? 'border-b-2 border-emerald-600 text-emerald-600'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <AlertTriangle className="w-4 h-4 inline mr-2" />
          Siswa Bermasalah
        </button>
        <button
          onClick={() => setActiveTab('disciplined')}
          className={cn(
            'px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap',
            activeTab === 'disciplined'
              ? 'border-b-2 border-emerald-600 text-emerald-600'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Trophy className="w-4 h-4 inline mr-2" />
          Siswa Terdisiplin
        </button>
        <button
          onClick={() => setActiveTab('achievements')}
          className={cn(
            'px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap',
            activeTab === 'achievements'
              ? 'border-b-2 border-emerald-600 text-emerald-600'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Award className="w-4 h-4 inline mr-2" />
          Rekap Prestasi
        </button>
      </div>

      {/* Filter */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3 items-end">
            {activeTab === 'achievements' ? (
              <div className="flex-1">
                <label className="text-xs text-muted-foreground mb-1 block">Pilih Tahun</label>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                >
                  {[2024, 2025, 2026, 2027].map(y => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="flex-1">
                <label className="text-xs text-muted-foreground mb-1 block">Pilih Bulan</label>
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                />
              </div>
            )}
            <Button onClick={loadData} variant="outline">
              <Filter className="w-4 h-4 mr-2" />
              Terapkan Filter
            </Button>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
        </div>
      ) : (
        <>
          {/* ============ TAB 1: REKAP ABSENSI ============ */}
          {activeTab === 'attendance' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <StatCard label="Persentase Kehadiran" value={`${attendanceStats.rate.toFixed(1)}%`} icon={CheckCircle2} color="emerald" />
                <StatCard label="Total Absensi" value={attendanceStats.total} icon={Users} color="blue" />
                <StatCard label="Tepat Waktu" value={attendanceStats.onTime} icon={CheckCircle2} color="green" />
                <StatCard label="Terlambat" value={attendanceStats.late} icon={Clock} color="amber" />
              </div>

              <Card>
                <CardContent className="p-4 flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold">Export Rekap Absensi</h3>
                    <p className="text-sm text-muted-foreground">
                      Download data absensi bulan {getMonthLabel()} dalam format Excel
                    </p>
                  </div>
                  <Button onClick={exportAttendanceExcel} disabled={exporting || attendanceRecords.length === 0}>
                    {exporting ? (
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    ) : (
                      <Download className="w-4 h-4 mr-2" />
                    )}
                    Export Excel
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Preview Data Absensi per Siswa</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  {students.length === 0 ? (
                    <p className="text-center py-8 text-muted-foreground">Tidak ada data siswa</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-muted/50">
                          <tr>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">NIS</th>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">NAMA</th>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">KELAS</th>
                            <th className="text-center px-4 py-3 text-xs font-medium text-muted-foreground">TEPAT WAKTU</th>
                            <th className="text-center px-4 py-3 text-xs font-medium text-muted-foreground">TERLAMBAT</th>
                            <th className="text-center px-4 py-3 text-xs font-medium text-muted-foreground">IZIN</th>
                            <th className="text-center px-4 py-3 text-xs font-medium text-muted-foreground">SAKIT</th>
                            <th className="text-center px-4 py-3 text-xs font-medium text-muted-foreground">ALFA</th>
                            <th className="text-center px-4 py-3 text-xs font-medium text-muted-foreground">KEHADIRAN</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {students.map(student => {
                            const studentRecords = attendanceRecords.filter(r => r.student_id === student.id);
                            const onTime = studentRecords.filter(r => r.status === 'hadir_tepat_waktu').length;
                            const late = studentRecords.filter(r => r.status === 'terlambat').length;
                            const permission = studentRecords.filter(r => r.status === 'izin').length;
                            const sick = studentRecords.filter(r => r.status === 'sakit').length;
                            const alpha = studentRecords.filter(r => r.status === 'alfa').length;
                            const present = onTime + late;
                            const total = studentRecords.length;
                            const rate = total > 0 ? (present / total) * 100 : 0;
                            const className = classes.find(c => c.id === student.class_id)?.name || '-';

                            return (
                              <tr key={student.id} className="hover:bg-muted/30">
                                <td className="px-4 py-3 text-sm">{student.nis}</td>
                                <td className="px-4 py-3 text-sm font-medium">{student.full_name}</td>
                                <td className="px-4 py-3 text-sm">{className}</td>
                                <td className="px-4 py-3 text-sm text-center text-emerald-600 font-medium">{onTime}</td>
                                <td className="px-4 py-3 text-sm text-center text-amber-600 font-medium">{late}</td>
                                <td className="px-4 py-3 text-sm text-center text-blue-600 font-medium">{permission}</td>
                                <td className="px-4 py-3 text-sm text-center text-purple-600 font-medium">{sick}</td>
                                <td className="px-4 py-3 text-sm text-center text-red-600 font-medium">{alpha}</td>
                                <td className="px-4 py-3 text-sm text-center">
                                  <span className={cn(
                                    'inline-flex px-2 py-1 rounded-md text-xs font-medium',
                                    rate >= 90 ? 'bg-emerald-100 text-emerald-700' :
                                    rate >= 75 ? 'bg-amber-100 text-amber-700' :
                                    'bg-red-100 text-red-700'
                                  )}>
                                    {rate.toFixed(1)}%
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* ============ TAB 2: SISWA BERMASALAH ============ */}
          {activeTab === 'problem-students' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <StatCard label="Siswa Bermasalah" value={problemStudents.length} icon={AlertTriangle} color="red" />
                <StatCard label="Total Terlambat" value={problemStudents.reduce((sum: number, s: any) => sum + s.late, 0)} icon={Clock} color="amber" />
                <StatCard label="Total Alfa" value={problemStudents.reduce((sum: number, s: any) => sum + s.alpha, 0)} icon={XCircle} color="red" />
                <StatCard label="Rata-rata Kehadiran" value={`${(problemStudents.reduce((sum: number, s: any) => sum + s.attendanceRate, 0) / (problemStudents.length || 1)).toFixed(1)}%`} icon={TrendingDown} color="amber" />
              </div>

              <Card>
                <CardContent className="p-4 flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold">Export Laporan Siswa Bermasalah</h3>
                    <p className="text-sm text-muted-foreground">
                      Download PDF untuk surat panggilan orang tua
                    </p>
                  </div>
                  <Button onClick={exportProblemStudentsPDF} disabled={exporting || problemStudents.length === 0}>
                    {exporting ? (
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    ) : (
                      <Printer className="w-4 h-4 mr-2" />
                    )}
                    Export PDF
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Daftar Siswa Bermasalah (Diurutkan oleh Skor Masalah)</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  {problemStudents.length === 0 ? (
                    <div className="text-center py-12">
                      <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto mb-2" />
                      <p className="font-semibold">Tidak ada siswa bermasalah bulan ini 🎉</p>
                      <p className="text-sm text-muted-foreground">Semua siswa hadir dengan baik</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-muted/50">
                          <tr>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">NO</th>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">NIS</th>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">NAMA</th>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">KELAS</th>
                            <th className="text-center px-4 py-3 text-xs font-medium text-muted-foreground">TERLAMBAT</th>
                            <th className="text-center px-4 py-3 text-xs font-medium text-muted-foreground">ALFA</th>
                            <th className="text-center px-4 py-3 text-xs font-medium text-muted-foreground">KEHADIRAN</th>
                            <th className="text-center px-4 py-3 text-xs font-medium text-muted-foreground">SKOR MASALAH</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {problemStudents.map((s: any, idx: number) => (
                            <tr key={s.id} className="hover:bg-muted/30">
                              <td className="px-4 py-3 text-sm">{idx + 1}</td>
                              <td className="px-4 py-3 text-sm">{s.nis}</td>
                              <td className="px-4 py-3 text-sm font-medium">{s.full_name}</td>
                              <td className="px-4 py-3 text-sm">{s.className}</td>
                              <td className="px-4 py-3 text-sm text-center text-amber-600 font-medium">{s.late}</td>
                              <td className="px-4 py-3 text-sm text-center text-red-600 font-medium">{s.alpha}</td>
                              <td className="px-4 py-3 text-sm text-center">
                                <span className={cn(
                                  'inline-flex px-2 py-1 rounded-md text-xs font-medium',
                                  s.attendanceRate >= 90 ? 'bg-emerald-100 text-emerald-700' :
                                  s.attendanceRate >= 75 ? 'bg-amber-100 text-amber-700' :
                                  'bg-red-100 text-red-700'
                                )}>
                                  {s.attendanceRate.toFixed(1)}%
                                </span>
                              </td>
                              <td className="px-4 py-3 text-sm text-center">
                                <span className={cn(
                                  'inline-flex px-2 py-1 rounded-md text-xs font-bold',
                                  s.problemScore >= 50 ? 'bg-red-100 text-red-700' :
                                  s.problemScore >= 20 ? 'bg-amber-100 text-amber-700' :
                                  'bg-blue-100 text-blue-700'
                                )}>
                                  {s.problemScore}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>

              {problemStudents.length > 0 && (
                <Card className="bg-amber-50 border-amber-200">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                      <div className="text-sm">
                        <p className="font-medium text-amber-900">Keterangan Skor Masalah</p>
                        <p className="text-amber-700 mt-1">
                          Skor dihitung dengan rumus: <strong>(Terlambat × 5) + (Alfa × 20)</strong>
                        </p>
                        <p className="text-amber-700 mt-1">
                          • Skor {'<'} 20: Perlu perhatian ringan<br />
                          • Skor 20-49: Perlu perhatian serius<br />
                          • Skor ≥ 50: Direkomendasikan panggil orang tua
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* ============ TAB 3: SISWA TERDISIPLIN ============ */}
          {activeTab === 'disciplined' && (
            <div className="space-y-6">
              <Card className="bg-gradient-to-r from-amber-50 to-yellow-50 border-amber-200">
                <CardContent className="p-6">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-full bg-gradient-to-br from-amber-400 to-yellow-500 flex items-center justify-center flex-shrink-0">
                      <Trophy className="w-8 h-8 text-white" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-amber-900">TOP 5 Siswa Terdisiplin</h2>
                      <p className="text-sm text-amber-700">
                        Periode: <strong>{getMonthLabel()}</strong>
                      </p>
                      <p className="text-xs text-amber-600 mt-1">
                        Siswa dengan skor kedisiplinan tertinggi berdasarkan kehadiran
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4 flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold">Export Daftar Siswa Terdisiplin</h3>
                    <p className="text-sm text-muted-foreground">
                      Download PDF untuk sertifikat penghargaan
                    </p>
                  </div>
                  <Button onClick={exportDisciplinedPDF} disabled={exporting || disciplinedStudents.length === 0}>
                    {exporting ? (
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    ) : (
                      <Printer className="w-4 h-4 mr-2" />
                    )}
                    Export PDF
                  </Button>
                </CardContent>
              </Card>

              {disciplinedStudents.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center">
                    <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                      <Trophy className="w-8 h-8 text-muted-foreground" />
                    </div>
                    <h3 className="font-semibold mb-1">Belum ada data kedisiplinan</h3>
                    <p className="text-sm text-muted-foreground">
                      Belum ada data absensi untuk bulan {getMonthLabel()}
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {disciplinedStudents.map((student: any, idx: number) => (
                    <Card
                      key={student.id}
                      className={cn(
                        'relative overflow-hidden transition-all hover:shadow-lg',
                        idx === 0 && 'border-2 border-amber-400 bg-gradient-to-br from-amber-50 to-yellow-50',
                        idx === 1 && 'border-2 border-gray-300 bg-gradient-to-br from-gray-50 to-slate-50',
                        idx === 2 && 'border-2 border-orange-300 bg-gradient-to-br from-orange-50 to-amber-50'
                      )}
                    >
                      <div className={cn(
                        'absolute top-3 right-3 w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg',
                        idx === 0 && 'bg-gradient-to-br from-amber-400 to-yellow-500 text-white',
                        idx === 1 && 'bg-gradient-to-br from-gray-300 to-gray-400 text-white',
                        idx === 2 && 'bg-gradient-to-br from-orange-400 to-orange-500 text-white',
                        idx > 2 && 'bg-muted text-muted-foreground'
                      )}>
                        {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : idx + 1}
                      </div>

                      <CardContent className="p-5">
                        <div className="flex items-center gap-3 mb-3">
                          <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0">
                            <span className="text-emerald-700 font-bold text-lg">
                              {student.full_name.split(' ').map((n: string) => n[0]).slice(0, 2).join('')}
                            </span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-base truncate">{student.full_name}</p>
                            <p className="text-xs text-muted-foreground">{student.nis} • {student.className}</p>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">Kehadiran</span>
                            <span className="font-bold text-emerald-600">{student.attendanceRate.toFixed(1)}%</span>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">Tepat Waktu</span>
                            <span className="font-semibold text-emerald-600">{student.onTime}x</span>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">Terlambat</span>
                            <span className="font-semibold text-amber-600">{student.late}x</span>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">Alfa</span>
                            <span className="font-semibold text-red-600">{student.alpha}x</span>
                          </div>
                        </div>

                        <div className="mt-3 pt-3 border-t">
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-muted-foreground">Skor Kedisiplinan</span>
                            <span className={cn(
                              'text-lg font-bold',
                              idx === 0 && 'text-amber-600',
                              idx === 1 && 'text-gray-600',
                              idx === 2 && 'text-orange-600',
                              idx > 2 && 'text-emerald-600'
                            )}>
                              {student.disciplineScore}
                            </span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}

              {disciplinedStudents.length > 0 && (
                <Card className="bg-emerald-50 border-emerald-200">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <Star className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                      <div className="text-sm">
                        <p className="font-medium text-emerald-900">Keterangan Skor Kedisiplinan</p>
                        <p className="text-emerald-700 mt-1">
                          Skor dihitung dengan rumus: <strong>(Tepat Waktu × 10) - (Terlambat × 5) - (Alfa × 20)</strong>
                        </p>
                        <p className="text-emerald-700 mt-1">
                          • Siswa dengan skor tertinggi adalah yang paling disiplin<br />
                          • Penghargaan diberikan sebagai apresiasi atas kedisiplinan<br />
                          • Data diambil dari absensi bulan <strong>{getMonthLabel()}</strong>
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* ============ TAB 4: REKAP PRESTASI ============ */}
          {activeTab === 'achievements' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <StatCard label="Total Prestasi" value={achievements.length} icon={Trophy} color="amber" />
                <StatCard label="Siswa Berprestasi" value={Object.keys(achievementStats.topStudents).length} icon={Award} color="emerald" />
                <StatCard label="Kategori Terbanyak" value={(() => {
                  const sorted = Object.entries(achievementStats.byCategory).sort((a: any, b: any) => b[1] - a[1]);
                  return sorted.length > 0 ? (CATEGORY_LABELS[sorted[0][0]] || sorted[0][0]) : '-';
                })()} icon={Award} color="blue" />
                <StatCard label="Tingkat Tertinggi" value={(() => {
                  if (achievementStats.byLevel['nasional'] || achievementStats.byLevel['internasional']) return 'Nasional/Internasional';
                  if (achievementStats.byLevel['provinsi']) return 'Provinsi';
                  return 'Sekolah';
                })()} icon={Award} color="purple" />
              </div>

              <Card>
                <CardContent className="p-4 flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold">Export Rekap Prestasi</h3>
                    <p className="text-sm text-muted-foreground">
                      Download PDF rekap prestasi tahun {selectedYear}
                    </p>
                  </div>
                  <Button onClick={exportAchievementsPDF} disabled={exporting || achievements.length === 0}>
                    {exporting ? (
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    ) : (
                      <Printer className="w-4 h-4 mr-2" />
                    )}
                    Export PDF
                  </Button>
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Distribusi per Kategori</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {Object.keys(achievementStats.byCategory).length === 0 ? (
                      <p className="text-center py-8 text-muted-foreground">Belum ada data</p>
                    ) : (
                      <div className="space-y-3">
                        {Object.entries(achievementStats.byCategory).map(([cat, count]: [string, number]) => {
                          const percentage = (count / achievements.length) * 100;
                          return (
                            <div key={cat}>
                              <div className="flex items-center justify-between mb-1">
                                <span className="text-sm font-medium">{CATEGORY_LABELS[cat] || cat}</span>
                                <span className="text-sm text-muted-foreground">{count} ({percentage.toFixed(0)}%)</span>
                              </div>
                              <div className="w-full bg-muted rounded-full h-2">
                                <div
                                  className="bg-emerald-600 h-2 rounded-full"
                                  style={{ width: `${percentage}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Distribusi per Tingkat</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {Object.keys(achievementStats.byLevel).length === 0 ? (
                      <p className="text-center py-8 text-muted-foreground">Belum ada data</p>
                    ) : (
                      <div className="space-y-3">
                        {Object.entries(achievementStats.byLevel).map(([level, count]: [string, number]) => {
                          const percentage = (count / achievements.length) * 100;
                          return (
                            <div key={level}>
                              <div className="flex items-center justify-between mb-1">
                                <span className="text-sm font-medium">{LEVEL_LABELS[level] || level}</span>
                                <span className="text-sm text-muted-foreground">{count} ({percentage.toFixed(0)}%)</span>
                              </div>
                              <div className="w-full bg-muted rounded-full h-2">
                                <div
                                  className="bg-blue-600 h-2 rounded-full"
                                  style={{ width: `${percentage}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Daftar Prestasi Tahun {selectedYear}</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  {achievements.length === 0 ? (
                    <p className="text-center py-12 text-muted-foreground">Belum ada prestasi tercatat</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-muted/50">
                          <tr>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">TANGGAL</th>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">SISWA</th>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">PRESTASI</th>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">KATEGORI</th>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">TINGKAT</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {achievements.map(a => (
                            <tr key={a.id} className="hover:bg-muted/30">
                              <td className="px-4 py-3 text-sm">
                                {new Date(a.achievement_date).toLocaleDateString('id-ID')}
                              </td>
                              <td className="px-4 py-3 text-sm font-medium">
                                {a.students?.full_name || '-'}
                                <p className="text-xs text-muted-foreground">{a.students?.nis || '-'}</p>
                              </td>
                              <td className="px-4 py-3 text-sm">{a.title}</td>
                              <td className="px-4 py-3">
                                <span className="inline-flex px-2 py-1 rounded-md text-xs font-medium bg-emerald-100 text-emerald-700">
                                  {CATEGORY_LABELS[a.category] || a.category}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <span className="inline-flex px-2 py-1 rounded-md text-xs font-medium bg-blue-100 text-blue-700">
                                  {LEVEL_LABELS[a.level] || a.level}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ============ STAT CARD ============
function StatCard({ label, value, icon: Icon, color }: {
  label: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  color: 'emerald' | 'blue' | 'amber' | 'red' | 'green' | 'purple';
}) {
  const colorClasses = {
    emerald: 'bg-emerald-100 text-emerald-600',
    blue: 'bg-blue-100 text-blue-600',
    amber: 'bg-amber-100 text-amber-600',
    red: 'bg-red-100 text-red-600',
    green: 'bg-green-100 text-green-600',
    purple: 'bg-purple-100 text-purple-600'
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