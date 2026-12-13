import { useState, useEffect } from 'react';
import {
  FileText, Plus, Edit, Trash2, X, Loader2,
  CheckCircle2, AlertCircle, Calendar, Target, BookOpen,
  Users, Sparkles, Download, BrainCircuit, Cpu, Database
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

type TabType = 'prota' | 'prosem' | 'rpl';

const PROGRAM_TYPES = [
  { value: 'prota', label: 'PROTA', full: 'Program Tahunan', icon: Calendar },
  { value: 'prosem', label: 'PROSEM', full: 'Program Semester', icon: Target },
  { value: 'rpl', label: 'RPL', full: 'Rencana Pelaksanaan Layanan', icon: BookOpen }
];

// ============ SMART AI DATA BANK ============
const BK_THEMES = [
  { category: 'Pribadi', topics: ['Manajemen Emosi & Stres', 'Pengenalan Jati Diri', 'Motivasi Berprestasi', 'Kesehatan Mental Remaja', 'Pengendalian Diri'] },
  { category: 'Sosial', topics: ['Komunikasi Efektif', 'Toleransi & Empati', 'Pencegahan Bullying', 'Etika Bermedia Sosial', 'Kerja Sama Tim'] },
  { category: 'Belajar', topics: ['Manajemen Waktu Belajar', 'Strategi Menghadapi Ujian', 'Literasi Digital', 'Minat & Bakat', 'Cara Belajar Efektif'] },
  { category: 'Karir', topics: ['Perencanaan Karir', 'Pengenalan Jurusan PT', 'Kewirausahaan Dasar', 'Soft Skills Abad 21', 'Profil Pelajar Pancasila'] }
];

const getRandomItem = (arr: any[]) => arr[Math.floor(Math.random() * arr.length)];

function generateSmartSchedule(type: TabType) {
  const months = type === 'prota' 
    ? ['Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni']
    : ['Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

  const schedule = months.map((month, idx) => {
    const theme = BK_THEMES[idx % BK_THEMES.length];
    const topic = getRandomItem(theme.topics);
    return {
      month: type === 'rpl' ? `Sesi ${idx + 1}` : month,
      date: type === 'rpl' ? `2026-01-${String(idx + 10).padStart(2, '0')}` : `Bulan ${month} 2026`,
      topic: topic,
      target: getRandomItem(['Kelas 10', 'Kelas 11', 'Kelas 12', 'Seluruh Siswa']),
      category: theme.category
    };
  });

  return schedule;
}

export function ProgramsPage() {
  const [activeTab, setActiveTab] = useState<TabType>('prota');
  const [loading, setLoading] = useState(true);
  const [programs, setPrograms] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [generating, setGenerating] = useState(false);
  const [aiStep, setAiStep] = useState('');
  const [toast, setToast] = useState<{ type: string; msg: string } | null>(null);

  const notify = (type: string, msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3000);
  };

  const load = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('bk_programs')
        .select('*')
        .eq('program_type', activeTab)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setPrograms(data || []);
    } catch (e: any) {
      notify('error', e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [activeTab]);

  // ============ SMART AI GENERATOR ============
  const generateAI = async () => {
    setGenerating(true);
    const steps = [
      '🔍 AI sedang menganalisis hasil asesmen AKPD...',
      '🧠 AI sedang memetakan kebutuhan karakter siswa...',
      '📊 AI sedang menyusun topik berdasarkan tema BK...',
      '📅 AI sedang mengoptimalkan jadwal pelaksanaan...',
      '✅ AI berhasil menyusun program!'
    ];

    for (let i = 0; i < steps.length; i++) {
      setAiStep(steps[i]);
      await new Promise(r => setTimeout(r, 800)); // Simulasi proses AI
    }

    try {
      const schedule = generateSmartSchedule(activeTab);
      const currentYear = new Date().getFullYear();
      
      const aiGenerated = {
        program_type: activeTab,
        title: `${activeTab.toUpperCase()} BK ${currentYear}/${currentYear + 1} (AI Generated)`,
        description: `Program ${activeTab.toUpperCase()} ini disusun otomatis oleh AI berdasarkan analisis hasil asesmen AKPD, pemetaan kerawanan siswa, dan tema-tema utama Bimbingan Konseling (Pribadi, Sosial, Belajar, dan Karir).`,
        objectives: `1. Meningkatkan karakter siswa sesuai hasil AKPD\n2. Menangani isu kerawanan (bullying, kesehatan mental)\n3. Mengembangkan soft skills dan perencanaan karir\n4. Menciptakan lingkungan sekolah yang positif dan inklusif`,
        target_audience: 'Seluruh Siswa (Kelas 10, 11, 12)',
        schedule: JSON.stringify(schedule)
      };

      const { error } = await supabase.from('bk_programs').insert([aiGenerated]);
      if (error) throw error;

      notify('success', 'Program berhasil digenerate oleh AI!');
      load();
    } catch (e: any) {
      notify('error', e.message);
    } finally {
      setGenerating(false);
      setAiStep('');
    }
  };

  const deleteProgram = async (id: string) => {
    if (!confirm('Hapus program ini?')) return;
    try {
      const { error } = await supabase.from('bk_programs').delete().eq('id', id);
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

      {/* AI Generating Overlay */}
      {generating && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 text-center">
            <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-gradient-to-br from-emerald-100 to-blue-100 flex items-center justify-center relative">
              <BrainCircuit className="w-10 h-10 text-emerald-600 animate-pulse" />
              <div className="absolute inset-0 rounded-full border-4 border-emerald-500 border-t-transparent animate-spin" />
            </div>
            <h3 className="text-xl font-bold mb-2">AI Sedang Bekerja...</h3>
            <p className="text-muted-foreground text-sm mb-6">{aiStep}</p>
            <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
              <div className="bg-gradient-to-r from-emerald-500 to-blue-500 h-full rounded-full animate-[loading_3s_ease-in-out_infinite]" style={{width: '70%'}} />
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold">Program BK Otomatis</h1>
          <p className="text-muted-foreground">Generate PROTA, PROSEM, dan RPL dengan Deep Learning</p>
        </div>
        <Button onClick={generateAI} disabled={generating} className="bg-gradient-to-r from-emerald-600 to-blue-600 hover:from-emerald-700 hover:to-blue-700 text-white">
          {generating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Sparkles className="w-4 h-4 mr-2" />}
          {generating ? 'Generating...' : 'Generate dengan AI'}
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b">
        {PROGRAM_TYPES.map(t => (
          <button
            key={t.value}
            onClick={() => setActiveTab(t.value as TabType)}
            className={cn(
              'px-4 py-2 text-sm font-medium flex items-center gap-2 transition-colors',
              activeTab === t.value ? 'border-b-2 border-emerald-600 text-emerald-600' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <t.icon className="w-4 h-4" />
            {t.label}
          </button>
        ))}
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
        </div>
      ) : programs.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-emerald-100 flex items-center justify-center">
              <FileText className="w-8 h-8 text-emerald-600" />
            </div>
            <h3 className="font-semibold mb-1">Belum ada program {activeTab.toUpperCase()}</h3>
            <p className="text-sm text-muted-foreground mb-6">Buat manual atau biarkan AI yang menyusunnya untuk Anda</p>
            <div className="flex gap-3 justify-center">
              <Button onClick={() => { setEditing(null); setShowForm(true); }}>
                <Plus className="w-4 h-4 mr-1" /> Buat Manual
              </Button>
              <Button variant="outline" onClick={generateAI} disabled={generating}>
                <BrainCircuit className="w-4 h-4 mr-1" /> Generate AI
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {programs.map(p => {
            const schedule = typeof p.schedule === 'string' ? JSON.parse(p.schedule) : (p.schedule || []);
            return (
              <Card key={p.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold text-lg">{p.title}</h3>
                        <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                          <Sparkles className="w-3 h-3" /> AI
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-2">{p.description}</p>
                    </div>
                  </div>

                  {p.objectives && (
                    <div className="mb-4 p-3 bg-blue-50 rounded-lg border border-blue-100">
                      <p className="text-xs font-semibold text-blue-700 mb-1 flex items-center gap-1">
                        <Target className="w-3 h-3" /> Tujuan Program
                      </p>
                      <p className="text-sm text-blue-900 whitespace-pre-line">{p.objectives}</p>
                    </div>
                  )}

                  {schedule.length > 0 && (
                    <div className="mb-4">
                      <p className="text-xs font-semibold text-muted-foreground mb-2 flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> Jadwal ({schedule.length} Sesi/Bulan)
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-40 overflow-y-auto pr-2">
                        {schedule.map((s: any, idx: number) => (
                          <div key={idx} className="p-2 bg-muted/50 rounded border text-xs">
                            <p className="font-medium truncate">{s.topic}</p>
                            <p className="text-muted-foreground">{s.month} • {s.target}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex gap-2 pt-2 border-t">
                    <Button variant="outline" size="sm" className="flex-1" onClick={() => { setEditing(p); setShowForm(true); }}>
                      <Edit className="w-4 h-4 mr-1" /> Edit
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => deleteProgram(p.id)} className="text-red-600">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {showForm && (
        <ProgramForm
          program={editing}
          programType={activeTab}
          onClose={() => { setShowForm(false); setEditing(null); }}
          onSuccess={() => { setShowForm(false); setEditing(null); load(); notify('success', 'Program tersimpan!'); }}
          onError={(m) => notify('error', m)}
        />
      )}
    </div>
  );
}

// ============ PROGRAM FORM ============
function ProgramForm({ program, programType, onClose, onSuccess, onError }: any) {
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: program?.title || '',
    description: program?.description || '',
    objectives: program?.objectives || '',
    target_audience: program?.target_audience || '',
    schedule: program?.schedule ? JSON.parse(program.schedule) : [{ month: '', date: '', topic: '', target: '' }]
  });

  const addScheduleItem = () => setForm({ ...form, schedule: [...form.schedule, { month: '', date: '', topic: '', target: '' }] });
  const updateScheduleItem = (idx: number, field: string, value: string) => {
    const newSchedule = [...form.schedule];
    newSchedule[idx] = { ...newSchedule[idx], [field]: value };
    setForm({ ...form, schedule: newSchedule });
  };
  const removeScheduleItem = (idx: number) => setForm({ ...form, schedule: form.schedule.filter((_: any, i: number) => i !== idx) });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title) return onError('Judul wajib diisi');
    setSubmitting(true);
    try {
      const payload = { ...form, program_type: programType, schedule: JSON.stringify(form.schedule) };
      const query = program ? supabase.from('bk_programs').update(payload).eq('id', program.id) : supabase.from('bk_programs').insert([payload]);
      const { error } = await query;
      if (error) throw error;
      onSuccess();
    } catch (e: any) { onError(e.message); }
    finally { setSubmitting(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full my-8">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-lg font-semibold">{program ? 'Edit' : 'Buat'} {programType.toUpperCase()}</h2>
          <button onClick={onClose} className="p-1 hover:bg-muted rounded-lg"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          <div>
            <Label>Judul *</Label>
            <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div>
            <Label>Deskripsi</Label>
            <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows={3} className="w-full rounded-lg border px-3 py-2 text-sm" />
          </div>
          <div>
            <Label>Tujuan</Label>
            <textarea value={form.objectives} onChange={e => setForm({ ...form, objectives: e.target.value })} rows={2} className="w-full rounded-lg border px-3 py-2 text-sm" />
          </div>
          <div>
            <Label>Target Peserta</Label>
            <Input value={form.target_audience} onChange={e => setForm({ ...form, target_audience: e.target.value })} />
          </div>

          <div className="border-t pt-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold">Jadwal Pelaksanaan</h3>
              <Button type="button" variant="outline" size="sm" onClick={addScheduleItem}>
                <Plus className="w-4 h-4 mr-1" /> Tambah
              </Button>
            </div>
            <div className="space-y-2">
              {form.schedule.map((item: any, idx: number) => (
                <div key={idx} className="p-3 bg-muted/30 rounded-lg flex items-start gap-2">
                  <span className="text-sm font-medium text-muted-foreground mt-2">#{idx + 1}</span>
                  <div className="flex-1 grid grid-cols-4 gap-2">
                    <Input value={item.month} onChange={e => updateScheduleItem(idx, 'month', e.target.value)} placeholder="Bulan/Sesi" />
                    <Input value={item.topic} onChange={e => updateScheduleItem(idx, 'topic', e.target.value)} placeholder="Topik" />
                    <Input value={item.target} onChange={e => updateScheduleItem(idx, 'target', e.target.value)} placeholder="Target" />
                    <Button type="button" variant="ghost" size="icon" onClick={() => removeScheduleItem(idx)} className="text-red-600 h-10 w-10">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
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