import { useState, useEffect } from 'react';
import {
  Trophy, Plus, Upload, CheckCircle2, AlertCircle, Clock,
  X, Loader2, Award, Filter, Trash2, FileText, Download, Eye
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';

const CATEGORIES = ['akademik', 'non-akademik', 'olahraga', 'seni', 'kepemimpinan', 'lainnya'];
const LEVELS = ['Sekolah', 'Kabupaten', 'Provinsi', 'Nasional', 'Internasional'];
const STATUS_LABELS: Record<string, string> = {
  pending: 'Menunggu Verifikasi',
  verified: 'Terverifikasi',
  rejected: 'Ditolak'
};
const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2 MB

export function AchievementsPage() {
  const { profile } = useAuth();
  const [student, setStudent] = useState<any>(null);
  const [achievements, setAchievements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [toast, setToast] = useState<{ type: string; msg: string } | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('all');

  const notify = (type: string, msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => { loadStudent(); }, []);
  useEffect(() => { if (student) loadAchievements(); }, [student, filterStatus]);

  async function loadStudent() {
    if (!profile?.id) return;
    const { data } = await supabase
      .from('students')
      .select('*')
      .eq('user_id', profile.id)
      .single();
    if (data) setStudent(data);
  }

  async function loadAchievements() {
    if (!student) return;
    setLoading(true);
    try {
      let query = supabase
        .from('student_achievements')
        .select('*')
        .eq('student_id', student.id)
        .order('created_at', { ascending: false });

      if (filterStatus !== 'all') {
        query = query.eq('status', filterStatus);
      }

      const { data, error } = await query;
      if (error) throw error;
      setAchievements(data || []);
    } catch (err: any) {
      notify('error', err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: string, evidenceUrl?: string) {
    if (!confirm('Hapus prestasi ini?')) return;
    try {
      // Hapus file sertifikat dari storage (jika ada)
      if (evidenceUrl) {
        const filePath = evidenceUrl.split('/').pop();
        if (filePath) {
          await supabase.storage
            .from('certificates')
            .remove([filePath]);
        }
      }
      const { error } = await supabase.from('student_achievements').delete().eq('id', id);
      if (error) throw error;
      notify('success', 'Prestasi dihapus');
      loadAchievements();
    } catch (err: any) {
      notify('error', err.message);
    }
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

      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Trophy className="w-6 h-6 text-amber-600" />
            Prestasi Saya
          </h1>
          <p className="text-muted-foreground">Upload dan kelola prestasi akademik & non-akademik</p>
        </div>
        <Button onClick={() => setShowForm(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Tambah Prestasi
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Total Prestasi" value={achievements.length} icon={Trophy} color="amber" />
        <StatCard label="Terverifikasi" value={achievements.filter(a => a.status === 'verified').length} icon={CheckCircle2} color="emerald" />
        <StatCard label="Menunggu" value={achievements.filter(a => a.status === 'pending').length} icon={Clock} color="blue" />
        <StatCard label="Ditolak" value={achievements.filter(a => a.status === 'rejected').length} icon={AlertCircle} color="red" />
      </div>

      {/* Filter */}
      <Card>
        <CardContent className="p-3">
          <div className="flex items-center gap-2 flex-wrap">
            <Filter className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-medium">Filter:</span>
            {['all', 'pending', 'verified', 'rejected'].map(status => (
              <button
                key={status}
                onClick={() => setFilterStatus(status)}
                className={cn(
                  'px-3 py-1 rounded-full text-xs font-medium transition-colors',
                  filterStatus === status ? 'bg-emerald-600 text-white' : 'bg-muted text-muted-foreground hover:bg-muted/70'
                )}
              >
                {status === 'all' ? 'Semua' : STATUS_LABELS[status]}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* List Prestasi */}
      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-emerald-600" /></div>
      ) : achievements.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Award className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
            <h3 className="font-semibold mb-1">Belum ada prestasi</h3>
            <p className="text-sm text-muted-foreground mb-4">Mulai upload prestasi akademik atau non-akademik Anda</p>
            <Button onClick={() => setShowForm(true)}><Plus className="w-4 h-4 mr-1" /> Tambah Prestasi Pertama</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {achievements.map(a => (
            <Card key={a.id} className={cn(
              'border-l-4',
              a.status === 'verified' ? 'border-l-emerald-500' :
              a.status === 'pending' ? 'border-l-blue-500' : 'border-l-red-500'
            )}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <Trophy className="w-4 h-4 text-amber-600" />
                      <h3 className="font-semibold line-clamp-1">{a.title}</h3>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">{a.category}</span>
                      {a.level && <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">{a.level}</span>}
                    </div>
                  </div>
                  <StatusBadge status={a.status} />
                </div>

                {a.description && <p className="text-sm text-muted-foreground mb-3 line-clamp-2">{a.description}</p>}

                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-3">
                  <Clock className="w-3 h-3" />
                  <span>{new Date(a.achievement_date).toLocaleDateString('id-ID')}</span>
                </div>

                {/* Sertifikat */}
                {a.evidence_url && (
                  <div className="flex items-center gap-2 p-2 bg-slate-50 rounded-lg mb-3">
                    <FileText className="w-4 h-4 text-red-600 flex-shrink-0" />
                    <span className="text-xs text-slate-700 flex-1 truncate">{a.evidence_filename || 'Sertifikat.pdf'}</span>
                    <a href={a.evidence_url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-800">
                      <Eye className="w-4 h-4" />
                    </a>
                    <a href={a.evidence_url} download={a.evidence_filename || 'sertifikat.pdf'} className="text-emerald-600 hover:text-emerald-800">
                      <Download className="w-4 h-4" />
                    </a>
                  </div>
                )}

                {a.status === 'rejected' && a.rejection_reason && (
                  <div className="p-2 bg-red-50 rounded text-xs text-red-700 mb-3">
                    <strong>Alasan ditolak:</strong> {a.rejection_reason}
                  </div>
                )}

                {a.status === 'verified' && (
                  <div className="p-2 bg-emerald-50 rounded text-xs text-emerald-700 mb-3 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Terverifikasi pada {new Date(a.verified_at).toLocaleDateString('id-ID')}
                  </div>
                )}

                <div className="flex gap-2 pt-3 border-t">
                  {a.status === 'pending' && (
                    <Button variant="outline" size="sm" className="flex-1" onClick={() => handleDelete(a.id, a.evidence_url)}>
                      <Trash2 className="w-3 h-3 mr-1" /> Hapus
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {showForm && (
        <AchievementForm
          studentId={student?.id}
          onClose={() => setShowForm(false)}
          onSuccess={() => { setShowForm(false); loadAchievements(); notify('success', 'Prestasi berhasil diupload! Menunggu verifikasi admin.'); }}
          onError={(m) => notify('error', m)}
        />
      )}
    </div>
  );
}

function StatCard({ label, value, icon: Icon, color }: any) {
  const colors: Record<string, string> = {
    amber: 'bg-amber-100 text-amber-600',
    emerald: 'bg-emerald-100 text-emerald-600',
    blue: 'bg-blue-100 text-blue-600',
    red: 'bg-red-100 text-red-600'
  };
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center', colors[color])}>
            <Icon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-2xl font-bold">{value}</p>
            <p className="text-xs text-muted-foreground">{label}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    pending: 'bg-blue-100 text-blue-700',
    verified: 'bg-emerald-100 text-emerald-700',
    rejected: 'bg-red-100 text-red-700'
  };
  return <span className={cn('text-xs px-2 py-1 rounded-full font-medium', styles[status])}>{STATUS_LABELS[status]}</span>;
}

// ============ FORM UPLOAD PRESTASI ============
function AchievementForm({ studentId, onClose, onSuccess, onError }: any) {
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');
  const [form, setForm] = useState({
    title: '',
    category: 'akademik',
    level: 'Sekolah',
    description: '',
    achievement_date: new Date().toISOString().split('T')[0]
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setFileError('');
    setSelectedFile(null);

    if (!file) return;

    // Validasi tipe file
    if (file.type !== 'application/pdf') {
      setFileError('Hanya file PDF yang diperbolehkan');
      return;
    }

    // Validasi ukuran (max 2MB)
    if (file.size > MAX_FILE_SIZE) {
      setFileError(`Ukuran file maksimal 2 MB. File Anda: ${(file.size / 1024 / 1024).toFixed(2)} MB`);
      return;
    }

    setSelectedFile(file);
  };

  const removeFile = () => {
    setSelectedFile(null);
    setFileError('');
  };

  const uploadFile = async (file: File): Promise<string | null> => {
    setUploading(true);
    setUploadProgress(0);

    try {
      // Generate nama file unik
      const fileExt = file.name.split('.').pop();
      const fileName = `${studentId}_${Date.now()}.${fileExt}`;
      const filePath = `${fileName}`;

      // Upload ke Supabase Storage
      const { error } = await supabase.storage
  .from('certificates')
  .upload(filePath, file, {
    cacheControl: '3600',
    upsert: false
  });

      if (error) throw error;

      // Dapatkan public URL
      const { data: urlData } = supabase.storage
        .from('certificates')
        .getPublicUrl(filePath);

      return urlData.publicUrl;
    } catch (err: any) {
      throw new Error(err.message || 'Gagal upload file');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return onError('Judul prestasi wajib diisi');

    setSubmitting(true);
    try {
      let evidenceUrl = null;
      let evidenceFilename = null;

      // Upload file jika ada
      if (selectedFile) {
        evidenceUrl = await uploadFile(selectedFile);
        evidenceFilename = selectedFile.name;
      }

      const { error } = await supabase.from('student_achievements').insert([{
        ...form,
        student_id: studentId,
        evidence_url: evidenceUrl,
        evidence_filename: evidenceFilename,
        status: 'pending'
      }]);

      if (error) throw error;
      onSuccess();
    } catch (err: any) {
      onError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full my-8">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-600" />
            Tambah Prestasi Baru
          </h2>
          <button onClick={onClose} className="p-1 hover:bg-muted rounded-lg"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          <div>
            <Label>Judul Prestasi *</Label>
            <Input
              value={form.title}
              onChange={e => setForm({ ...form, title: e.target.value })}
              placeholder="Contoh: Juara 1 Olimpiade Matematika"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Kategori</Label>
              <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-lg border px-3 py-2 text-sm">
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <Label>Tingkat</Label>
              <select value={form.level} onChange={e => setForm({ ...form, level: e.target.value })}
                className="w-full rounded-lg border px-3 py-2 text-sm">
                {LEVELS.map(l => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>
          </div>

          <div>
            <Label>Tanggal Prestasi</Label>
            <Input type="date" value={form.achievement_date}
              onChange={e => setForm({ ...form, achievement_date: e.target.value })} />
          </div>

          <div>
            <Label>Deskripsi (Opsional)</Label>
            <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}
              rows={3} className="w-full rounded-lg border px-3 py-2 text-sm"
              placeholder="Deskripsi singkat tentang prestasi..." />
          </div>

          {/* Upload Sertifikat */}
          <div>
            <Label>Upload Sertifikat (PDF, Max 2 MB)</Label>
            <div className="mt-2">
              {!selectedFile ? (
                <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50 transition-colors">
                  <div className="flex flex-col items-center justify-center pt-5 pb-6">
                    <Upload className="w-8 h-8 text-slate-400 mb-2" />
                    <p className="text-sm text-slate-500">
                      <span className="font-semibold">Klik untuk upload</span> atau drag & drop
                    </p>
                    <p className="text-xs text-slate-400 mt-1">PDF only • Max 2 MB</p>
                  </div>
                  <input
                    type="file"
                    className="hidden"
                    accept="application/pdf"
                    onChange={handleFileChange}
                  />
                </label>
              ) : (
                <div className="flex items-center gap-3 p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
                  <FileText className="w-8 h-8 text-red-600 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{selectedFile.name}</p>
                    <p className="text-xs text-slate-500">{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</p>
                  </div>
                  <button type="button" onClick={removeFile} className="text-red-600 hover:text-red-800">
                    <X className="w-5 h-5" />
                  </button>
                </div>
              )}

              {fileError && (
                <p className="text-xs text-red-600 mt-2 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> {fileError}
                </p>
              )}

              {uploading && (
                <div className="mt-2">
                  <div className="flex items-center justify-between text-xs text-slate-600 mb-1">
                    <span>Uploading...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="w-full bg-slate-200 rounded-full h-2">
                    <div className="bg-emerald-600 h-2 rounded-full transition-all" style={{ width: `${uploadProgress}%` }} />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-sm text-amber-800">
            <strong>📌 Informasi:</strong>
            <ul className="list-disc list-inside mt-1 space-y-0.5 text-xs">
              <li>Format file: <strong>PDF only</strong></li>
              <li>Ukuran maksimal: <strong>2 MB</strong></li>
              <li>Prestasi akan diverifikasi oleh admin/waka kesiswaan</li>
            </ul>
          </div>

          <div className="flex gap-2 pt-2 border-t">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">Batal</Button>
            <Button type="submit" disabled={submitting || uploading} className="flex-1">
              {submitting || uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Upload Prestasi'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}