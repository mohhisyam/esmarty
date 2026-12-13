import { useState, useEffect } from 'react';
import {
  Shield, Plus, Edit, Trash2, X, Loader2,
  CheckCircle2, AlertCircle, Search, User,
  AlertTriangle, MapPin, TrendingUp, Eye
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

export function BullyingDetectionPage() {
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState<{ type: string; msg: string } | null>(null);

  const notify = (type: string, msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3000);
  };

  const load = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('bk_bullying')
        .select('*')
        .order('risk_level', { ascending: false })
        .order('created_at', { ascending: false });
      if (error) throw error;
      setRecords(data || []);
    } catch (e: any) {
      notify('error', e.message);
      setRecords([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = records.filter(r =>
    !search || (r.student_name || '').toLowerCase().includes(search.toLowerCase()) ||
    (r.location || '').toLowerCase().includes(search.toLowerCase())
  );

  const deleteRecord = async (id: string) => {
    if (!confirm('Hapus data ini?')) return;
    try {
      const { error } = await supabase.from('bk_bullying').delete().eq('id', id);
      if (error) throw error;
      notify('success', 'Berhasil dihapus');
      load();
    } catch (e: any) { notify('error', e.message); }
  };

  const riskColors: Record<string, string> = {
    tinggi: 'bg-red-100 text-red-700 border-red-200',
    sedang: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    rendah: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    aman: 'bg-gray-100 text-gray-700 border-gray-200'
  };

  const riskCounts = {
    tinggi: records.filter(r => r.risk_level === 'tinggi').length,
    sedang: records.filter(r => r.risk_level === 'sedang').length,
    rendah: records.filter(r => r.risk_level === 'rendah').length,
    aman: records.filter(r => r.risk_level === 'aman').length
  };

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

      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold">Peta Kerawanan & Deteksi Bullying</h1>
          <p className="text-muted-foreground">Pantau tingkat kerawanan dan deteksi dini risiko bullying</p>
        </div>
        <Button onClick={() => { setEditing(null); setShowForm(true); }}>
          <Plus className="w-4 h-4 mr-2" /> Tambah Data
        </Button>
      </div>

      {/* Risk Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {Object.entries(riskCounts).map(([level, count]) => (
          <Card key={level} className={cn('border-2', riskColors[level])}>
            <CardContent className="p-4 text-center">
              <p className="text-2xl font-bold">{count}</p>
              <p className="text-sm capitalize">{level}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Cari nama siswa atau lokasi..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-red-600" />
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Shield className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="font-semibold mb-1">Belum ada data kerawanan</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Tambahkan data pemetaan kerawanan dan deteksi bullying
            </p>
            <Button onClick={() => { setEditing(null); setShowForm(true); }}>
              <Plus className="w-4 h-4 mr-1" /> Tambah Data
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map(r => (
            <Card key={r.id} className={cn(
              'hover:shadow-md transition-shadow border-l-4',
              r.risk_level === 'tinggi' ? 'border-l-red-500' :
              r.risk_level === 'sedang' ? 'border-l-yellow-500' :
              r.risk_level === 'rendah' ? 'border-l-emerald-500' : 'border-l-gray-300'
            )}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <User className="w-4 h-4 text-red-600" />
                      <h3 className="font-semibold">{r.student_name}</h3>
                      <span className={cn('text-xs px-2 py-0.5 rounded-full border', riskColors[r.risk_level] || 'bg-gray-100')}>
                        {r.risk_level?.toUpperCase()}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      {r.location && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3" /> {r.location}
                        </span>
                      )}
                      {r.class_name && (
                        <span className="flex items-center gap-1">
                          <User className="w-3 h-3" /> {r.class_name}
                        </span>
                      )}
                    </div>
                    {r.description && (
                      <p className="text-sm mt-2 line-clamp-2">{r.description}</p>
                    )}
                    {r.recommendation && (
                      <div className="mt-2 p-2 bg-blue-50 rounded text-sm text-blue-800">
                        <span className="font-medium">Rekomendasi:</span> {r.recommendation}
                      </div>
                    )}
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" onClick={() => { setEditing(r); setShowForm(true); }}>
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => deleteRecord(r.id)} className="text-red-600">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {showForm && (
        <BullyingForm
          record={editing}
          onClose={() => { setShowForm(false); setEditing(null); }}
          onSuccess={() => { setShowForm(false); setEditing(null); load(); notify('success', 'Tersimpan!'); }}
          onError={(m) => notify('error', m)}
        />
      )}
    </div>
  );
}

function BullyingForm({ record, onClose, onSuccess, onError }: any) {
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    student_name: record?.student_name || '',
    class_name: record?.class_name || '',
    location: record?.location || '',
    risk_level: record?.risk_level || 'rendah',
    description: record?.description || '',
    recommendation: record?.recommendation || '',
    incident_type: record?.incident_type || ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.student_name) return onError('Nama siswa wajib diisi');
    setSubmitting(true);
    try {
      const query = record
        ? supabase.from('bk_bullying').update(form).eq('id', record.id)
        : supabase.from('bk_bullying').insert([form]);
      const { error } = await query;
      if (error) throw error;
      onSuccess();
    } catch (e: any) { onError(e.message); }
    finally { setSubmitting(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full my-8">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-lg font-semibold">{record ? 'Edit' : 'Tambah'} Data Kerawanan</h2>
          <button onClick={onClose} className="p-1 hover:bg-muted rounded-lg"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <Label>Nama Siswa *</Label>
            <Input value={form.student_name} onChange={e => setForm({ ...form, student_name: e.target.value })} required />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Kelas</Label>
              <Input value={form.class_name} onChange={e => setForm({ ...form, class_name: e.target.value })} />
            </div>
            <div>
              <Label>Lokasi Kejadian</Label>
              <Input value={form.location} onChange={e => setForm({ ...form, location: e.target.value })}
                placeholder="Contoh: Kantin, Lapangan" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Level Risiko</Label>
              <select value={form.risk_level} onChange={e => setForm({ ...form, risk_level: e.target.value })}
                className="w-full rounded-lg border px-3 py-2 text-sm">
                <option value="aman">Aman</option>
                <option value="rendah">Rendah</option>
                <option value="sedang">Sedang</option>
                <option value="tinggi">Tinggi</option>
              </select>
            </div>
            <div>
              <Label>Jenis Kejadian</Label>
              <select value={form.incident_type} onChange={e => setForm({ ...form, incident_type: e.target.value })}
                className="w-full rounded-lg border px-3 py-2 text-sm">
                <option value="">Pilih jenis</option>
                <option value="verbal">Verbal</option>
                <option value="fisik">Fisik</option>
                <option value="cyber">Cyber</option>
                <option value="sosial">Sosial</option>
              </select>
            </div>
          </div>
          <div>
            <Label>Deskripsi</Label>
            <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}
              rows={3} className="w-full rounded-lg border px-3 py-2 text-sm" />
          </div>
          <div>
            <Label>Rekomendasi</Label>
            <textarea value={form.recommendation} onChange={e => setForm({ ...form, recommendation: e.target.value })}
              rows={2} className="w-full rounded-lg border px-3 py-2 text-sm" />
          </div>
          <div className="flex gap-2 pt-4 border-t">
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