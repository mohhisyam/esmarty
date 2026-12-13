import { useState, useEffect } from 'react';
import {
  Users, Plus, Edit, Trash2, X, Loader2,
  CheckCircle2, AlertCircle, Calendar, BookOpen,
  FileText, Clock, Target
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { StudentSelect } from '@/components/shared/StudentSelect'; // ✅ Import sudah benar

export function ClassicalGuidancePage() {
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [toast, setToast] = useState<{ type: string; msg: string } | null>(null);

  const notify = (type: string, msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3000);
  };

  const load = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('bk_classical')
        .select('*')
        .order('schedule_date', { ascending: false });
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

  const deleteRecord = async (id: string) => {
    if (!confirm('Hapus jadwal ini?')) return;
    try {
      const { error } = await supabase.from('bk_classical').delete().eq('id', id);
      if (error) throw error;
      notify('success', 'Berhasil dihapus');
      load();
    } catch (e: any) { notify('error', e.message); }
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
          <h1 className="text-2xl font-bold">Bimbingan Klasikal</h1>
          <p className="text-muted-foreground">Atur jadwal, catat jurnal, buat RPL klasikal sesuai hasil AKPD</p>
        </div>
        <Button onClick={() => { setEditing(null); setShowForm(true); }}>
          <Plus className="w-4 h-4 mr-2" /> Tambah Jadwal
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-purple-600" />
        </div>
      ) : records.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Users className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="font-semibold mb-1">Belum ada jadwal bimbingan klasikal</h3>
            <p className="text-sm text-muted-foreground mb-4">Atur jadwal layanan klasikal untuk kelas</p>
            <Button onClick={() => { setEditing(null); setShowForm(true); }}>
              <Plus className="w-4 h-4 mr-1" /> Tambah Jadwal
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {records.map(r => (
            <Card key={r.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-5">
                <div className="flex items-center gap-2 mb-2">
                  <Calendar className="w-4 h-4 text-purple-600" />
                  <h3 className="font-semibold">{r.topic || 'Bimbingan Klasikal'}</h3>
                </div>
                <div className="space-y-1 text-sm text-muted-foreground">
                  {r.student_name && (
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4" /> {r.student_name}
                      {r.class_name && <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">{r.class_name}</span>}
                    </div>
                  )}
                  {r.schedule_date && (
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4" /> {r.schedule_date} {r.schedule_time || ''}
                    </div>
                  )}
                  {r.method && (
                    <div className="flex items-center gap-2">
                      <Target className="w-4 h-4" /> Metode: {r.method}
                    </div>
                  )}
                </div>
                {r.journal_notes && (
                  <p className="text-sm mt-2 line-clamp-2 bg-purple-50 p-2 rounded">{r.journal_notes}</p>
                )}
                <div className="flex gap-2 mt-4">
                  <Button variant="outline" size="sm" className="flex-1" onClick={() => { setEditing(r); setShowForm(true); }}>
                    <Edit className="w-4 h-4 mr-1" /> Edit
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => deleteRecord(r.id)} className="text-red-600">
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {showForm && (
        <ClassicalForm
          record={editing}
          onClose={() => { setShowForm(false); setEditing(null); }}
          onSuccess={() => { setShowForm(false); setEditing(null); load(); notify('success', 'Tersimpan!'); }}
          onError={(m) => notify('error', m)}
        />
      )}
    </div>
  );
}

// ============ FORM KLASIKAL DENGAN STUDENT SELECT ============
function ClassicalForm({ record, onClose, onSuccess, onError }: any) {
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    student_id: record?.student_id || '',
    student_name: record?.student_name || '',
    class_name: record?.class_name || '',
    topic: record?.topic || '',
    schedule_date: record?.schedule_date || '',
    schedule_time: record?.schedule_time || '',
    method: record?.method || '',
    media: record?.media || '',
    objectives: record?.objectives || '',
    journal_notes: record?.journal_notes || '',
    rpl_content: record?.rpl_content || ''
  });

  // ✅ Handler saat siswa dipilih dari dropdown
  function handleStudentSelect(studentId: string, student?: any) {
    setForm({
      ...form,
      student_id: studentId,
      student_name: student?.name || '',
      class_name: student?.class_name || ''
    });
  }

  const generateRPL = async () => {
    setSubmitting(true);
    await new Promise(r => setTimeout(r, 1500));
    const rpl = `RENCANA PELAKSANAAN LAYANAN (RPL) KLASIKAL
═══════════════════════════════════════
Materi: ${form.topic || 'Pengenalan Karakter'}
Siswa/Kelas: ${form.student_name || '-'} (${form.class_name || '-'})
Metode: ${form.method || 'Ceramah & Diskusi'}

TUJUAN LAYANAN:
${form.objectives || '1. Siswa memahami pentingnya karakter\n2. Siswa mampu menerapkan nilai-nilai positif\n3. Siswa dapat berdiskusi secara aktif'}

LANGKAH-LANGKAH:
1. Pembukaan & Apersepsi (10 menit)
2. Penyampaian materi (20 menit)
3. Diskusi kelompok (15 menit)
4. Presentasi hasil (10 menit)
5. Refleksi & penutup (5 menit)

MEDIA: ${form.media || 'Slide presentasi, video'}
EVALUASI: Observasi & jurnal refleksi siswa`;
    setForm({ ...form, rpl_content: rpl });
    setSubmitting(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.topic) return onError('Topik wajib diisi');
    setSubmitting(true);
    try {
      const query = record
        ? supabase.from('bk_classical').update(form).eq('id', record.id)
        : supabase.from('bk_classical').insert([form]);
      const { error } = await query;
      if (error) throw error;
      onSuccess();
    } catch (e: any) { onError(e.message); }
    finally { setSubmitting(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full my-8">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-lg font-semibold">{record ? 'Edit' : 'Tambah'} Bimbingan Klasikal</h2>
          <button onClick={onClose} className="p-1 hover:bg-muted rounded-lg"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          
          {/* ✅ GANTI INPUT MANUAL DENGAN STUDENT SELECT */}
          <StudentSelect
            value={form.student_id}
            onChange={handleStudentSelect}
            label="Nama Siswa"
            placeholder="Ketik untuk cari nama siswa..."
          />

          <div>
            <Label>Topik / Materi *</Label>
            <Input value={form.topic} onChange={e => setForm({ ...form, topic: e.target.value })} required
              placeholder="Contoh: Pengenalan Karakter" />
          </div>

          {/* ✅ Kelas otomatis terisi dari StudentSelect, tapi tetap bisa diedit */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Kelas (Otomatis dari Siswa)</Label>
              <Input value={form.class_name} onChange={e => setForm({ ...form, class_name: e.target.value })}
                placeholder="Contoh: X-A" />
            </div>
            <div>
              <Label>Metode</Label>
              <select value={form.method} onChange={e => setForm({ ...form, method: e.target.value })}
                className="w-full rounded-lg border px-3 py-2 text-sm">
                <option value="">Pilih metode</option>
                <option value="Ceramah">Ceramah</option>
                <option value="Diskusi">Diskusi</option>
                <option value="Role Play">Role Play</option>
                <option value="Video">Video</option>
                <option value="Games">Games</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Tanggal</Label>
              <Input type="date" value={form.schedule_date} onChange={e => setForm({ ...form, schedule_date: e.target.value })} />
            </div>
            <div>
              <Label>Waktu</Label>
              <Input type="time" value={form.schedule_time} onChange={e => setForm({ ...form, schedule_time: e.target.value })} />
            </div>
          </div>

          <div>
            <Label>Media</Label>
            <Input value={form.media} onChange={e => setForm({ ...form, media: e.target.value })}
              placeholder="Contoh: Slide, Video, Lembar Kerja" />
          </div>

          <div>
            <Label>Tujuan Layanan</Label>
            <textarea value={form.objectives} onChange={e => setForm({ ...form, objectives: e.target.value })}
              rows={2} className="w-full rounded-lg border px-3 py-2 text-sm" />
          </div>

          <div>
            <Label>Jurnal Catatan</Label>
            <textarea value={form.journal_notes} onChange={e => setForm({ ...form, journal_notes: e.target.value })}
              rows={2} className="w-full rounded-lg border px-3 py-2 text-sm" />
          </div>

          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={generateRPL} disabled={submitting}>
              <BookOpen className="w-4 h-4 mr-1" /> Generate RPL
            </Button>
          </div>

          {form.rpl_content && (
            <div className="p-3 bg-purple-50 rounded-lg border border-purple-200">
              <p className="text-xs font-medium text-purple-700 mb-1">RPL Generated:</p>
              <pre className="text-sm text-purple-800 whitespace-pre-wrap">{form.rpl_content}</pre>
            </div>
          )}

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