import { useState, useEffect } from 'react';
import {
  CheckCircle,
  FileText,
  Plus,
  Edit,
  Trash2,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Search,
  TrendingUp,
  Users,
  BookOpen,
  Moon,
  Star,
  BarChart3,
  Eye,
  Send,
  Calendar,
  Heart,
  Target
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
type Class = Database['public']['Tables']['classes']['Row'];

type TabType = 'dashboard' | 'asesmen' | 'jurnal-kaih' | 'ibadah' | 'ramadhan';

const CHARACTER_VALUES = [
  'jujur', 'disiplin', 'tanggung_jawab', 'peduli', 'santun',
  'percaya_diri', 'kerja_keras', 'kreatif', 'mandiri', 'religius'
];

const MOOD_EMOJI = ['😢', '😟', '😐', '🙂', '😄'];

export function AKPDPage() {
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('dashboard');
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [responses, setResponses] = useState<any[]>([]);
  const [journals, setJournals] = useState<any[]>([]);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Modal states
  const [showTemplateForm, setShowTemplateForm] = useState(false);
  const [showResponseForm, setShowResponseForm] = useState(false);
  const [showJournalForm, setShowJournalForm] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<any>(null);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [journalType, setJournalType] = useState<string>('karakter');

  useEffect(() => {
    loadData();
  }, [activeTab]);

  function showToast(type: 'success' | 'error', message: string) {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3000);
  }

  async function loadData() {
    setLoading(true);
    try {
      const [studentsRes, classesRes] = await Promise.all([
        supabase.from('students').select('*').eq('status', 'aktif').order('full_name'),
        supabase.from('classes').select('*').order('code')
      ]);

      if (studentsRes.error) throw studentsRes.error;
      if (classesRes.error) throw classesRes.error;

      setStudents(studentsRes.data || []);
      setClasses(classesRes.data || []);

      if (activeTab === 'asesmen' || activeTab === 'dashboard') {
        const [templatesRes, responsesRes] = await Promise.all([
          supabase.from('akpd_templates').select('*').order('created_at', { ascending: false }),
          supabase.from('akpd_responses').select('*, students(full_name, nis, class_id), akpd_templates(title)').order('submitted_at', { ascending: false })
        ]);
        if (!templatesRes.error) setTemplates(templatesRes.data || []);
        if (!responsesRes.error) setResponses(responsesRes.data || []);
      }

      if (activeTab === 'jurnal-kaih' || activeTab === 'ibadah' || activeTab === 'ramadhan' || activeTab === 'dashboard') {
        const journalTypeFilter = activeTab === 'ibadah' ? 'ibadah_harian' : activeTab === 'ramadhan' ? 'ramadhan' : 'karakter';
        const { data, error } = await supabase
          .from('jurnal_kaih')
          .select('*, students(full_name, nis, class_id)')
          .eq('journal_type', journalTypeFilter)
          .order('journal_date', { ascending: false })
          .limit(100);
        if (!error) setJournals(data || []);
      }
    } catch (err: any) {
      showToast('error', `Gagal memuat data: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  // ============ STATISTICS ============
  const stats = {
    totalStudents: students.length,
    totalTemplates: templates.length,
    totalResponses: responses.length,
    totalJournals: journals.length,
    avgCharacterScore: responses.length > 0 
      ? Math.round(responses.reduce((sum, r) => sum + (r.total_score || 0), 0) / responses.length)
      : 0
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Asesmen AKPD & Jurnal Kaih</h1>
          <p className="text-muted-foreground">Asesmen karakter, minat, bakat & jurnal harian siswa</p>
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

      {/* Tabs */}
      <div className="flex gap-2 border-b overflow-x-auto">
        {[
          { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
          { id: 'asesmen', label: 'Asesmen AKPD', icon: Target },
          { id: 'jurnal-kaih', label: 'Jurnal Kaih', icon: BookOpen },
          { id: 'ibadah', label: 'Praktek Ibadah', icon: Heart },
          { id: 'ramadhan', label: 'Jurnal Ramadhan', icon: Moon }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as TabType)}
            className={cn(
              'px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap flex items-center gap-2',
              activeTab === tab.id ? 'border-b-2 border-emerald-600 text-emerald-600' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
        </div>
      ) : (
        <>
          {/* ============ TAB DASHBOARD ============ */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                <StatCard label="Total Siswa" value={stats.totalStudents} icon={Users} color="emerald" />
                <StatCard label="Template Asesmen" value={stats.totalTemplates} icon={FileText} color="blue" />
                <StatCard label="Total Respon" value={stats.totalResponses} icon={CheckCircle} color="purple" />
                <StatCard label="Jurnal Tercatat" value={stats.totalJournals} icon={BookOpen} color="amber" />
                <StatCard label="Rata-rata Skor" value={stats.avgCharacterScore} icon={Star} color="pink" />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Target className="w-4 h-4" />
                      Asesmen Terbaru
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {responses.length === 0 ? (
                      <p className="text-center py-8 text-muted-foreground">Belum ada respon asesmen</p>
                    ) : (
                      <div className="space-y-2">
                        {responses.slice(0, 5).map(r => (
                          <div key={r.id} className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
                            <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center flex-shrink-0">
                              <CheckCircle className="w-5 h-5 text-purple-600" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate">{(r as any).students?.full_name || '-'}</p>
                              <p className="text-xs text-muted-foreground">{(r as any).akpd_templates?.title || '-'}</p>
                            </div>
                            <span className="text-sm font-bold text-purple-600">{r.total_score}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <BookOpen className="w-4 h-4" />
                      Jurnal Terbaru
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {journals.length === 0 ? (
                      <p className="text-center py-8 text-muted-foreground">Belum ada jurnal</p>
                    ) : (
                      <div className="space-y-2">
                        {journals.slice(0, 5).map(j => (
                          <div key={j.id} className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
                            <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
                              <BookOpen className="w-5 h-5 text-amber-600" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate">{(j as any).students?.full_name || '-'}</p>
                              <p className="text-xs text-muted-foreground">{new Date(j.journal_date).toLocaleDateString('id-ID')} • {j.journal_type}</p>
                            </div>
                            <span className="text-lg">{MOOD_EMOJI[(j.mood || 3) - 1]}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {/* ============ TAB ASESMEN AKPD ============ */}
          {activeTab === 'asesmen' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <h2 className="text-lg font-semibold">Kelola Asesmen AKPD</h2>
                <Button onClick={() => { setSelectedTemplate(null); setShowTemplateForm(true); }}>
                  <Plus className="w-4 h-4" />
                  Buat Asesmen Baru
                </Button>
              </div>

              {templates.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center">
                    <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                      <Target className="w-8 h-8 text-muted-foreground" />
                    </div>
                    <h3 className="font-semibold mb-1">Belum ada asesmen</h3>
                    <p className="text-sm text-muted-foreground mb-4">Buat asesmen pertama untuk disebar ke siswa</p>
                    <Button onClick={() => { setSelectedTemplate(null); setShowTemplateForm(true); }}>
                      <Plus className="w-4 h-4" />
                      Buat Asesmen
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {templates.map(t => {
                    const responseCount = responses.filter(r => r.template_id === t.id).length;
                    const questions = Array.isArray(t.questions) ? t.questions : [];
                    return (
                      <Card key={t.id} className="hover:shadow-md transition-shadow">
                        <CardContent className="p-5">
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex-1">
                              <h3 className="font-semibold text-lg">{t.title}</h3>
                              <p className="text-sm text-muted-foreground mt-1">{t.description}</p>
                            </div>
                            <span className={cn(
                              'px-2 py-1 rounded-md text-xs font-medium',
                              t.category === 'karakter' ? 'bg-emerald-100 text-emerald-700' :
                              t.category === 'minat' ? 'bg-blue-100 text-blue-700' :
                              t.category === 'bakat' ? 'bg-purple-100 text-purple-700' :
                              'bg-amber-100 text-amber-700'
                            )}>
                              {t.category}
                            </span>
                          </div>
                          <div className="flex items-center gap-4 text-sm text-muted-foreground mb-4">
                            <span className="flex items-center gap-1">
                              <FileText className="w-4 h-4" />
                              {questions.length} pertanyaan
                            </span>
                            <span className="flex items-center gap-1">
                              <Users className="w-4 h-4" />
                              {responseCount} respon
                            </span>
                          </div>
                          <div className="flex gap-2">
                            <Button 
                              variant="outline" 
                              size="sm" 
                              className="flex-1"
                              onClick={() => { setSelectedTemplate(t); setShowResponseForm(true); }}
                            >
                              <Send className="w-4 h-4 mr-1" />
                              Isi / Sebar
                            </Button>
                            <Button 
                              variant="ghost" 
                              size="icon"
                              onClick={() => { setSelectedTemplate(t); setShowTemplateForm(true); }}
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}

              {/* Daftar Respon */}
              {responses.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Respon Asesmen Terbaru</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-muted/50">
                          <tr>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">TANGGAL</th>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">SISWA</th>
                            <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">ASESMEN</th>
                            <th className="text-center px-4 py-3 text-xs font-medium text-muted-foreground">SKOR</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {responses.slice(0, 20).map(r => (
                            <tr key={r.id} className="hover:bg-muted/30">
                              <td className="px-4 py-3 text-sm">{new Date(r.submitted_at).toLocaleDateString('id-ID')}</td>
                              <td className="px-4 py-3">
                                <p className="text-sm font-medium">{(r as any).students?.full_name || '-'}</p>
                                <p className="text-xs text-muted-foreground">{(r as any).students?.nis || '-'}</p>
                              </td>
                              <td className="px-4 py-3 text-sm">{(r as any).akpd_templates?.title || '-'}</td>
                              <td className="px-4 py-3 text-center">
                                <span className={cn(
                                  'inline-flex px-2 py-1 rounded-md text-xs font-bold',
                                  r.total_score >= 30 ? 'bg-emerald-100 text-emerald-700' :
                                  r.total_score >= 20 ? 'bg-amber-100 text-amber-700' :
                                  'bg-red-100 text-red-700'
                                )}>
                                  {r.total_score}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* ============ TAB JURNAL KAIH ============ */}
          {activeTab === 'jurnal-kaih' && (
            <JurnalTab
              journals={journals}
              students={students}
              classes={classes}
              journalType="karakter"
              onAdd={() => { setJournalType('karakter'); setSelectedStudent(null); setShowJournalForm(true); }}
              onDelete={async (id) => {
                if (!confirm('Hapus jurnal ini?')) return;
                const { error } = await supabase.from('jurnal_kaih').delete().eq('id', id);
                if (error) showToast('error', error.message);
                else { showToast('success', 'Jurnal dihapus'); loadData(); }
              }}
            />
          )}

          {/* ============ TAB PRATEK IBADAH ============ */}
          {activeTab === 'ibadah' && (
            <JurnalTab
              journals={journals}
              students={students}
              classes={classes}
              journalType="ibadah_harian"
              onAdd={() => { setJournalType('ibadah_harian'); setSelectedStudent(null); setShowJournalForm(true); }}
              onDelete={async (id) => {
                if (!confirm('Hapus jurnal ini?')) return;
                const { error } = await supabase.from('jurnal_kaih').delete().eq('id', id);
                if (error) showToast('error', error.message);
                else { showToast('success', 'Jurnal dihapus'); loadData(); }
              }}
            />
          )}

          {/* ============ TAB JURNAL RAMADHAN ============ */}
          {activeTab === 'ramadhan' && (
            <JurnalTab
              journals={journals}
              students={students}
              classes={classes}
              journalType="ramadhan"
              onAdd={() => { setJournalType('ramadhan'); setSelectedStudent(null); setShowJournalForm(true); }}
              onDelete={async (id) => {
                if (!confirm('Hapus jurnal ini?')) return;
                const { error } = await supabase.from('jurnal_kaih').delete().eq('id', id);
                if (error) showToast('error', error.message);
                else { showToast('success', 'Jurnal dihapus'); loadData(); }
              }}
            />
          )}
        </>
      )}

      {/* ============ MODAL FORM TEMPLATE ============ */}
      {showTemplateForm && (
        <TemplateForm
          template={selectedTemplate}
          onClose={() => { setShowTemplateForm(false); setSelectedTemplate(null); }}
          onSuccess={() => { setShowTemplateForm(false); setSelectedTemplate(null); loadData(); }}
          onError={(m) => showToast('error', m)}
        />
      )}

      {/* ============ MODAL FORM RESPON ============ */}
      {showResponseForm && selectedTemplate && (
        <ResponseForm
          template={selectedTemplate}
          students={students}
          onClose={() => { setShowResponseForm(false); setSelectedTemplate(null); }}
          onSuccess={() => { setShowResponseForm(false); setSelectedTemplate(null); loadData(); }}
          onError={(m) => showToast('error', m)}
        />
      )}

      {/* ============ MODAL FORM JURNAL ============ */}
      {showJournalForm && (
        <JournalForm
          journalType={journalType}
          students={students}
          student={selectedStudent}
          onClose={() => { setShowJournalForm(false); setSelectedStudent(null); }}
          onSuccess={() => { setShowJournalForm(false); setSelectedStudent(null); loadData(); }}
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
  color: 'emerald' | 'blue' | 'amber' | 'red' | 'purple' | 'pink';
}) {
  const colorClasses = {
    emerald: 'bg-emerald-100 text-emerald-600',
    blue: 'bg-blue-100 text-blue-600',
    amber: 'bg-amber-100 text-amber-600',
    red: 'bg-red-100 text-red-600',
    purple: 'bg-purple-100 text-purple-600',
    pink: 'bg-pink-100 text-pink-600'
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

// ============ JURNAL TAB ============
function JurnalTab({ journals, students, classes, journalType, onAdd, onDelete }: any) {
  const [filterClass, setFilterClass] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const filtered = journals.filter((j: any) => {
    const studentName = (j as any).students?.full_name || '';
    const matchSearch = !searchTerm || studentName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchClass = !filterClass || (j as any).students?.class_id === filterClass;
    return matchSearch && matchClass;
  });

  const typeLabels: Record<string, string> = {
    karakter: 'Jurnal Kaih (Karakter)',
    ibadah_harian: 'Praktek Ibadah Harian',
    ramadhan: 'Jurnal Ramadhan'
  };

  const typeIcons: Record<string, any> = {
    karakter: BookOpen,
    ibadah_harian: Heart,
    ramadhan: Moon
  };

  const Icon = typeIcons[journalType] || BookOpen;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold">{typeLabels[journalType]}</h2>
        <Button onClick={onAdd}>
          <Plus className="w-4 h-4" />
          Tambah Jurnal
        </Button>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Cari nama siswa..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <select
              value={filterClass}
              onChange={(e) => setFilterClass(e.target.value)}
              className="flex h-10 w-full sm:w-48 rounded-lg border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">Semua Kelas</option>
              {classes.map((c: Class) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
              <Icon className="w-8 h-8 text-muted-foreground" />
            </div>
            <h3 className="font-semibold mb-1">Belum ada jurnal</h3>
            <p className="text-sm text-muted-foreground mb-4">Mulai dengan mencatat jurnal pertama</p>
            <Button onClick={onAdd}>
              <Plus className="w-4 h-4" />
              Tambah Jurnal
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((j: any) => (
            <Card key={j.id}>
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-lg bg-amber-100 flex items-center justify-center flex-shrink-0">
                    <Icon className="w-6 h-6 text-amber-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-semibold">{(j as any).students?.full_name || '-'}</h3>
                        <p className="text-xs text-muted-foreground">
                          {(j as any).students?.nis || '-'} • {classes.find((c: Class) => c.id === (j as any).students?.class_id)?.name || '-'}
                        </p>
                      </div>
                      <div className="flex gap-1">
                        <span className="text-2xl">{MOOD_EMOJI[(j.mood || 3) - 1]}</span>
                      </div>
                    </div>
                    <p className="text-sm text-muted-foreground mt-2 line-clamp-3">{j.content}</p>
                    {j.reflection && (
                      <p className="text-xs text-muted-foreground mt-2 italic">Refleksi: {j.reflection}</p>
                    )}
                    {j.character_values && j.character_values.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {j.character_values.map((v: string, i: number) => (
                          <span key={i} className="px-2 py-0.5 rounded-md text-xs bg-emerald-100 text-emerald-700">
                            {v.replace('_', ' ')}
                          </span>
                        ))}
                      </div>
                    )}
                    {j.worship_type && (
                      <p className="text-xs text-blue-600 mt-2">Ibadah: {j.worship_type}</p>
                    )}
                    {j.ramadhan_day && (
                      <p className="text-xs text-purple-600 mt-2">Hari Ramadhan ke-{j.ramadhan_day}</p>
                    )}
                    <div className="flex items-center justify-between mt-3 pt-3 border-t">
                      <span className="text-xs text-muted-foreground">
                        <Calendar className="w-3 h-3 inline mr-1" />
                        {new Date(j.journal_date).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                      </span>
                      <Button variant="ghost" size="icon" onClick={() => onDelete(j.id)} className="text-red-600 h-8 w-8">
                        <Trash2 className="w-4 h-4" />
                      </Button>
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

// ============ TEMPLATE FORM ============
function TemplateForm({ template, onClose, onSuccess, onError }: any) {
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: template?.title || '',
    description: template?.description || '',
    category: template?.category || 'karakter',
    questions: template?.questions || [{ id: 'q1', question: '', type: 'scale', options: [1,2,3,4,5] }],
    target_all_students: template?.target_all_students ?? true
  });

  const isEdit = !!template;

  function addQuestion() {
    const newQ = { id: `q${form.questions.length + 1}`, question: '', type: 'scale', options: [1,2,3,4,5] };
    setForm({ ...form, questions: [...form.questions, newQ] });
  }

  function updateQuestion(idx: number, field: string, value: any) {
    const newQuestions = [...form.questions];
    newQuestions[idx] = { ...newQuestions[idx], [field]: value };
    setForm({ ...form, questions: newQuestions });
  }

  function removeQuestion(idx: number) {
    setForm({ ...form, questions: form.questions.filter((_: any, i: number) => i !== idx) });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title || form.questions.length === 0) {
      onError('Judul dan minimal 1 pertanyaan wajib diisi');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...form,
        questions: JSON.stringify(form.questions)
      };

      if (isEdit) {
        const { error } = await supabase.from('akpd_templates').update(payload).eq('id', template.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('akpd_templates').insert([payload]);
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
      <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full my-8 animate-fade-in">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-lg font-semibold">{isEdit ? 'Edit Asesmen' : 'Buat Asesmen Baru'}</h2>
          <button onClick={onClose} className="p-1 hover:bg-muted rounded-lg"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          <div>
            <Label>Judul Asesmen *</Label>
            <Input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Contoh: Asesmen Karakter Dasar"
              required
            />
          </div>

          <div>
            <Label>Deskripsi</Label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={2}
              className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Kategori</Label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="karakter">Karakter</option>
                <option value="minat">Minat</option>
                <option value="bakat">Bakat</option>
                <option value="potensi_diri">Potensi Diri</option>
              </select>
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.target_all_students}
                  onChange={(e) => setForm({ ...form, target_all_students: e.target.checked })}
                  className="rounded border-input"
                />
                Sebar ke semua siswa
              </label>
            </div>
          </div>

          <div className="border-t pt-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold">Pertanyaan ({form.questions.length})</h3>
              <Button type="button" variant="outline" size="sm" onClick={addQuestion}>
                <Plus className="w-4 h-4 mr-1" />
                Tambah Pertanyaan
              </Button>
            </div>

            <div className="space-y-3">
              {form.questions.map((q: any, idx: number) => (
                <div key={idx} className="p-3 bg-muted/30 rounded-lg space-y-2">
                  <div className="flex items-start gap-2">
                    <span className="text-sm font-medium text-muted-foreground mt-2">#{idx + 1}</span>
                    <Input
                      value={q.question}
                      onChange={(e) => updateQuestion(idx, 'question', e.target.value)}
                      placeholder="Tulis pertanyaan..."
                      className="flex-1"
                    />
                    <Button type="button" variant="ghost" size="icon" onClick={() => removeQuestion(idx)} className="text-red-600">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                  <div className="flex gap-2">
                    <select
                      value={q.type}
                      onChange={(e) => updateQuestion(idx, 'type', e.target.value)}
                      className="flex h-8 rounded-lg border border-input bg-background px-2 py-1 text-xs"
                    >
                      <option value="scale">Skala 1-5</option>
                      <option value="text">Text</option>
                      <option value="choice">Pilihan Ganda</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex gap-2 pt-4 border-t">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">Batal</Button>
            <Button type="submit" disabled={submitting} className="flex-1">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : isEdit ? 'Simpan Perubahan' : 'Buat Asesmen'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============ RESPONSE FORM ============
function ResponseForm({ template, students, onClose, onSuccess, onError }: any) {
  const [submitting, setSubmitting] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [answers, setAnswers] = useState<Record<string, any>>({});

  const questions = Array.isArray(template.questions) ? template.questions : [];

  function handleAnswer(questionId: string, value: any) {
    setAnswers({ ...answers, [questionId]: value });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedStudentId) {
      onError('Pilih siswa terlebih dahulu');
      return;
    }

    const answerArray = questions.map((q: any) => ({
      question_id: q.id,
      answer: answers[q.id] || null,
      score: q.type === 'scale' ? (answers[q.id] || 0) : 0
    }));

    const totalScore = answerArray.reduce((sum: number, a: any) => sum + (a.score || 0), 0);

    setSubmitting(true);
    try {
      const { error } = await supabase.from('akpd_responses').insert([{
        template_id: template.id,
        student_id: selectedStudentId,
        answers: JSON.stringify(answerArray),
        total_score: totalScore
      }]);
      if (error) throw error;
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
          <div>
            <h2 className="text-lg font-semibold">{template.title}</h2>
            <p className="text-sm text-muted-foreground">{template.description}</p>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-muted rounded-lg"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          <div>
            <Label>Pilih Siswa *</Label>
            <select
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              required
            >
              <option value="">-- Pilih Siswa --</option>
              {students.map((s: Student) => (
                <option key={s.id} value={s.id}>{s.full_name} ({s.nis})</option>
              ))}
            </select>
          </div>

          <div className="border-t pt-4 space-y-4">
            <h3 className="font-semibold">Pertanyaan</h3>
            {questions.map((q: any, idx: number) => (
              <div key={q.id} className="p-4 bg-muted/30 rounded-lg">
                <p className="text-sm font-medium mb-3">
                  <span className="text-muted-foreground mr-2">{idx + 1}.</span>
                  {q.question}
                </p>
                {q.type === 'scale' && (
                  <div className="flex gap-2">
                    {[1,2,3,4,5].map(val => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => handleAnswer(q.id, val)}
                        className={cn(
                          'flex-1 py-2 rounded-lg border text-sm font-medium transition-colors',
                          answers[q.id] === val
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white hover:bg-emerald-50'
                        )}
                      >
                        {val}
                      </button>
                    ))}
                  </div>
                )}
                {q.type === 'text' && (
                  <textarea
                    value={answers[q.id] || ''}
                    onChange={(e) => handleAnswer(q.id, e.target.value)}
                    rows={2}
                    className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                  />
                )}
                {q.type === 'choice' && Array.isArray(q.options) && (
                  <div className="space-y-2">
                    {q.options.map((opt: string, i: number) => (
                      <label key={i} className="flex items-center gap-2 text-sm">
                        <input
                          type="radio"
                          name={q.id}
                          value={opt}
                          checked={answers[q.id] === opt}
                          onChange={(e) => handleAnswer(q.id, e.target.value)}
                        />
                        {opt}
                      </label>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex gap-2 pt-4 border-t">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">Batal</Button>
            <Button type="submit" disabled={submitting} className="flex-1">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Send className="w-4 h-4 mr-2" />Kirim Respon</>}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============ JOURNAL FORM ============
function JournalForm({ journalType, students, student, onClose, onSuccess, onError }: any) {
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    student_id: student?.id || '',
    journal_date: new Date().toISOString().split('T')[0],
    content: '',
    reflection: '',
    mood: 3,
    character_values: [] as string[],
    worship_type: '',
    ramadhan_day: 1
  });

  const typeLabels: Record<string, string> = {
    karakter: 'Jurnal Kaih (Karakter)',
    ibadah_harian: 'Praktek Ibadah Harian',
    ramadhan: 'Jurnal Ramadhan'
  };

  function toggleCharacterValue(val: string) {
    setForm({
      ...form,
      character_values: form.character_values.includes(val)
        ? form.character_values.filter(v => v !== val)
        : [...form.character_values, val]
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.student_id || !form.content) {
      onError('Siswa dan isi jurnal wajib diisi');
      return;
    }

    setSubmitting(true);
    try {
      const payload: any = {
        student_id: form.student_id,
        journal_date: form.journal_date,
        journal_type: journalType,
        content: form.content,
        reflection: form.reflection || null,
        mood: form.mood
      };

      if (journalType === 'karakter') {
        payload.character_values = form.character_values;
      }
      if (journalType === 'ibadah_harian') {
        payload.worship_type = form.worship_type || null;
      }
      if (journalType === 'ramadhan') {
        payload.ramadhan_day = form.ramadhan_day;
      }

      const { error } = await supabase.from('jurnal_kaih').upsert([payload], {
        onConflict: 'student_id,journal_date,journal_type'
      });
      if (error) throw error;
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
          <h2 className="text-lg font-semibold">Tambah {typeLabels[journalType]}</h2>
          <button onClick={onClose} className="p-1 hover:bg-muted rounded-lg"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          <div>
            <Label>Siswa *</Label>
            <select
              value={form.student_id}
              onChange={(e) => setForm({ ...form, student_id: e.target.value })}
              className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              required
            >
              <option value="">-- Pilih Siswa --</option>
              {students.map((s: Student) => (
                <option key={s.id} value={s.id}>{s.full_name} ({s.nis})</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Tanggal *</Label>
              <Input
                type="date"
                value={form.journal_date}
                onChange={(e) => setForm({ ...form, journal_date: e.target.value })}
                required
              />
            </div>
            <div>
              <Label>Mood / Perasaan</Label>
              <div className="flex gap-2">
                {MOOD_EMOJI.map((emoji, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setForm({ ...form, mood: idx + 1 })}
                    className={cn(
                      'flex-1 py-2 rounded-lg border text-2xl transition-colors',
                      form.mood === idx + 1 ? 'bg-emerald-100 border-emerald-600' : 'bg-white hover:bg-muted'
                    )}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {journalType === 'ibadah_harian' && (
            <div>
              <Label>Jenis Ibadah</Label>
              <select
                value={form.worship_type}
                onChange={(e) => setForm({ ...form, worship_type: e.target.value })}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">-- Pilih Jenis Ibadah --</option>
                <option value="sholat_subuh">Sholat Subuh</option>
                <option value="sholat_dzuhur">Sholat Dzuhur</option>
                <option value="sholat_ashar">Sholat Ashar</option>
                <option value="sholat_maghrib">Sholat Maghrib</option>
                <option value="sholat_isya">Sholat Isya</option>
                <option value="sholat_dhuha">Sholat Dhuha</option>
                <option value="sholat_tahajud">Sholat Tahajud</option>
                <option value="puasa_sunnah">Puasa Sunnah</option>
                <option value="mengaji">Mengaji</option>
                <option value="dzikir">Dzikir</option>
              </select>
            </div>
          )}

          {journalType === 'ramadhan' && (
            <div>
              <Label>Hari Ramadhan ke-</Label>
              <Input
                type="number"
                value={form.ramadhan_day}
                onChange={(e) => setForm({ ...form, ramadhan_day: Number(e.target.value) })}
                min="1"
                max="30"
              />
            </div>
          )}

          <div>
            <Label>Isi Jurnal *</Label>
            <textarea
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              rows={4}
              placeholder={journalType === 'karakter' ? 'Tuliskan pengalaman atau peristiwa hari ini yang berkaitan dengan karakter...' : journalType === 'ibadah_harian' ? 'Tuliskan pengalaman ibadah hari ini...' : 'Tuliskan pengalaman selama Ramadhan hari ini...'}
              className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <Label>Refleksi Diri</Label>
            <textarea
              value={form.reflection}
              onChange={(e) => setForm({ ...form, reflection: e.target.value })}
              rows={2}
              placeholder="Apa yang saya pelajari hari ini?"
              className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            />
          </div>

          {journalType === 'karakter' && (
            <div>
              <Label>Nilai Karakter yang Ditampilkan</Label>
              <div className="flex flex-wrap gap-2 mt-2">
                {CHARACTER_VALUES.map(val => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => toggleCharacterValue(val)}
                    className={cn(
                      'px-3 py-1 rounded-full text-xs font-medium transition-colors',
                      form.character_values.includes(val)
                        ? 'bg-emerald-600 text-white'
                        : 'bg-muted text-muted-foreground hover:bg-muted/70'
                    )}
                  >
                    {val.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex gap-2 pt-4 border-t">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1">Batal</Button>
            <Button type="submit" disabled={submitting} className="flex-1">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Simpan Jurnal'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}