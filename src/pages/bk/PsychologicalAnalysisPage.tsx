import { useState, useEffect } from 'react';
import {
  Brain,
  Plus,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Filter,
  TrendingUp,
  Users,
  BarChart3
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

export function PsychologicalAnalysisPage() {
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: string; msg: string } | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [analyses, setAnalyses] = useState<any[]>([]);
  const [filterClass, setFilterClass] = useState<string>('all');

  const notify = (type: string, msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    loadAnalyses();
  }, []);

  async function loadAnalyses() {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('psychological_analyses')
        .select('*, students(full_name, nis, classes(name))')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setAnalyses(data || []);
    } catch (err: any) {
      notify('error', err.message);
    } finally {
      setLoading(false);
    }
  }

  const filtered = analyses.filter(a =>
    filterClass === 'all' || (a.students as any)?.classes?.name === filterClass
  );

  const stats = {
    total: analyses.length,
    sehat: analyses.filter(a => a.category === 'sehat').length,
    butuh_perhatian: analyses.filter(a => a.category === 'butuh_perhatian').length,
    perlu_intervensi: analyses.filter(a => a.category === 'perlu_intervensi').length,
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
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Brain className="w-6 h-6 text-purple-600" />
            Analisis Psikologis Komprehensif
          </h1>
          <p className="text-muted-foreground">Pantau kondisi psikologis siswa secara menyeluruh</p>
        </div>
        <Button onClick={() => setShowForm(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Tambah Analisis
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Total Analisis" value={stats.total} icon={BarChart3} color="purple" />
        <StatCard label="Sehat" value={stats.sehat} icon={CheckCircle2} color="emerald" />
        <StatCard label="Butuh Perhatian" value={stats.butuh_perhatian} icon={AlertCircle} color="amber" />
        <StatCard label="Perlu Intervensi" value={stats.perlu_intervensi} icon={TrendingUp} color="red" />
      </div>

      {/* Filter */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-3 flex-wrap">
            <Filter className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-medium">Filter Kelas:</span>
            <select
              value={filterClass}
              onChange={e => setFilterClass(e.target.value)}
              className="flex h-9 rounded-lg border border-input bg-background px-3 py-1 text-sm"
            >
              <option value="all">Semua Kelas</option>
              <option value="X">Kelas X</option>
              <option value="XI">Kelas XI</option>
              <option value="XII">Kelas XII</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Content */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-purple-600" />
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Brain className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
            <h3 className="font-semibold mb-1">Belum ada data analisis</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Mulai analisis psikologis siswa untuk memantau kondisi mereka
            </p>
            <Button onClick={() => setShowForm(true)}>
              <Plus className="w-4 h-4 mr-1" /> Analisis Pertama
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map(a => (
            <Card key={a.id} className={cn(
              'border-l-4',
              a.category === 'sehat' ? 'border-l-emerald-500' :
              a.category === 'butuh_perhatian' ? 'border-l-amber-500' :
              'border-l-red-500'
            )}>
              <CardContent className="p-5">
                <div className="flex items-start gap-3 mb-3">
                  <div className="w-12 h-12 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center font-semibold flex-shrink-0">
                    {(a.students?.full_name || '?').split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold truncate">{a.students?.full_name || '-'}</h3>
                    <p className="text-xs text-muted-foreground">NIS: {a.students?.nis || '-'}</p>
                    <p className="text-xs text-purple-600">{(a.students as any)?.classes?.name || '-'}</p>
                  </div>
                  <CategoryBadge category={a.category} />
                </div>

                {a.description && (
                  <p className="text-sm text-muted-foreground mb-3 line-clamp-3">{a.description}</p>
                )}

                {a.recommendation && (
                  <div className="p-2 bg-purple-50 rounded text-xs text-purple-800 mb-3">
                    <strong>Rekomendasi:</strong> {a.recommendation}
                  </div>
                )}

                <div className="flex items-center justify-between pt-3 border-t text-xs text-muted-foreground">
                  <span>{new Date(a.created_at).toLocaleDateString('id-ID')}</span>
                  <span>Oleh: {a.analyst_name || 'BK'}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Form Modal */}
      {showForm && (
        <AnalysisForm
          onClose={() => setShowForm(false)}
          onSuccess={() => { setShowForm(false); loadAnalyses(); notify('success', 'Analisis berhasil disimpan!'); }}
          onError={(m) => notify('error', m)}
        />
      )}
    </div>
  );
}

function StatCard({ label, value, icon: Icon, color }: any) {
  const colors: Record<string, string> = {
    purple: 'bg-purple-100 text-purple-600',
    emerald: 'bg-emerald-100 text-emerald-600',
    amber: 'bg-amber-100 text-amber-600',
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

function CategoryBadge({ category }: { category: string }) {
  const styles: Record<string, string> = {
    sehat: 'bg-emerald-100 text-emerald-700',
    butuh_perhatian: 'bg-amber-100 text-amber-700',
    perlu_intervensi: 'bg-red-100 text-red-700'
  };
  const labels: Record<string, string> = {
    sehat: 'Sehat',
    butuh_perhatian: 'Butuh Perhatian',
    perlu_intervensi: 'Perlu Intervensi'
  };
  return (
    <span className={cn('text-xs px-2 py-1 rounded-full font-medium whitespace-nowrap', styles[category])}>
      {labels[category] || category}
    </span>
  );
}

function AnalysisForm({ onClose, onSuccess, onError }: any) {
  const [submitting, setSubmitting] = useState(false);
  const [students, setStudents] = useState<any[]>([]);
  const [form, setForm] = useState({
    student_id: '',
    category: 'sehat',
    description: '',
    recommendation: '',
    analyst_name: ''
  });

  useEffect(() => {
    loadStudents();
  }, []);

  async function loadStudents() {
    const { data } = await supabase
      .from('students')
      .select('id, full_name, nis, classes(name)')
      .eq('status', 'aktif')
      .order('full_name');
    setStudents(data || []);
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.student_id) return onError('Pilih siswa terlebih dahulu');
    if (!form.description.trim()) return onError('Deskripsi wajib diisi');

    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('psychological_analyses')
        .insert([{
          ...form,
          created_at: new Date().toISOString()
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
            <Brain className="w-5 h-5 text-purple-600" />
            Analisis Psikologis Baru
          </h2>
          <button onClick={onClose} className="p-1 hover:bg-muted rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          <div>
            <Label>Siswa *</Label>
            <select
              value={form.student_id}
              onChange={e => setForm({ ...form, student_id: e.target.value })}
              className="w-full rounded-lg border px-3 py-2 text-sm mt-1"
              required
            >
              <option value="">-- Pilih Siswa --</option>
              {students.map(s => (
                <option key={s.id} value={s.id}>
                  {s.full_name} ({s.nis}) - {(s as any).classes?.name || '-'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <Label>Kategori *</Label>
            <select
              value={form.category}
              onChange={e => setForm({ ...form, category: e.target.value })}
              className="w-full rounded-lg border px-3 py-2 text-sm mt-1"
            >
              <option value="sehat">🟢 Sehat</option>
              <option value="butuh_perhatian">🟡 Butuh Perhatian</option>
              <option value="perlu_intervensi">🔴 Perlu Intervensi</option>
            </select>
          </div>

          <div>
            <Label>Deskripsi Analisis *</Label>
            <textarea
              value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })}
              rows={4}
              className="w-full rounded-lg border px-3 py-2 text-sm mt-1"
              placeholder="Deskripsikan kondisi psikologis siswa..."
              required
            />
          </div>

          <div>
            <Label>Rekomendasi Tindakan</Label>
            <textarea
              value={form.recommendation}
              onChange={e => setForm({ ...form, recommendation: e.target.value })}
              rows={3}
              className="w-full rounded-lg border px-3 py-2 text-sm mt-1"
              placeholder="Rekomendasi tindak lanjut..."
            />
          </div>

          <div>
            <Label>Nama Analis (Guru BK)</Label>
            <Input
              value={form.analyst_name}
              onChange={e => setForm({ ...form, analyst_name: e.target.value })}
              placeholder="Nama guru BK yang menganalisis"
            />
          </div>

          <div className="flex gap-2 pt-2 border-t">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">Batal</Button>
            <Button type="submit" disabled={submitting} className="flex-1 bg-purple-600 hover:bg-purple-700">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Simpan Analisis'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}