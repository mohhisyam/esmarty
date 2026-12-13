import { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, X, Loader2, School, CheckCircle2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import type { Database } from '@/types/database';

type Class = Database['public']['Tables']['classes']['Row'];
type SchoolYear = Database['public']['Tables']['school_years']['Row'];

export function ClassesPage() {
  const [classes, setClasses] = useState<Class[]>([]);
  const [years, setYears] = useState<SchoolYear[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterYear, setFilterYear] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Class | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => { loadData(); }, []);

  function showToast(type: 'success' | 'error', message: string) {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3000);
  }

  async function loadData() {
    setLoading(true);
    const [c, y] = await Promise.all([
      supabase.from('classes').select('*').order('code'),
      supabase.from('school_years').select('*').order('name', { ascending: false })
    ]);
    if (c.error) showToast('error', c.error.message);
    else setClasses(c.data || []);
    if (y.data) setYears(y.data);
    setLoading(false);
  }

  function getYearName(id: string) {
    return years.find((y) => y.id === id)?.name || '-';
  }

  async function handleDelete(id: string) {
    if (!confirm('Hapus kelas ini? Tidak bisa dihapus jika sudah ada siswa.')) return;
    const { error } = await supabase.from('classes').delete().eq('id', id);
    if (error) showToast('error', 'Gagal hapus: ' + error.message);
    else { showToast('success', 'Berhasil dihapus'); loadData(); }
  }

  const filtered = !filterYear ? classes : classes.filter((c) => c.academic_year_id === filterYear);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Data Kelas</h1>
          <p className="text-muted-foreground">Kelola rombongan belajar</p>
        </div>
        <Button onClick={() => { setEditing(null); setShowForm(true); }}>
          <Plus className="w-4 h-4" /> Tambah Kelas
        </Button>
      </div>

      {toast && (
        <div className={cn(
          'fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg',
          toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'
        )}>
          {toast.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
          <span className="text-sm font-medium">{toast.message}</span>
        </div>
      )}

      <Card>
        <CardContent className="p-4">
          <select
            value={filterYear}
            onChange={(e) => setFilterYear(e.target.value)}
            className="flex h-10 w-full sm:w-64 rounded-lg border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="">Semua Tahun Ajaran</option>
            {years.map((y) => (
              <option key={y.id} value={y.id}>{y.name}{y.is_active ? ' (Aktif)' : ''}</option>
            ))}
          </select>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
                <School className="w-8 h-8 text-muted-foreground" />
              </div>
              <h3 className="font-semibold mb-1">Belum ada kelas</h3>
              <p className="text-sm text-muted-foreground mb-4">
                {years.length === 0
                  ? 'Buat tahun ajaran terlebih dahulu di menu Tahun Ajaran'
                  : 'Mulai dengan menambahkan kelas pertama'}
              </p>
              {years.length > 0 && (
                <Button onClick={() => { setEditing(null); setShowForm(true); }}>
                  <Plus className="w-4 h-4" /> Tambah Kelas
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">KODE</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">NAMA KELAS</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">TINGKAT</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">TAHUN AJARAN</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">KAPASITAS</th>
                    <th className="text-right px-4 py-3 text-xs font-medium text-muted-foreground">AKSI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((c) => (
                    <tr key={c.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 text-sm font-medium">{c.code}</td>
                      <td className="px-4 py-3 text-sm">{c.name}</td>
                      <td className="px-4 py-3 text-sm">{c.level}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{getYearName(c.academic_year_id)}</td>
                      <td className="px-4 py-3 text-sm">{c.capacity}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="icon" onClick={() => { setEditing(c); setShowForm(true); }}>
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDelete(c.id)}
                            className="text-red-600 hover:text-red-700 hover:bg-red-50">
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {showForm && (
        <ClassForm
          cls={editing}
          years={years}
          onClose={() => { setShowForm(false); setEditing(null); }}
          onSuccess={() => { setShowForm(false); setEditing(null); loadData(); }}
          onError={(m) => showToast('error', m)}
        />
      )}
    </div>
  );
}

function ClassForm({ cls, years, onClose, onSuccess, onError }: {
  cls: Class | null;
  years: SchoolYear[];
  onClose: () => void;
  onSuccess: () => void;
  onError: (m: string) => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const activeYear = years.find((y) => y.is_active);
  const [form, setForm] = useState({
    code: cls?.code || '',
    name: cls?.name || '',
    level: cls?.level || '10',
    academic_year_id: cls?.academic_year_id || activeYear?.id || '',
    capacity: cls?.capacity || 36
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.code || !form.name || !form.academic_year_id) {
      onError('Kode, Nama, dan Tahun Ajaran wajib diisi');
      return;
    }
    setSubmitting(true);
    try {
      const payload = { ...form, capacity: Number(form.capacity) };
      if (cls) {
        const { error } = await supabase.from('classes').update(payload).eq('id', cls.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('classes').insert([payload]);
        if (error) throw error;
      }
      onSuccess();
    } catch (err: any) {
      onError(err.message || 'Gagal menyimpan');
    } finally {
      setSubmitting(false);
    }
  }

  if (years.length === 0) {
    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 text-center">
          <AlertCircle className="w-10 h-10 text-amber-600 mx-auto mb-3" />
          <h3 className="font-semibold mb-2">Belum Ada Tahun Ajaran</h3>
          <p className="text-sm text-muted-foreground mb-4">
            Buat tahun ajaran terlebih dahulu di menu <strong>Tahun Ajaran</strong> sebelum menambah kelas.
          </p>
          <Button onClick={onClose}>Tutup</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full animate-fade-in">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-lg font-semibold">{cls ? 'Edit Kelas' : 'Tambah Kelas'}</h2>
          <button onClick={onClose} className="p-1 hover:bg-muted rounded-lg"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Kode *</Label>
              <Input placeholder="X-IPA-1" value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })} required />
            </div>
            <div>
              <Label>Tingkat *</Label>
              <select value={form.level}
                onChange={(e) => setForm({ ...form, level: e.target.value })}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm">
                <option value="10">Kelas 10</option>
                <option value="11">Kelas 11</option>
                <option value="12">Kelas 12</option>
              </select>
            </div>
          </div>
          <div>
            <Label>Nama Kelas *</Label>
            <Input placeholder="X IPA 1" value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div>
            <Label>Tahun Ajaran *</Label>
            <select value={form.academic_year_id}
              onChange={(e) => setForm({ ...form, academic_year_id: e.target.value })}
              className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" required>
              {years.map((y) => (
                <option key={y.id} value={y.id}>{y.name}{y.is_active ? ' (Aktif)' : ''}</option>
              ))}
            </select>
          </div>
          <div>
            <Label>Kapasitas</Label>
            <Input type="number" value={form.capacity}
              onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} min="1" max="50" />
          </div>
          <div className="flex gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">Batal</Button>
            <Button type="submit" disabled={submitting} className="flex-1">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Simpan'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}