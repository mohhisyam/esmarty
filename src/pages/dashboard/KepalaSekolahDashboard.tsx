import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TrendingUp, Users, School } from 'lucide-react';

export function KepalaSekolahDashboard() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Executive Summary</h1>
        <p className="text-muted-foreground">Ringkasan kehadiran sekolah</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Persentase Kehadiran</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">—</p>
            <p className="text-xs text-muted-foreground mt-1">Bulan ini</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Siswa</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-600" />
              <p className="text-3xl font-bold">—</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Kelas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <School className="w-5 h-5 text-blue-600" />
              <p className="text-3xl font-bold">—</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5" />
            Tren Kehadiran
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Grafik perkembangan akan muncul setelah FASE 5.
        </CardContent>
      </Card>
    </div>
  );
}