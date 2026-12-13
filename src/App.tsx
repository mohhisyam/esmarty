import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { AppLayout } from '@/components/layout/AppLayout';
import { Login } from '@/pages/auth/Login';
import { AdminDashboard } from '@/pages/dashboard/AdminDashboard';
import { GuruPiketDashboard } from '@/pages/dashboard/GuruPiketDashboard';
import { SiswaDashboard } from '@/pages/dashboard/SiswaDashboard';
import { WakaKesiswaanDashboard } from '@/pages/dashboard/WakaKesiswaanDashboard';
import { KepalaSekolahDashboard } from '@/pages/dashboard/KepalaSekolahDashboard';
import { StudentsPage } from '@/pages/students/StudentsPage';
import { ClassesPage } from '@/pages/classes/ClassesPage';
import { SchoolYearsPage } from '@/pages/school-years/SchoolYearsPage';
import { GuruPiketAttendance } from '@/pages/attendance/GuruPiketAttendance';
import { StudentScan } from '@/pages/attendance/StudentScan';
import { AttendanceHistory } from '@/pages/attendance/AttendanceHistory';
import { MonitoringPage } from '@/pages/monitoring/MonitoringPage';
import { ReportsPage } from '@/pages/reports/ReportsPage';
import { SettingsPage } from '@/pages/settings/SettingsPage';
import { AchievementsPage } from '@/pages/achievements/AchievementsPage';
import { VerifyAchievementsPage } from '@/pages/achievements/VerifyAchievementsPage';

// ===== BK MODULE PAGES =====
import { BKDashboard } from '@/pages/bk/BKDashboard';
import { AKPDPage } from '@/pages/bk/AKPDPage';
import { ProgramsPage } from '@/pages/bk/ProgramsPage';
import { CounselingPage } from '@/pages/bk/CounselingPage';
import { ClassicalGuidancePage } from '@/pages/bk/ClassicalGuidancePage';
import { PsychologicalAnalysisPage } from '@/pages/bk/PsychologicalAnalysisPage';
import { BullyingDetectionPage } from '@/pages/bk/BullyingDetectionPage';

// ===== KURIKULUM =====
import { KurikulumDashboard } from '@/pages/kurikulum/KurikulumDashboard';

import { NotFound } from '@/pages/NotFound';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { useAuth } from '@/hooks/useAuth';
import { LoadingScreen } from '@/components/shared/LoadingScreen';
import { Card, CardContent } from '@/components/ui/card';
import { Wand2 } from 'lucide-react';

function SmartRedirect() {
  const { profile, loading } = useAuth();

  if (loading) {
    return <LoadingScreen />;
  }

  if (!profile) {
    return <Navigate to="/login" replace />;
  }

  switch (profile.role) {
    case 'super_admin':
    case 'admin':
      return <Navigate to="/dashboard/admin" replace />;
    case 'guru_piket':
      return <Navigate to="/attendance/session" replace />;
    case 'wali_kelas':
      return <Navigate to="/dashboard/wali-kelas" replace />;
    case 'waka_kesiswaan':
      return <Navigate to="/dashboard/waka-kesiswaan" replace />;
    case 'kepala_sekolah':
      return <Navigate to="/dashboard/kepala-sekolah" replace />;
    case 'bk':
      return <Navigate to="/bk" replace />;
    case 'guru':
      return <Navigate to="/dashboard/guru" replace />;
    case 'waka_kurikulum':
      return <Navigate to="/kurikulum" replace />;
    case 'siswa':
      return <Navigate to="/dashboard/siswa" replace />;
    default:
      return <Navigate to="/login" replace />;
  }
}

