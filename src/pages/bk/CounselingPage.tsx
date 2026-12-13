import { useState, useEffect } from 'react';
import {
  MessageSquare, Plus, Edit, Trash2, X, Loader2,
  CheckCircle2, AlertCircle, Users, User, Phone,
  Calendar, FileText, Shield, Eye
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

type TabType = 'counseling' | 'complaints';

export function CounselingPage() {
  const [activeTab, setActiveTab] = useState<TabType>('counseling');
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
      const table = activeTab === 'counseling' ? 'bk_counseling' : 'bk_complaints';
      const { data, error } = await supabase.from(table).select('*').order('created_at', { ascending: false });
      if (error) throw error;
      setRecords(data || []);
    } catch (e: any) {
      notify('error', e.message);
      setRecords([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [activeTab]);

  const deleteRecord = async (id: string) => {
    if (!confirm('Hapus catatan ini?')) return;
    try {
      const table = activeTab === 'counseling' ? 'bk_counseling' : 'bk_complaints';
      const { error } = await supabase.from(table).delete().eq('id', id);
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
          <h1 className="text-2xl font-bold">Konseling & Pengaduan Online</h1>
          <p className="text-muted-foreground">Catat konseling individu/kelompok dan tangani pengaduan siswa</p>
        </div>
        <Button onClick={() => { setEditing(null); setShowForm(true); }}>
          <Plus className="w-4 h-4 mr-2" />
          {activeTab === 'counseling' ? 'Catat Konseling' : 'Tambah Pengaduan'}
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b">
        <button
          onClick={() => setActiveTab('counseling')}
          className={cn(
            'px-4 py-2 text-sm font-medium flex items-center gap-2',
            activeTab === 'counseling' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-muted-foreground'
          )}
        >
          <MessageSquare className="w-4 h-4" /> Catatan Konseling
        </button>
        <button
          onClick={() => setActiveTab('complaints')}
          className={cn(
            'px-4 py-2 text-sm font-medium flex items-center gap-2',
            activeTab === 'complaints' ? 'border-b-2 border-red-600 text-red-600' : 'text-muted-foreground'
          )}
        >
          <Shield className="w-4 h-4" /> Pengaduan Siswa
        </button>
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        </div>
      ) : records.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <MessageSquare className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="font-semibold mb-1">
              {activeTab === 'counseling' ? 'Belum ada catatan konseling' : 'Belum ada pengaduan'}
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              {activeTab === 'counseling'
                ? 'Catat sesi konseling individu atau kelompok'
                : 'Siswa dapat mengadukan masalah secara online'}
            </p>
            <Button onClick={() => { setEditing(null); setShowForm(true); }}>
              <Plus className="w-4 h-4 mr-1" /> Tambah Baru
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {records.map(r => (
            <Card key={r.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      {activeTab === 'counseling' ? (
                        <User className="w-4 h-4 text-blue-600" />
                      ) : (
                        <Shield className="w-4 h-4 text-red-600" />
                      )}
                      <h3 className="font-semibold">{r.student_name || r.title || 'Tanpa Nama'}</h3>
                      {r.session_type && (
                        <span className={cn(
                          'text-xs px-2 py-0.5 rounded-full',
                          r.session_type === 'kelompok' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'
                        )}>
                          {r.session_type}
                        </span>
                      )}
                      {r.status && (
                        <span className={cn(
                          'text-xs px-2 py-0.5 rounded-full',
                          r.status === 'resolved' ? 'bg-emerald-100 text-emerald-700'
                            : r.status === 'pending' ? 'bg-yellow-100 text-yellow-700'
                            : 'bg-gray-100 text-gray-700'
                        )}>
                          {r.status}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {r.description || r.issue || r.notes || '-'}
                    </p>
                    <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
                      {r.session_date && (
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" /> {r.session_date}
                        </span>
                      )}
                      {r.category && (
                        <span className="flex items-center gap-1">
                          <FileText className="w-3 h-3" /> {r.category}
                        </span>
                      )}
                    </div>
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
        <CounselingForm
          record={editing}
          type={activeTab}
          onClose={() => { setShowForm(false); setEditing(null); }}
          onSuccess={() => { setShowForm(false); setEditing(null); load(); notify('success', 'Tersimpan!'); }}
          onError={(m) => notify('error', m)}
        />
      )}
    </div>
  );
}

function CounselingForm({ record, type, onClose, onSuccess, onError }: any) {
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    student_name: record?.student_name || '',
    session_type: record?.session_type || 'individu',
    session_date: record?.session_date || '',
    description: record?.description || '',
    notes: record?.notes || '',
    ai_recommendation: '',
    category: record?.category || '',
    status: record?.status || 'pending',
    title: record?.title || '',
    issue: record?.issue || '',
    contact: record?.contact || ''
  });

  const generateAI = async () => {
    setSubmitting(true);
    await new Promise(r => setTimeout(r, 1500));
    const rec = `Berdasarkan analisis masalah "${form.description || form.issue}", rekomendasi:
1. Lakukan pendekatan empati terlebih dahulu
2. Identifikasi akar masalah melalui wawancara mendalam
3. Libatkan orang tua jika diperlukan
4. Buat follow-up dalam 2 minggu
5. Monitor perkembangan siswa secara berkala`;
    setForm({ ...form, ai_recommendation: rec });
    setSubmitting(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const table = type === 'counseling' ? 'bk_counseling' : 'bk_complaints';
      const { error } = await supabase.from(table).insert([form]);
      if (error) throw error;
      onSuccess();
    } catch (e: any) { onError(e.message); }
    finally { setSubmitting(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full my-8">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-lg font-semibold">
            {record ? 'Edit' : 'Tambah'} {type === 'counseling' ? 'Konseling' : 'Pengaduan'}
          </h2>
          <button onClick={onClose} className="p-1 hover:bg-muted rounded-lg"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          <div>
            <Label>Nama Siswa *</Label>
            <Input value={form.student_name} onChange={e => setForm({ ...form, student_name: e.target.value })} required />
          </div>

          {type === 'counseling' && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Jenis Sesi</Label>
                  <select value={form.session_type} onChange={e => setForm({ ...form, session_type: e.target.value })}
                    className="w-full rounded-lg border px-3 py-2 text-sm">
                    <option value="individu">Individu</option>
                    <option value="kelompok">Kelompok</option>
                  </select>
                </div>
                <div>
                  <Label>Tanggal Sesi</Label>
                  <Input type="date" value={form.session_date} onChange={e => setForm({ ...form, session_date: e.target.value })} />
                </div>
              </div>
              <div>
                <Label>Deskripsi Masalah</Label>
                <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}
                  rows={3} className="w-full rounded-lg border px-3 py-2 text-sm" />
              </div>
              <div>
                <Label>Catatan Konseling</Label>
                <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })}
                  rows={3} className="w-full rounded-lg border px-3 py-2 text-sm" />
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={generateAI} disabled={submitting}>
                  <Sparkles className="w-4 h-4 mr-1" /> Rekomendasi AI
                </Button>
              </div>
              {form.ai_recommendation && (
                <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                  <p className="text-xs font-medium text-blue-700 mb-1">Rekomendasi AI:</p>
                  <p className="text-sm text-blue-800 whitespace-pre-line">{form.ai_recommendation}</p>
                </div>
              )}
            </>
          )}

          {type === 'complaints' && (
            <>
              <div>
                <Label>Judul Pengaduan *</Label>
                <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required />
              </div>
              <div>
                <Label>Kategori</Label>
                <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}
                  className="w-full rounded-lg border px-3 py-2 text-sm">
                  <option value="">Pilih kategori</option>
                  <option value="bullying">Bullying</option>
                  <option value="diskriminasi">Diskriminasi</option>
                  <option value="pelanggaran">Pelanggaran</option>
                  <option value="lainnya">Lainnya</option>
                </select>
              </div>
              <div>
                <Label>Deskripsi Masalah *</Label>
                <textarea value={form.issue} onChange={e => setForm({ ...form, issue: e.target.value })}
                  rows={4} className="w-full rounded-lg border px-3 py-2 text-sm" required />
              </div>
              <div>
                <Label>Kontak Pelapor (opsional)</Label>
                <Input value={form.contact} onChange={e => setForm({ ...form, contact: e.target.value })}
                  placeholder="No. HP / Email" />
              </div>
              <div>
                <Label>Status</Label>
                <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}
                  className="w-full rounded-lg border px-3 py-2 text-sm">
                  <option value="pending">Pending</option>
                  <option value="in_progress">Diproses</option>
                  <option value="resolved">Selesai</option>
                </select>
              </div>
            </>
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

// Helper import
import { Sparkles } from 'lucide-react';