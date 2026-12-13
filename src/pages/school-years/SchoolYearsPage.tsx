import { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, X, Loader2, Calendar, CheckCircle2, AlertCircle, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { supabase } from '@/lib/supabase/client';
import { cn, formatDate } from '@/lib/utils';
import type { Database } from '@/types/database';

type SchoolYear = Database['public']['Tables']['school_years']['Row'];

export function SchoolYearsPage() {
  const [years, setYears] = useState<SchoolYear[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<SchoolYear | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => { loadData(); }, []);

  function showToast(type: 'success' | 'error', message: string) {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3000);
  }

  async function loadData() {
    setLoading(true);
    const { data, error } = await supabase
      .from('school_years').select('*').order('name', { ascending: false });
    if (error) showToast('error', error.message);
    else setYears(data || []);
    setLoading(false);
  }

  async function handleSetActive(id: string) {
    const { error } = await supabase
      .from('school_years')
      .update({ is_active: false })
      .neq('id', id);
    if (error) return showToast('error', error.message);

    const { error: e2 } = await supabase
      .from('school_years')
      .update({ is_active: true })
      .eq('id', id);
    if (e2) showToast('error', e2.message);
    else { showToast('success', 'Tahun ajaran aktif diperbarui'); loadData(); }
  }

  async function handleDelete(id: string) {
    if (!confirm('Hapus tahun ajaran ini? Tidak bisa dihapus jika sudah ada kelas yang terhubung.')) return;
    const { error } = await supabase.from('school_years').delete().eq('id', id);
    if (error) showToast('error', 'Gagal hapus: ' + error.message);
    else { showToast('success', 'Berhasil dihapus'); loadData(); }
  }

  function handleFormSuccess() {
    setShowForm(false);
    setEditing(null);
    loadData();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Tahun Ajaran</h1>
          <p className="text-muted-foreground">Kelola tahun ajaran aktif</p>
        </div>
        <Button onClick={() => { setEditing(null); setShowForm(true); }}>
          <Plus className="w-4 h-4" />
          Tambah Tahun Ajaran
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
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
            </div>
          ) : years.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
                <Calendar className="w-8 h-8 text-muted-foreground" />
              </div>
              <h3 className="font-semibold mb-1">Belum ada tahun ajaran</h3>
              <p className="text-sm text-muted-foreground mb-4">Mulai dengan menambahkan tahun ajaran pertama</p>
              <Button onClick={() => { setEditing(null); setShowForm(true); }}>
                <Plus className="w-4 h-4" /> Tambah Tahun Ajaran
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {years.map((y) => (
                <div key={y.id} className="flex items-center justify-between px-4 py-3 hover:bg-muted/30">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-emerald-100 flex items-center justify-center">
                      <Calendar className="w-5 h-5 text-emerald-600" />
                    </div>
                    <div>
                      <p className="font-medium flex items-center gap-2">
                        {y.name}
                        {y.is_active && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-xs font-medium">
                            <Star className="w-3 h-3 fill-current" /> Aktif
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(y.start_date)} - {formatDate(y.end_date)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {!y.is_active && (
                      <Button variant="outline" size="sm" onClick={() => handleSetActive(y.id)}>
                        Jadikan Aktif
                      </Button>
                    )}
                    <Button variant="ghost" size="icon" onClick={() => { setEditing(y); setShowForm(true); }}>
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(y.id)}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {showForm && (
        <SchoolYearForm
          year={editing}
          onClose={() => { setShowForm(false); setEditing(null); }}
          onSuccess={handleFormSuccess}
          onError={(m) => showToast('error', m)}
        />
      )}
    </div>
  );
}

function SchoolYearForm({ year, onClose, onSuccess, onError }: {
  year: SchoolYear | null;
  onClose: () => void;
  onSuccess: () => void;
  onError: (m: string) => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: year?.name || '',
    start_date: year?.start_date || '',
    end_date: year?.end_date || '',
    is_active: year?.is_active || false
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name || !form.start_date || !form.end_date) {
      onError('Semua field wajib diisi');
      return;
    }
    if (new Date(form.end_date) <= new Date(form.start_date)) {
      onError('Tanggal akhir harus setelah tanggal awal');
      return;
    }
    setSubmitting(true);
    try {
      if (year) {
        const { error } = await supabase.from('school_years').update(form).eq('id', year.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('school_years').insert([form]);
        if (error) throw error;
      }
      onSuccess();
    } catch (err: any) {
      onError(err.message || 'Gagal menyimpan');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full animate-fade-in">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-lg font-semibold">{year ? 'Edit Tahun Ajaran' : 'Tambah Tahun Ajaran'}</h2>
          <button onClick={onClose} className="p-1 hover:bg-muted rounded-lg"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <Label>Nama *</Label>
            <Input placeholder="Contoh: 2026/2027" value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Mulai *</Label>
              <Input type="date" value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })} required />
            </div>
            <div>
              <Label>Selesai *</Label>
              <Input type="date" value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })} required />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              className="rounded border-input" />
            Jadikan tahun ajaran aktif
          </label>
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