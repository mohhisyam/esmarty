import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { LoadingScreen } from '@/components/shared/LoadingScreen';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: string[];
}

export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { user, profile, loading } = useAuth();
  const location = useLocation();

  // Tampilkan loading HANYA saat pertama kali load
  if (loading) {
    return <LoadingScreen />;
  }

  // Belum login → redirect ke login
  if (!user || !profile) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Sudah login tapi role tidak sesuai
  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-4">
        <div className="text-center max-w-md">
          <div className="w-20 h-20 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">🚫</span>
          </div>
          <h1 className="text-2xl font-bold mb-2">Akses Ditolak</h1>
          <p className="text-muted-foreground mb-6">
            Akun Anda tidak memiliki izin untuk mengakses halaman ini.
          </p>
          <p className="text-sm text-muted-foreground">
            Role Anda: <strong>{profile.role}</strong>
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}