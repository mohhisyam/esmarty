import { useState, useEffect } from 'react';
import {
  Search,
  Plus,
  Edit,
  Trash2,
  Download,
  X,
  Loader2,
  User,
  AlertCircle,
  CheckCircle2,
  Image as ImageIcon
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import type { Database } from '@/types/database';

type Student = Database['public']['Tables']['students']['Row'];
type Class = Database['public']['Tables']['classes']['Row'];

const GENDER_LABELS = { L: 'Laki-laki', P: 'Perempuan' };
const STATUS_LABELS: Record<string, string> = {
  aktif: 'Aktif',
  lulus: 'Lulus',
  pindah: 'Pindah',
  dropped_out: 'Drop Out',
  nonaktif: 'Nonaktif'
};
const STATUS_COLORS: Record<string, string> = {
  aktif: 'bg-emerald-100 text-emerald-700',
  lulus: 'bg-blue-100 text-blue-700',
  pindah: 'bg-amber-100 text-amber-700',
  dropped_out: 'bg-red-100 text-red-700',
  nonaktif: 'bg-gray-100 text-gray-700'
};

export function StudentsPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterClass, setFilterClass] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [studentsRes, classesRes] = await Promise.all([
        supabase.from('students').select('*').order('full_name'),
        supabase.from('classes').select('*').order('code')
      ]);

      if (studentsRes.error) throw studentsRes.error;
      if (classesRes.error) throw classesRes.error;

      setStudents(studentsRes.data || []);
      setClasses(classesRes.data || []);
    } catch (err: any) {
      showToast('error', `Gagal memuat data: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  function showToast(type: 'success' | 'error', message: string) {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3000);
  }

  const filteredStudents = students.filter((s) => {
    const matchSearch =
      !search ||
      s.full_name.toLowerCase().includes(search.toLowerCase()) ||
      s.nis.toLowerCase().includes(search.toLowerCase()) ||
      (s.nisn?.toLowerCase().includes(search.toLowerCase()) ?? false);
    const matchClass = !filterClass || s.class_id === filterClass;
    const matchStatus = !filterStatus || s.status === filterStatus;
    return matchSearch && matchClass && matchStatus;
  });

  function getClassName(classId: string) {
    return classes.find((c) => c.id === classId)?.name || '-';
  }

  async function handleDelete(id: string) {
    if (!confirm('Yakin ingin menghapus siswa ini?')) return;
    setDeletingId(id);
    try {
      const { error } = await supabase.from('students').delete().eq('id', id);
      if (error) throw error;
      setStudents((prev) => prev.filter((s) => s.id !== id));
      showToast('success', 'Siswa berhasil dihapus');
    } catch (err: any) {
      showToast('error', `Gagal menghapus: ${err.message}`);
    } finally {
      setDeletingId(null);
    }
  }

  function handleExport() {
    const data = filteredStudents.map((s) => ({
      NIS: s.nis,
      NISN: s.nisn || '-',
      Nama: s.full_name,
      'Jenis Kelamin': GENDER_LABELS[s.gender] || s.gender,
      Kelas: getClassName(s.class_id),
      'Tahun Masuk': s.enrollment_year,
      'No. HP Orang Tua': s.parent_phone || '-',
      Status: STATUS_LABELS[s.status] || s.status
    }));

    const headers = Object.keys(data[0] || {});
    const csv = [
      headers.join(','),
      ...data.map((row) => headers.map((h) => `"${(row as any)[h] || ''}"`).join(','))
    ].join('\n');

    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `data-siswa-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('success', 'Data berhasil diexport');
  }

  function handleFormSuccess() {
    setShowForm(false);
    setEditingStudent(null);
    loadData();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Data Siswa</h1>
          <p className="text-muted-foreground">Kelola data siswa SMA Dr. Musta'in Romly</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleExport}>
            <Download className="w-4 h-4" />
            Export
          </Button>
          <Button onClick={() => { setEditingStudent(null); setShowForm(true); }}>
            <Plus className="w-4 h-4" />
            Tambah Siswa
          </Button>
        </div>
      </div>

      {toast && (
        <div
          className={cn(
            'fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg animate-fade-in',
            toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'
          )}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5" />
          ) : (
            <AlertCircle className="w-5 h-5" />
          )}
          <span className="text-sm font-medium">{toast.message}</span>
        </div>
      )}

      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Cari nama, NIS, atau NISN..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <select
              value={filterClass}
              onChange={(e) => setFilterClass(e.target.value)}
              className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">Semua Kelas</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">Semua Status</option>
              {Object.entries(STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
                <User className="w-8 h-8 text-muted-foreground" />
              </div>
              <h3 className="font-semibold mb-1">Tidak ada data siswa</h3>
              <p className="text-sm text-muted-foreground mb-4">
                {search || filterClass || filterStatus
                  ? 'Tidak ada siswa yang cocok dengan filter'
                  : 'Mulai dengan menambahkan siswa pertama'}
              </p>
              {!search && !filterClass && !filterStatus && (
                <Button onClick={() => { setEditingStudent(null); setShowForm(true); }}>
                  <Plus className="w-4 h-4" />
                  Tambah Siswa
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">SISWA</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">NIS / NISN</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">KELAS</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">JK</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">TAHUN MASUK</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">STATUS</th>
                    <th className="text-right px-4 py-3 text-xs font-medium text-muted-foreground">AKSI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredStudents.map((s) => (
                    <tr key={s.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-emerald-100 flex items-center justify-center overflow-hidden flex-shrink-0">
                            {s.photo_url ? (
                              <img src={s.photo_url} alt={s.full_name} className="w-full h-full object-cover" />
                            ) : (
                              <span className="text-emerald-700 font-semibold text-sm">
                                {s.full_name.split(' ').map(n => n[0]).slice(0, 2).join('')}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-sm truncate">{s.full_name}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-sm">{s.nis}</p>
                        <p className="text-xs text-muted-foreground">{s.nisn || '-'}</p>
                      </td>
                      <td className="px-4 py-3 text-sm">{getClassName(s.class_id)}</td>
                      <td className="px-4 py-3 text-sm">{GENDER_LABELS[s.gender] || '-'}</td>
                      <td className="px-4 py-3 text-sm">{s.enrollment_year}</td>
                      <td className="px-4 py-3">
                        <span className={cn('inline-flex px-2 py-1 rounded-md text-xs font-medium', STATUS_COLORS[s.status])}>
                          {STATUS_LABELS[s.status] || s.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => { setEditingStudent(s); setShowForm(true); }}
                            title="Edit"
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(s.id)}
                            disabled={deletingId === s.id}
                            title="Hapus"
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          >
                            {deletingId === s.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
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
        <StudentForm
          student={editingStudent}
          classes={classes}
          onClose={() => { setShowForm(false); setEditingStudent(null); }}
          onSuccess={handleFormSuccess}
          onError={(msg) => showToast('error', msg)}
        />
      )}
    </div>
  );
}

interface StudentFormProps {
  student: Student | null;
  classes: Class[];
  onClose: () => void;
  onSuccess: () => void;
  onError: (msg: string) => void;
}

function StudentForm({ student, classes, onClose, onSuccess, onError }: StudentFormProps) {
  const [submitting, setSubmitting] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(student?.photo_url || null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  const [form, setForm] = useState({
    nis: student?.nis || '',
    nisn: student?.nisn || '',
    full_name: student?.full_name || '',
    gender: student?.gender || 'L',
    class_id: student?.class_id || (classes[0]?.id || ''),
    enrollment_year: student?.enrollment_year || new Date().getFullYear(),
    parent_phone: student?.parent_phone || '',
    parent_email: student?.parent_email || '',
    address: student?.address || '',
    birth_date: student?.birth_date || '',
    status: student?.status || 'aktif'
  });

  const isEdit = !!student;

  function handleChange(field: string, value: any) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onError('File harus berupa gambar');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      onError('Ukuran foto maksimal 2MB');
      return;
    }
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!form.nis || !form.full_name || !form.class_id) {
      onError('NIS, Nama, dan Kelas wajib diisi');
      return;
    }

    setSubmitting(true);
    try {
      let photo_url = student?.photo_url || null;

      if (photoFile) {
        const fileExt = photoFile.name.split('.').pop();
        const fileName = `${student?.id || crypto.randomUUID()}/${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage
          .from('student-photos')
          .upload(fileName, photoFile, { upsert: true });
        if (uploadError) throw uploadError;

        const { data: urlData } = supabase.storage
          .from('student-photos')
          .getPublicUrl(fileName);
        photo_url = urlData.publicUrl;
      }

      const payload = {
        ...form,
        nisn: form.nisn || null,
        photo_url,
        parent_phone: form.parent_phone || null,
        parent_email: form.parent_email || null,
        address: form.address || null,
        birth_date: form.birth_date || null,
        enrollment_year: Number(form.enrollment_year)
      };

      if (isEdit) {
        const { error } = await supabase
          .from('students')
          .update(payload)
          .eq('id', student!.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('students')
          .insert([payload]);
        if (error) throw error;
      }

      onSuccess();
    } catch (err: any) {
      onError(err.message || 'Gagal menyimpan data');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full my-8 animate-fade-in">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-lg font-semibold">
            {isEdit ? 'Edit Siswa' : 'Tambah Siswa Baru'}
          </h2>
          <button onClick={onClose} className="p-1 hover:bg-muted rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center overflow-hidden flex-shrink-0">
              {photoPreview ? (
                <img src={photoPreview} alt="Preview" className="w-full h-full object-cover" />
              ) : (
                <ImageIcon className="w-8 h-8 text-muted-foreground" />
              )}
            </div>
            <div>
              <Label htmlFor="photo">Foto Siswa</Label>
              <Input
                id="photo"
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="mt-1"
              />
              <p className="text-xs text-muted-foreground mt-1">Maks 2MB (JPG, PNG)</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="nis">NIS *</Label>
              <Input
                id="nis"
                value={form.nis}
                onChange={(e) => handleChange('nis', e.target.value)}
                required
                disabled={isEdit}
              />
            </div>
            <div>
              <Label htmlFor="nisn">NISN</Label>
              <Input
                id="nisn"
                value={form.nisn}
                onChange={(e) => handleChange('nisn', e.target.value)}
                placeholder="10 digit"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="full_name">Nama Lengkap *</Label>
            <Input
              id="full_name"
              value={form.full_name}
              onChange={(e) => handleChange('full_name', e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="gender">Jenis Kelamin</Label>
              <select
                id="gender"
                value={form.gender}
                onChange={(e) => handleChange('gender', e.target.value)}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </div>
            <div>
              <Label htmlFor="class_id">Kelas *</Label>
              <select
                id="class_id"
                value={form.class_id}
                onChange={(e) => handleChange('class_id', e.target.value)}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                required
              >
                <option value="">Pilih Kelas</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="enrollment_year">Tahun Masuk</Label>
              <Input
                id="enrollment_year"
                type="number"
                value={form.enrollment_year}
                onChange={(e) => handleChange('enrollment_year', e.target.value)}
                min="2000"
                max="2100"
              />
            </div>
            <div>
              <Label htmlFor="birth_date">Tanggal Lahir</Label>
              <Input
                id="birth_date"
                type="date"
                value={form.birth_date}
                onChange={(e) => handleChange('birth_date', e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="parent_phone">No. HP Orang Tua</Label>
              <Input
                id="parent_phone"
                value={form.parent_phone}
                onChange={(e) => handleChange('parent_phone', e.target.value)}
                placeholder="08xxxxxxxxxx"
              />
            </div>
            <div>
              <Label htmlFor="parent_email">Email Orang Tua</Label>
              <Input
                id="parent_email"
                type="email"
                value={form.parent_email}
                onChange={(e) => handleChange('parent_email', e.target.value)}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="address">Alamat</Label>
            <textarea
              id="address"
              value={form.address}
              onChange={(e) => handleChange('address', e.target.value)}
              rows={2}
              className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            />
          </div>

          <div>
            <Label htmlFor="status">Status</Label>
            <select
              id="status"
              value={form.status}
              onChange={(e) => handleChange('status', e.target.value)}
              className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            >
              {Object.entries(STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>

          <div className="flex gap-2 pt-4 border-t">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">
              Batal
            </Button>
            <Button type="submit" disabled={submitting} className="flex-1">
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Menyimpan...
                </>
              ) : (
                isEdit ? 'Simpan Perubahan' : 'Tambah Siswa'
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}