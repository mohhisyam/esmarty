import { useState, useEffect } from 'react';
import {
  Trophy,
  Calendar,
  Upload,
  Plus,
  Edit,
  Trash2,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  FileText,
  Users,
  TrendingUp,
  Award,
  Clock,
  MapPin,
  Filter,
  Search
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import type { Database } from '@/types/database';

type Student = Database['public']['Tables']['students']['Row'];
type Achievement = Database['public']['Tables']['achievements']['Row'];
type StudentActivity = Database['public']['Tables']['student_activities']['Row'];

const CATEGORY_LABELS: Record<string, string> = {
  akademik: 'Akademik',
  non_akademik: 'Non-Akademik',
  olahraga: 'Olahraga',
  seni: 'Seni',
  teknologi: 'Teknologi',
  lainnya: 'Lainnya'
};

const LEVEL_LABELS: Record<string, string> = {
  sekolah: 'Sekolah',
  kecamatan: 'Kecamatan',
  kabupaten: 'Kabupaten',
  provinsi: 'Provinsi',
  nasional: 'Nasional',
  internasional: 'Internasional'
};

const ACTIVITY_TYPE_LABELS: Record<string, string> = {
  ekskul: 'Ekstrakurikuler',
  lomba: 'Lomba',
  seminar: 'Seminar',
  bakti_sosial: 'Bakti Sosial',
  study_tour: 'Study Tour',
  lainnya: 'Lainnya'
};

const STATUS_LABELS: Record<string, string> = {
  terjadwal: 'Terjadwal',
  berlangsung: 'Berlangsung',
  selesai: 'Selesai',
  dibatalkan: 'Dibatalkan'
};

export function WakaKesiswaanDashboard() {
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState<'achievements' | 'activities'>('achievements');
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [activities, setActivities] = useState<StudentActivity[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAchievementForm, setShowAchievementForm] = useState(false);
  const [showActivityForm, setShowActivityForm] = useState(false);
  const [editingAchievement, setEditingAchievement] = useState<Achievement | null>(null);
  const [editingActivity, setEditingActivity] = useState<StudentActivity | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterActivityType, setFilterActivityType] = useState('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  function showToast(type: 'success' | 'error', message: string) {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3000);
  }

  async function loadData() {
    setLoading(true);
    try {
      const [achievementsRes, activitiesRes, studentsRes] = await Promise.all([
        supabase.from('achievements').select('*, students(full_name, nis, photo_url)').order('date', { ascending: false }),
        supabase.from('student_activities').select('*').order('date', { ascending: false }),
        supabase.from('students').select('*').eq('status', 'aktif').order('full_name')
      ]);

      if (achievementsRes.error) throw achievementsRes.error;
      if (activitiesRes.error) throw activitiesRes.error;
      if (studentsRes.error) throw studentsRes.error;

      setAchievements(achievementsRes.data || []);
      setActivities(activitiesRes.data || []);
      setStudents(studentsRes.data || []);
    } catch (err: any) {
      showToast('error', `Gagal memuat data: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  // Statistics
  const totalAchievements = achievements.length;
  const totalActivities = activities.length;
  const thisMonthAchievements = achievements.filter(a => {
    const date = new Date(a.date);
    const now = new Date();
    return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
  }).length;
  const upcomingActivities = activities.filter(a => {
    const date = new Date(a.date);
    const now = new Date();
    return date >= now;
  }).length;

  // Filter achievements
  const filteredAchievements = achievements.filter(a => {
    const studentName = (a as any).students?.full_name || '';
    const matchSearch = !searchTerm || 
      studentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.title.toLowerCase().includes(searchTerm.toLowerCase());
    const matchCategory = !filterCategory || a.category === filterCategory;
    return matchSearch && matchCategory;
  });

  // Filter activities
  const filteredActivities = activities.filter(a => {
    const matchSearch = !searchTerm || 
      a.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (a.description?.toLowerCase().includes(searchTerm.toLowerCase()) ?? false);
    const matchType = !filterActivityType || a.activity_type === filterActivityType;
    return matchSearch && matchType;
  });

  async function handleDeleteAchievement(id: string) {
    if (!confirm('Hapus prestasi ini?')) return;
    try {
      const { error } = await supabase.from('achievements').delete().eq('id', id);
      if (error) throw error;
      showToast('success', 'Prestasi berhasil dihapus');
      loadData();
    } catch (err: any) {
      showToast('error', err.message);
    }
  }

  async function handleDeleteActivity(id: string) {
    if (!confirm('Hapus kegiatan ini?')) return;
    try {
      const { error } = await supabase.from('student_activities').delete().eq('id', id);
      if (error) throw error;
      showToast('success', 'Kegiatan berhasil dihapus');
      loadData();
    } catch (err: any) {
      showToast('error', err.message);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Dashboard Waka Kesiswaan</h1>
          <p className="text-muted-foreground">Kelola prestasi dan kegiatan siswa</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant={activeTab === 'achievements' ? 'default' : 'outline'}
            onClick={() => setActiveTab('achievements')}
          >
            <Trophy className="w-4 h-4" />
            Prestasi
          </Button>
          <Button
            variant={activeTab === 'activities' ? 'default' : 'outline'}
            onClick={() => setActiveTab('activities')}
          >
            <Calendar className="w-4 h-4" />
            Kegiatan
          </Button>
        </div>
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

      {/* Statistics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard label="Total Prestasi" value={totalAchievements} icon={Trophy} color="amber" />
        <StatCard label="Prestasi Bulan Ini" value={thisMonthAchievements} icon={TrendingUp} color="emerald" />
        <StatCard label="Total Kegiatan" value={totalActivities} icon={Calendar} color="blue" />
        <StatCard label="Kegiatan Mendatang" value={upcomingActivities} icon={Clock} color="purple" />
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
        </div>
      ) : activeTab === 'achievements' ? (
        <AchievementsTab
          achievements={filteredAchievements}
          students={students}
          searchTerm={searchTerm}
          filterCategory={filterCategory}
          onSearchChange={setSearchTerm}
          onFilterChange={setFilterCategory}
          onAdd={() => { setEditingAchievement(null); setShowAchievementForm(true); }}
          onEdit={(a) => { setEditingAchievement(a); setShowAchievementForm(true); }}
          onDelete={handleDeleteAchievement}
        />
      ) : (
        <ActivitiesTab
          activities={filteredActivities}
          searchTerm={searchTerm}
          filterActivityType={filterActivityType}
          onSearchChange={setSearchTerm}
          onFilterChange={setFilterActivityType}
          onAdd={() => { setEditingActivity(null); setShowActivityForm(true); }}
          onEdit={(a) => { setEditingActivity(a); setShowActivityForm(true); }}
          onDelete={handleDeleteActivity}
        />
      )}

      {/* Forms */}
      {showAchievementForm && (
        <AchievementForm
          achievement={editingAchievement}
          students={students}
          onClose={() => { setShowAchievementForm(false); setEditingAchievement(null); }}
          onSuccess={() => { setShowAchievementForm(false); setEditingAchievement(null); loadData(); }}
          onError={(m) => showToast('error', m)}
        />
      )}

      {showActivityForm && (
        <ActivityForm
          activity={editingActivity}
          onClose={() => { setShowActivityForm(false); setEditingActivity(null); }}
          onSuccess={() => { setShowActivityForm(false); setEditingActivity(null); loadData(); }}
          onError={(m) => showToast('error', m)}
        />
      )}
    </div>
  );
}

// ============ STAT CARD ============
function StatCard({ label, value, icon: Icon, color }: {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  color: 'emerald' | 'blue' | 'amber' | 'purple';
}) {
  const colorClasses = {
    emerald: 'bg-emerald-100 text-emerald-600',
    blue: 'bg-blue-100 text-blue-600',
    amber: 'bg-amber-100 text-amber-600',
    purple: 'bg-purple-100 text-purple-600'
  };

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center', colorClasses[color])}>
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

// ============ ACHIEVEMENTS TAB ============
function AchievementsTab({ achievements, students, searchTerm, filterCategory, onSearchChange, onFilterChange, onAdd, onEdit, onDelete }: any) {
  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Cari nama siswa atau judul prestasi..."
                value={searchTerm}
                onChange={(e) => onSearchChange(e.target.value)}
                className="pl-10"
              />
            </div>
            <select
              value={filterCategory}
              onChange={(e) => onFilterChange(e.target.value)}
              className="flex h-10 w-full sm:w-48 rounded-lg border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">Semua Kategori</option>
              {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
            <Button onClick={onAdd}>
              <Plus className="w-4 h-4" />
              Tambah Prestasi
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* List */}
      {achievements.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
              <Trophy className="w-8 h-8 text-muted-foreground" />
            </div>
            <h3 className="font-semibold mb-1">Belum ada prestasi</h3>
            <p className="text-sm text-muted-foreground mb-4">Mulai dengan menambahkan prestasi siswa pertama</p>
            <Button onClick={onAdd}>
              <Plus className="w-4 h-4" />
              Tambah Prestasi
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {achievements.map((a: Achievement) => (
            <Card key={a.id}>
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-lg bg-amber-100 flex items-center justify-center flex-shrink-0">
                    <Award className="w-6 h-6 text-amber-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold truncate">{a.title}</h3>
                    <p className="text-sm text-muted-foreground">
                      {(a as any).students?.full_name || 'Siswa'} • {(a as any).students?.nis || '-'}
                    </p>
                    <div className="flex flex-wrap gap-2 mt-2">
                      <span className="inline-flex px-2 py-1 rounded-md text-xs font-medium bg-emerald-100 text-emerald-700">
                        {CATEGORY_LABELS[a.category] || a.category}
                      </span>
                      <span className="inline-flex px-2 py-1 rounded-md text-xs font-medium bg-blue-100 text-blue-700">
                        {LEVEL_LABELS[a.level] || a.level}
                      </span>
                      <span className="inline-flex px-2 py-1 rounded-md text-xs font-medium bg-muted">
                        {new Date(a.date).toLocaleDateString('id-ID')}
                      </span>
                    </div>
                    {a.certificate_url && (
                      <a
                        href={a.certificate_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-emerald-600 hover:underline mt-2"
                      >
                        <FileText className="w-3 h-3" />
                        Lihat Sertifikat
                      </a>
                    )}
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" onClick={() => onEdit(a)}>
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => onDelete(a.id)} className="text-red-600">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ============ ACTIVITIES TAB ============
function ActivitiesTab({ activities, searchTerm, filterActivityType, onSearchChange, onFilterChange, onAdd, onEdit, onDelete }: any) {
  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Cari judul kegiatan..."
                value={searchTerm}
                onChange={(e) => onSearchChange(e.target.value)}
                className="pl-10"
              />
            </div>
            <select
              value={filterActivityType}
              onChange={(e) => onFilterChange(e.target.value)}
              className="flex h-10 w-full sm:w-48 rounded-lg border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">Semua Jenis</option>
              {Object.entries(ACTIVITY_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
            <Button onClick={onAdd}>
              <Plus className="w-4 h-4" />
              Tambah Kegiatan
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* List */}
      {activities.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
              <Calendar className="w-8 h-8 text-muted-foreground" />
            </div>
            <h3 className="font-semibold mb-1">Belum ada kegiatan</h3>
            <p className="text-sm text-muted-foreground mb-4">Mulai dengan menambahkan kegiatan pertama</p>
            <Button onClick={onAdd}>
              <Plus className="w-4 h-4" />
              Tambah Kegiatan
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {activities.map((a: StudentActivity) => (
            <Card key={a.id}>
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0">
                    <Calendar className="w-6 h-6 text-blue-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-semibold">{a.title}</h3>
                        {a.description && (
                          <p className="text-sm text-muted-foreground mt-1">{a.description}</p>
                        )}
                      </div>
                      <div className="flex gap-1 flex-shrink-0">
                        <Button variant="ghost" size="icon" onClick={() => onEdit(a)}>
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => onDelete(a.id)} className="text-red-600">
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-3 mt-2 text-sm text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {new Date(a.date).toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                      </span>
                      {a.start_time && a.end_time && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {a.start_time} - {a.end_time}
                        </span>
                      )}
                      {a.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {a.location}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2 mt-2">
                      <span className="inline-flex px-2 py-1 rounded-md text-xs font-medium bg-purple-100 text-purple-700">
                        {ACTIVITY_TYPE_LABELS[a.activity_type] || a.activity_type}
                      </span>
                      <span className={cn(
                        'inline-flex px-2 py-1 rounded-md text-xs font-medium',
                        a.status === 'terjadwal' ? 'bg-blue-100 text-blue-700' :
                        a.status === 'berlangsung' ? 'bg-emerald-100 text-emerald-700' :
                        a.status === 'selesai' ? 'bg-gray-100 text-gray-700' :
                        'bg-red-100 text-red-700'
                      )}>
                        {STATUS_LABELS[a.status] || a.status}
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ============ ACHIEVEMENT FORM ============
function AchievementForm({ achievement, students, onClose, onSuccess, onError }: any) {
  const [submitting, setSubmitting] = useState(false);
  const [certificateFile, setCertificateFile] = useState<File | null>(null);
  const [certificatePreview, setCertificatePreview] = useState<string | null>(achievement?.certificate_url || null);

  const [form, setForm] = useState({
    student_id: achievement?.student_id || '',
    title: achievement?.title || '',
    description: achievement?.description || '',
    category: achievement?.category || 'akademik',
    level: achievement?.level || 'sekolah',
    date: achievement?.date || new Date().toISOString().split('T')[0],
    organizer: achievement?.organizer || ''
  });

  const isEdit = !!achievement;

  function handleChange(field: string, value: any) {
    setForm((prev: any) => ({ ...prev, [field]: value }));
  }

  function handleCertificateChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      onError('File harus berupa gambar atau PDF');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      onError('Ukuran file maksimal 5MB');
      return;
    }
    setCertificateFile(file);
    if (file.type.startsWith('image/')) {
      setCertificatePreview(URL.createObjectURL(file));
    } else {
      setCertificatePreview(null);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.student_id || !form.title || !form.date) {
      onError('Siswa, Judul, dan Tanggal wajib diisi');
      return;
    }

    setSubmitting(true);
    try {
      let certificate_url = achievement?.certificate_url || null;

      if (certificateFile) {
        const fileExt = certificateFile.name.split('.').pop();
        const fileName = `${achievement?.id || crypto.randomUUID()}/${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage
          .from('certificates')
          .upload(fileName, certificateFile, { upsert: true });
        if (uploadError) throw uploadError;

        const { data: urlData } = supabase.storage
          .from('certificates')
          .getPublicUrl(fileName);
        certificate_url = urlData.publicUrl;
      }

      const payload = {
        ...form,
        certificate_url,
        description: form.description || null,
        organizer: form.organizer || null
      };

      if (isEdit) {
        const { error } = await supabase.from('achievements').update(payload).eq('id', achievement.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('achievements').insert([payload]);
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
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full my-8 animate-fade-in">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-lg font-semibold">{isEdit ? 'Edit Prestasi' : 'Tambah Prestasi'}</h2>
          <button onClick={onClose} className="p-1 hover:bg-muted rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          <div>
            <Label>Siswa *</Label>
            <select
              value={form.student_id}
              onChange={(e) => handleChange('student_id', e.target.value)}
              className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              required
            >
              <option value="">Pilih Siswa</option>
              {students.map((s: Student) => (
                <option key={s.id} value={s.id}>{s.full_name} ({s.nis})</option>
              ))}
            </select>
          </div>

          <div>
            <Label>Judul Prestasi *</Label>
            <Input
              value={form.title}
              onChange={(e) => handleChange('title', e.target.value)}
              placeholder="Contoh: Juara 1 Olimpiade Matematika"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Kategori</Label>
              <select
                value={form.category}
                onChange={(e) => handleChange('category', e.target.value)}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
            <div>
              <Label>Tingkat</Label>
              <select
                value={form.level}
                onChange={(e) => handleChange('level', e.target.value)}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              >
                {Object.entries(LEVEL_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <Label>Tanggal *</Label>
            <Input
              type="date"
              value={form.date}
              onChange={(e) => handleChange('date', e.target.value)}
              required
            />
          </div>

          <div>
            <Label>Penyelenggara</Label>
            <Input
              value={form.organizer}
              onChange={(e) => handleChange('organizer', e.target.value)}
              placeholder="Contoh: Dinas Pendidikan"
            />
          </div>

          <div>
            <Label>Deskripsi</Label>
            <textarea
              value={form.description}
              onChange={(e) => handleChange('description', e.target.value)}
              rows={3}
              className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            />
          </div>

          <div>
            <Label>Sertifikat (Gambar/PDF, maks 5MB)</Label>
            <Input
              type="file"
              accept="image/*,application/pdf"
              onChange={handleCertificateChange}
              className="mt-1"
            />
            {certificatePreview && (
              <div className="mt-2">
                <img src={certificatePreview} alt="Preview" className="max-w-full h-auto rounded-lg border" />
              </div>
            )}
            {achievement?.certificate_url && !certificatePreview && (
              <p className="text-xs text-muted-foreground mt-1">
                Sertifikat saat ini: <a href={achievement.certificate_url} target="_blank" rel="noopener noreferrer" className="text-emerald-600 hover:underline">Lihat</a>
              </p>
            )}
          </div>

          <div className="flex gap-2 pt-4 border-t">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">Batal</Button>
            <Button type="submit" disabled={submitting} className="flex-1">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : isEdit ? 'Simpan Perubahan' : 'Tambah Prestasi'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============ ACTIVITY FORM ============
function ActivityForm({ activity, onClose, onSuccess, onError }: any) {
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    title: activity?.title || '',
    description: activity?.description || '',
    activity_type: activity?.activity_type || 'ekskul',
    date: activity?.date || new Date().toISOString().split('T')[0],
    start_time: activity?.start_time || '',
    end_time: activity?.end_time || '',
    location: activity?.location || '',
    participants: activity?.participants || '',
    status: activity?.status || 'terjadwal'
  });

  const isEdit = !!activity;

  function handleChange(field: string, value: any) {
    setForm((prev: any) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title || !form.date) {
      onError('Judul dan Tanggal wajib diisi');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...form,
        description: form.description || null,
        start_time: form.start_time || null,
        end_time: form.end_time || null,
        location: form.location || null,
        participants: form.participants || null
      };

      if (isEdit) {
        const { error } = await supabase.from('student_activities').update(payload).eq('id', activity.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('student_activities').insert([payload]);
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
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full my-8 animate-fade-in">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-lg font-semibold">{isEdit ? 'Edit Kegiatan' : 'Tambah Kegiatan'}</h2>
          <button onClick={onClose} className="p-1 hover:bg-muted rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          <div>
            <Label>Judul Kegiatan *</Label>
            <Input
              value={form.title}
              onChange={(e) => handleChange('title', e.target.value)}
              placeholder="Contoh: Lomba Debat Bahasa Inggris"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Jenis Kegiatan</Label>
              <select
                value={form.activity_type}
                onChange={(e) => handleChange('activity_type', e.target.value)}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              >
                {Object.entries(ACTIVITY_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
            <div>
              <Label>Status</Label>
              <select
                value={form.status}
                onChange={(e) => handleChange('status', e.target.value)}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              >
                {Object.entries(STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <Label>Tanggal *</Label>
            <Input
              type="date"
              value={form.date}
              onChange={(e) => handleChange('date', e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Jam Mulai</Label>
              <Input
                type="time"
                value={form.start_time}
                onChange={(e) => handleChange('start_time', e.target.value)}
              />
            </div>
            <div>
              <Label>Jam Selesai</Label>
              <Input
                type="time"
                value={form.end_time}
                onChange={(e) => handleChange('end_time', e.target.value)}
              />
            </div>
          </div>

          <div>
            <Label>Lokasi</Label>
            <Input
              value={form.location}
              onChange={(e) => handleChange('location', e.target.value)}
              placeholder="Contoh: Aula Sekolah"
            />
          </div>

          <div>
            <Label>Peserta</Label>
            <Input
              value={form.participants}
              onChange={(e) => handleChange('participants', e.target.value)}
              placeholder="Contoh: Kelas 10, 11, 12"
            />
          </div>

          <div>
            <Label>Deskripsi</Label>
            <textarea
              value={form.description}
              onChange={(e) => handleChange('description', e.target.value)}
              rows={3}
              className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            />
          </div>

          <div className="flex gap-2 pt-4 border-t">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">Batal</Button>
            <Button type="submit" disabled={submitting} className="flex-1">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : isEdit ? 'Simpan Perubahan' : 'Tambah Kegiatan'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}