const BK_ROLES = ['bk', 'super_admin', 'admin', 'waka_kesiswaan'];

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Routes>
          {/* Public routes */}
          <Route path="/login" element={<Login />} />

          {/* Protected routes with layout */}
          <Route
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            {/* Smart redirect */}
            <Route path="/" element={<SmartRedirect />} />
            <Route path="/dashboard" element={<SmartRedirect />} />

            {/* Role-specific dashboards */}
            <Route
              path="/dashboard/admin"
              element={
                <ProtectedRoute allowedRoles={['super_admin', 'admin']}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/guru-piket"
              element={
                <ProtectedRoute allowedRoles={['guru_piket', 'super_admin', 'admin']}>
                  <GuruPiketDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/siswa"
              element={
                <ProtectedRoute allowedRoles={['siswa']}>
                  <SiswaDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/waka-kesiswaan"
              element={
                <ProtectedRoute allowedRoles={['waka_kesiswaan', 'super_admin', 'admin']}>
                  <WakaKesiswaanDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/kepala-sekolah"
              element={
                <ProtectedRoute allowedRoles={['kepala_sekolah', 'super_admin', 'admin']}>
                  <KepalaSekolahDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/wali-kelas"
              element={
                <ProtectedRoute allowedRoles={['wali_kelas', 'super_admin', 'admin']}>
                  <div className="p-6 bg-white rounded-xl">Dashboard Wali Kelas (FASE selanjutnya)</div>
                </ProtectedRoute>
              }
            />

            {/* ===== Dashboard Guru (Sederhana) ===== */}
            <Route
              path="/dashboard/guru"
              element={
                <ProtectedRoute allowedRoles={['guru', 'super_admin', 'admin']}>
                  <div className="p-8 text-center">
                    <h1 className="text-3xl font-bold mb-4">Selamat Datang, Guru! 👋</h1>
                    <p className="text-muted-foreground mb-8">
                      Silakan pilih menu di samping untuk memulai.
                    </p>

                    <div className="max-w-md mx-auto bg-gradient-to-br from-indigo-50 to-purple-50 p-6 rounded-2xl border border-indigo-200">
                      <Wand2 className="w-12 h-12 mx-auto mb-3 text-indigo-600" />
                      <p className="font-semibold text-indigo-900 mb-2">Butuh membuat Perangkat Ajar?</p>
                      <p className="text-sm text-indigo-700 mb-4">
                        Klik tombol <strong>SMARTLY EDUCATION</strong> di bagian bawah menu samping (sidebar) untuk membuka aplikasi AI.
                      </p>
                      <button
                        onClick={() => window.open('https://esmartly.blogspot.com/', '_blank')}
                        className="px-6 py-2.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-medium inline-flex items-center gap-2"
                      >
                        <Wand2 className="w-4 h-4" />
                        Buka SMARTLY EDUCATION
                      </button>
                    </div>
                  </div>
                </ProtectedRoute>
              }
            />

            {/* ===== FASE 2: Data Master ===== */}
            <Route
              path="/students"
              element={
                <ProtectedRoute allowedRoles={['super_admin', 'admin', 'waka_kesiswaan']}>
                  <StudentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/classes"
              element={
                <ProtectedRoute allowedRoles={['super_admin', 'admin', 'waka_kesiswaan']}>
                  <ClassesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/school-years"
              element={
                <ProtectedRoute allowedRoles={['super_admin', 'admin']}>
                  <SchoolYearsPage />
                </ProtectedRoute>
              }
            />

            {/* ===== FASE 3: Smart Attendance ===== */}
            <Route
              path="/attendance/session"
              element={
                <ProtectedRoute allowedRoles={['super_admin', 'admin', 'guru_piket']}>
                  <GuruPiketAttendance />
                </ProtectedRoute>
              }
            />
            <Route
              path="/attendance/scan"
              element={
                <ProtectedRoute allowedRoles={['siswa']}>
                  <StudentScan />
                </ProtectedRoute>
              }
            />
            <Route
              path="/attendance/history"
              element={
                <ProtectedRoute allowedRoles={['super_admin', 'admin', 'guru_piket', 'waka_kesiswaan', 'siswa']}>
                  <AttendanceHistory />
                </ProtectedRoute>
              }
            />

            {/* ===== FASE 4: Monitoring ===== */}
            <Route
              path="/monitoring"
              element={
                <ProtectedRoute allowedRoles={['super_admin', 'admin', 'waka_kesiswaan', 'kepala_sekolah']}>
                  <MonitoringPage />
                </ProtectedRoute>
              }
            />

            {/* ===== FASE 4: Laporan ===== */}
            <Route
              path="/reports"
              element={
                <ProtectedRoute allowedRoles={['super_admin', 'admin', 'waka_kesiswaan', 'kepala_sekolah']}>
                  <ReportsPage />
                </ProtectedRoute>
              }
            />

            {/* ============================================================ */}
            {/* ===== FASE 5: MODUL BK (6 Halaman) ===== */}
            {/* ============================================================ */}
            <Route
              path="/bk"
              element={
                <ProtectedRoute allowedRoles={BK_ROLES}>
                  <BKDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/bk/akpd"
              element={
                <ProtectedRoute allowedRoles={BK_ROLES}>
                  <AKPDPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/bk/programs"
              element={
                <ProtectedRoute allowedRoles={BK_ROLES}>
                  <ProgramsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/bk/counseling"
              element={
                <ProtectedRoute allowedRoles={BK_ROLES}>
                  <CounselingPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/bk/classical"
              element={
                <ProtectedRoute allowedRoles={BK_ROLES}>
                  <ClassicalGuidancePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/bk/psychological"
              element={
                <ProtectedRoute allowedRoles={BK_ROLES}>
                  <PsychologicalAnalysisPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/bk/vulnerability"
              element={
                <ProtectedRoute allowedRoles={BK_ROLES}>
                  <BullyingDetectionPage />
                </ProtectedRoute>
              }
            />

            {/* ===== FASE 6: WAKA KURIKULUM ===== */}
            <Route
              path="/kurikulum"
              element={
                <ProtectedRoute allowedRoles={['waka_kurikulum', 'super_admin', 'admin']}>
                  <KurikulumDashboard />
                </ProtectedRoute>
              }
            />

            {/* ===== FASE 7: PENGATURAN ===== */}
            <Route
              path="/settings"
              element={
                <ProtectedRoute allowedRoles={['super_admin', 'admin']}>
                  <SettingsPage />
                </ProtectedRoute>
              }
            />

            {/* ===== FASE 8: PRESTASI SISWA ===== */}
            <Route
              path="/achievements"
              element={
                <ProtectedRoute allowedRoles={['siswa']}>
                  <AchievementsPage />
                </ProtectedRoute>
              }
            />

            {/* ===== FASE 9: VERIFIKASI PRESTASI (Admin/Waka) ===== */}
            <Route
              path="/achievements/verify"
              element={
                <ProtectedRoute allowedRoles={['super_admin', 'admin', 'waka_kesiswaan']}>
                  <VerifyAchievementsPage />
                </ProtectedRoute>
              }
            />
          </Route>

          {/* Catch-all */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  );
}