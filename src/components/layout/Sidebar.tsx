import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Calendar,
  QrCode,
  FileText,
  Settings,
  LogOut,
  School,
  Menu,
  X,
  MessageSquare,
  Brain,
  Wand2,
  ExternalLink,
  BookOpen,
  GraduationCap,
  Trophy,
  Hash
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { APP_CONFIG, ROLE_LABELS } from '@/lib/constants';
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/supabase/client';

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function Sidebar() {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [studentNis, setStudentNis] = useState<string>('');
  const [studentClass, setStudentClass] = useState<string>('');

  useEffect(() => {
    async function loadStudentNis() {
      if (!profile || profile.role !== 'siswa') return;
      try {
        const { data } = await supabase
          .from('students')
          .select('nis, classes(name)')
          .eq('user_id', profile.id)
          .single();

        if (data) {
          setStudentNis(data.nis || '');
          setStudentClass((data as any).classes?.name || '');
        }
      } catch (err) {
        console.error('Error loading NIS:', err);
      }
    }
    loadStudentNis();
  }, [profile]);

  if (!profile) return null;

  const navItems = getNavItemsForRole(profile.role);

  async function handleLogout() {
    await signOut();
    navigate('/login');
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="fixed top-4 left-4 z-40 lg:hidden bg-white rounded-lg shadow-md p-2"
        aria-label="Buka menu"
      >
        <Menu className="w-5 h-5" />
      </button>

      {open && (
        <div
          className="fixed inset-0 bg-black/40 z-40 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      <aside
        className={cn(
          'fixed lg:static inset-y-0 left-0 z-50 w-72 bg-white border-r border-border',
          'flex flex-col transform transition-transform duration-300',
          open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        <div className="p-6 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-600 flex items-center justify-center">
              <School className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-lg text-foreground">{APP_CONFIG.name}</h1>
              <p className="text-xs text-muted-foreground">Smart Attendance</p>
            </div>
          </div>
          <button
            onClick={() => setOpen(false)}
            className="lg:hidden p-1 hover:bg-muted rounded"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-semibold">
              {profile.full_name
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')
                .toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm truncate">{profile.full_name}</p>
              <p className="text-xs text-muted-foreground truncate">
                {ROLE_LABELS[profile.role]}
              </p>
              {profile.role === 'siswa' && studentNis && (
                <div className="mt-1.5 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <Hash className="w-3 h-3 text-emerald-600" />
                    <span className="text-xs font-semibold text-emerald-700">
                      NIS: {studentNis}
                    </span>
                  </div>
                  {studentClass && (
                    <div className="flex items-center gap-1.5">
                      <GraduationCap className="w-3 h-3 text-blue-600" />
                      <span className="text-xs text-blue-700">
                        {studentClass}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium',
                  'hover:bg-emerald-50 hover:text-emerald-700',
                  isActive
                    ? 'bg-emerald-50 text-emerald-700 border-l-4 border-emerald-600'
                    : 'text-foreground/70'
                )
              }
            >
              <item.icon className="w-5 h-5" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 space-y-2 border-t border-border">
          {profile.role !== 'siswa' && (
            <button
              onClick={() => window.open('https://esmartly.blogspot.com/', '_blank')}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg bg-gradient-to-r from-indigo-50 to-purple-50 hover:from-indigo-100 hover:to-purple-100 border border-indigo-200 text-indigo-700 transition-all group"
            >
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center flex-shrink-0">
                <Wand2 className="w-4 h-4 text-white" />
              </div>
              <div className="flex-1 text-left min-w-0">
                <span className="text-sm font-semibold block">SMARTLY EDUCATION</span>
                <span className="text-[10px] text-indigo-500 block">Perangkat Ajar Kurikulum Merdeka</span>
              </div>
              <ExternalLink className="w-4 h-4 flex-shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </button>
          )}

          <Button
            variant="ghost"
            className="w-full justify-start gap-3 text-destructive hover:text-destructive hover:bg-destructive/10"
            onClick={handleLogout}
          >
            <LogOut className="w-5 h-5" />
            <span>Keluar</span>
          </Button>
        </div>
      </aside>
    </>
  );
}

function getNavItemsForRole(role: string): NavItem[] {
  const common: NavItem[] = [
    { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard }
  ];

  switch (role) {
    case 'super_admin':
    case 'admin':
      return [
        ...common,
        { label: 'Data Siswa', to: '/students', icon: Users },
        { label: 'Kelas', to: '/classes', icon: School },
        { label: 'Tahun Ajaran', to: '/school-years', icon: Calendar },
        { label: 'Sesi Absensi', to: '/attendance/session', icon: QrCode },
        { label: 'Riwayat', to: '/attendance/history', icon: FileText },
        { label: 'Monitoring', to: '/monitoring', icon: LayoutDashboard },
        { label: 'Laporan', to: '/reports', icon: FileText },
        { label: 'BK', to: '/bk', icon: MessageSquare },
        { label: 'Kurikulum', to: '/kurikulum', icon: GraduationCap },
        { label: 'Verifikasi Prestasi', to: '/achievements/verify', icon: Trophy },
        { label: 'Pengaturan', to: '/settings', icon: Settings }
      ];
    case 'guru_piket':
      return [
        ...common,
        { label: 'Sesi Absensi', to: '/attendance/session', icon: QrCode },
        { label: 'Riwayat', to: '/attendance/history', icon: FileText }
      ];
    case 'wali_kelas':
      return [
        ...common,
        { label: 'Siswa Kelas', to: '/my-class', icon: Users },
        { label: 'Riwayat', to: '/attendance/history', icon: FileText }
      ];
    case 'waka_kesiswaan':
      return [
        ...common,
        { label: 'Data Siswa', to: '/students', icon: Users },
        { label: 'Riwayat', to: '/attendance/history', icon: FileText },
        { label: 'Monitoring', to: '/monitoring', icon: LayoutDashboard },
        { label: 'Laporan', to: '/reports', icon: FileText },
        { label: 'BK', to: '/bk', icon: MessageSquare },
        { label: 'Verifikasi Prestasi', to: '/achievements/verify', icon: Trophy }
      ];
    case 'kepala_sekolah':
      return [
        ...common,
        { label: 'Riwayat', to: '/attendance/history', icon: FileText },
        { label: 'Monitoring', to: '/monitoring', icon: LayoutDashboard },
        { label: 'Laporan', to: '/reports', icon: FileText },
        { label: 'BK', to: '/bk', icon: MessageSquare },
        { label: 'Kurikulum', to: '/kurikulum', icon: GraduationCap }
      ];
    case 'bk':
      return [
        ...common,
        { label: 'Dashboard BK', to: '/bk', icon: MessageSquare },
        { label: 'Data Siswa', to: '/students', icon: Users },
        { label: 'Riwayat', to: '/attendance/history', icon: FileText }
      ];
    case 'waka_kurikulum':
      return [
        ...common,
        { label: 'Jadwal Kurikulum', to: '/kurikulum', icon: GraduationCap }
      ];
    case 'guru':
      return [
        ...common,
        { label: 'Data Siswa', to: '/students', icon: Users },
        { label: 'Riwayat', to: '/attendance/history', icon: FileText }
      ];
    case 'siswa':
      return [
        ...common,
        { label: 'Scan Absensi', to: '/attendance/scan', icon: QrCode },
        { label: 'Riwayat', to: '/attendance/history', icon: FileText },
        { label: 'Prestasi Saya', to: '/achievements', icon: Trophy }
      ];
    default:
      return common;
  }
}