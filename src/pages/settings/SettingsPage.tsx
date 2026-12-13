import { useState, useEffect } from 'react';
import { Settings, Clock, Save, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

// ✅ DAFTAR HARI LENGKAP (7 hari, termasuk Minggu/Ahad)
const HARI_LIST = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function SettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: string; msg: string } | null>(null);
  const [form, setForm] = useState({
    id: null as string | null,
    school_name: 'SMA Dr. Musta\'in Romly',
    jam_masuk: '07:00',
    jam_pulang: '12:40',
    toleransi_menit: 15,
    hari_aktif: ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Sabtu'] // ✅ Jumat libur
  });

  const notify = (type: string, msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('school_settings')
        .select('*')
        .limit(1)
        .single();

      if (error && error.code !== 'PGRST116') {
        console.error('Error loading settings:', error);
      }

      if (data) {
        setForm({
          id: data.id,
          school_name: data.school_name || 'SMA Dr. Musta\'in Romly',
          jam_masuk: data.jam_masuk || '07:00',
          jam_pulang: data.jam_pulang || '12:40',
          toleransi_menit: data.toleransi_menit || 15,
          hari_aktif: data.hari_aktif || ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Sabtu']
        });
      }
    } catch (e: any) {
      console.error('Load settings error:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        school_name: form.school_name,
        jam_masuk: form.jam_masuk,
        jam_pulang: form.jam_pulang,
        toleransi_menit: form.toleransi_menit,
        hari_aktif: form.hari_aktif,
        updated_at: new Date().toISOString()
      };

      let error;
      if (form.id) {
        const res = await supabase
          .from('school_settings')
          .update(payload)
          .eq('id', form.id);
        error = res.error;
      } else {
        const res = await supabase
          .from('school_settings')
          .insert([payload]);
        error = res.error;
      }

      if (error) throw error;
      notify('success', 'Pengaturan berhasil disimpan!');
      loadSettings();
    } catch (e: any) {
      notify('error', e.message || 'Gagal menyimpan pengaturan');
    } finally {
      setSaving(false);
    }
  };

  const toggleHari = (hari: string) => {
    setForm({
      ...form,
      hari_aktif: form.hari_aktif.includes(hari)
        ? form.hari_aktif.filter(h => h !== hari)
        : [...form.hari_aktif, hari]
    });
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
      </div>
    );
  }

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

      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Settings className="w-6 h-6" />
          Pengaturan Sekolah
        </h1>
        <p className="text-muted-foreground">Atur jam masuk, pulang, dan hari aktif sekolah</p>
      </div>

      {/* Jam Masuk & Pulang */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="w-4 h-4" />
            Jam Operasional Sekolah
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Jam Masuk</Label>
              <Input
                type="time"
                value={form.jam_masuk}
                onChange={e => setForm({ ...form, jam_masuk: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Jam Pulang</Label>
              <Input
                type="time"
                value={form.jam_pulang}
                onChange={e => setForm({ ...form, jam_pulang: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Toleransi Keterlambatan (menit)</Label>
              <Input
                type="number"
                min={0}
                max={60}
                value={form.toleransi_menit}
                onChange={e => setForm({ ...form, toleransi_menit: Number(e.target.value) })}
              />
            </div>
          </div>

          <div className="p-3 bg-blue-50 rounded-lg border border-blue-200 text-sm text-blue-800">
            <strong>💡 Keterangan:</strong>
            <ul className="list-disc list-inside mt-1 space-y-0.5">
              <li>Siswa scan <strong>sebelum {form.jam_masuk}</strong> → <span className="text-emerald-700 font-medium">Tepat Waktu ✅</span></li>
              <li>Siswa scan <strong>{form.jam_masuk} - {form.jam_masuk.split(':')[0]}:{String(Number(form.jam_masuk.split(':')[1]) + form.toleransi_menit).padStart(2, '0')}</strong> → <span className="text-amber-700 font-medium">Terlambat ⚠️</span></li>
              <li>Siswa scan <strong>setelah toleransi</strong> → <span className="text-red-700 font-medium">Alfa ❌</span></li>
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* Hari Aktif */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Hari Aktif Sekolah</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {HARI_LIST.map(hari => (
              <button
                key={hari}
                type="button"
                onClick={() => toggleHari(hari)}
                className={cn(
                  'px-4 py-2 rounded-lg text-sm font-medium transition-all border',
                  form.hari_aktif.includes(hari)
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-muted-foreground border-slate-200 hover:bg-slate-50'
                )}
              >
                {hari}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            Klik hari untuk mengaktifkan/menonaktifkan. Absensi hanya berjalan di hari aktif.
          </p>
          <div className="mt-3 p-2 bg-slate-50 rounded text-xs text-slate-600">
            <strong>📌 Jadwal sekolah:</strong> Masuk Sabtu, Minggu, Senin, Selasa, Rabu, Kamis • <strong className="text-red-600">Jumat LIBUR</strong>
          </div>
        </CardContent>
      </Card>

      {/* Nama Sekolah */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Identitas Sekolah</CardTitle>
        </CardHeader>
        <CardContent>
          <div>
            <Label className="text-xs text-muted-foreground mb-1 block">Nama Sekolah</Label>
            <Input
              value={form.school_name}
              onChange={e => setForm({ ...form, school_name: e.target.value })}
            />
          </div>
        </CardContent>
      </Card>

      {/* Tombol Simpan */}
      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={saving} className="bg-emerald-600 hover:bg-emerald-700">
          {saving ? (
            <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Menyimpan...</>
          ) : (
            <><Save className="w-4 h-4 mr-2" /> Simpan Pengaturan</>
          )}
        </Button>
      </div>
    </div>
  );
}