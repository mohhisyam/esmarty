import { useState, useEffect } from 'react';
import {
  Trophy, CheckCircle2, AlertCircle, Clock, X, Loader2,
  Filter, Eye, Download, FileText, Check, XCircle, MessageSquare, MessageCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { sendWhatsAppManual, templatePrestasi } from '@/lib/whatsapp';

const STATUS_LABELS: Record<string, string> = {
  pending: 'Menunggu Verifikasi',
  verified: 'Terverifikasi',
  rejected: 'Ditolak'
};

export function VerifyAchievementsPage() {
  const { profile } = useAuth();
  const [achievements, setAchievements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>('pending');
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState<{ type: string; msg: string } | null>(null);

  const [selectedAchievement, setSelectedAchievement] = useState<any>(null);
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [processing, setProcessing] = useState(false);

  const notify = (type: string, msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    loadAchievements();
  }, [filterStatus]);

  async function loadAchievements() {
    setLoading(true);
    try {
      let query = supabase
        .from('student_achievements')
        .select('*, students(full_name, nis, parent_phone, classes(name))')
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

  async function handleVerify(achievement: any) {
    setProcessing(true);
    try {
      const { error } = await supabase
        .from('student_achievements')
        .update({
          status: 'verified',
          verified_by: profile?.id,
          verified_at: new Date().toISOString()
        })
        .eq('id', achievement.id);

      if (error) throw error;
      notify('success', `Prestasi "${achievement.title}" berhasil diverifikasi!`);
      setShowVerifyModal(false);
      loadAchievements();
    } catch (err: any) {
      notify('error', err.message);
    } finally {
      setProcessing(false);
    }
  }

  async function handleReject() {
    if (!selectedAchievement) return;
    if (!rejectReason.trim()) {
      notify('error', 'Alasan penolakan wajib diisi');
      return;
    }

    setProcessing(true);
    try {
      const { error } = await supabase
        .from('student_achievements')
        .update({
          status: 'rejected',
          rejection_reason: rejectReason,
          verified_by: profile?.id,
          verified_at: new Date().toISOString()
        })
        .eq('id', selectedAchievement.id);

      if (error) throw error;
      notify('success', `Prestasi "${selectedAchievement.title}" ditolak.`);
      setShowRejectModal(false);
      setRejectReason('');
      setSelectedAchievement(null);
      loadAchievements();
    } catch (err: any) {
      notify('error', err.message);
    } finally {
      setProcessing(false);
    }
  }

  // 📱 FUNGSI KIRIM WHATSAPP PRESTASI
  function handleSendWhatsApp(achievement: any) {
    const student = achievement.students;
    if (!student) {
      notify('error', 'Data siswa tidak ditemukan');
      return;
    }

    const parentPhone = student.parent_phone;
    if (!parentPhone) {
      notify('error', `Nomor HP orang tua belum diisi untuk siswa ${student.full_name}`);
      return;
    }

    const nama = student.full_name || '';
    const judul = achievement.title || '';
    const tingkat = achievement.level || '-';

    const pesan = templatePrestasi(nama, judul, tingkat);
    sendWhatsAppManual(parentPhone, pesan);
    notify('success', `Membuka WhatsApp untuk orang tua ${nama}`);
  }

  const filtered = achievements.filter(a =>
    !search ||
    a.title?.toLowerCase().includes(search.toLowerCase()) ||
    a.students?.full_name?.toLowerCase().includes(search.toLowerCase())
  );

  const stats = {
    total: achievements.length,
    pending: achievements.filter(a => a.status === 'pending').length,
    verified: achievements.filter(a => a.status === 'verified').length,
    rejected: achievements.filter(a => a.status === 'rejected').length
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

      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Trophy className="w-6 h-6 text-amber-600" />
          Verifikasi Prestasi Siswa
        </h1>
        <p className="text-muted-foreground">Tinjau dan verifikasi prestasi yang diupload oleh siswa</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Total Prestasi" value={stats.total} icon={Trophy} color="amber" />
        <StatCard label="Menunggu" value={stats.pending} icon={Clock} color="blue" />
        <StatCard label="Terverifikasi" value={stats.verified} icon={CheckCircle2} color="emerald" />
        <StatCard label="Ditolak" value={stats.rejected} icon={XCircle} color="red" />
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="flex items-center gap-2 flex-wrap flex-1">
              <Filter className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm font-medium">Filter:</span>
              {['pending', 'verified', 'rejected', 'all'].map(status => (
                <button
                  key={status}
                  onClick={() => setFilterStatus(status)}
                  className={cn(
                    'px-3 py-1 rounded-full text-xs font-medium transition-colors',
                    filterStatus === status ? 'bg-emerald-600 text-white' : 'bg-muted text-muted-foreground hover:bg-muted/70'
                  )}
                >
                  {status === 'all' ? 'Semua' : STATUS_LABELS[status]}
                  {status === 'pending' && stats.pending > 0 && (
                    <span className="ml-1 bg-white/30 px-1.5 py-0.5 rounded-full text-[10px]">{stats.pending}</span>
                  )}
                </button>
              ))}
            </div>
            <div className="relative md:w-64">
              <Input
                placeholder="Cari judul atau nama siswa..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-emerald-600" /></div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Trophy className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
            <h3 className="font-semibold mb-1">Tidak ada prestasi</h3>
            <p className="text-sm text-muted-foreground">
              {filterStatus === 'pending' ? 'Tidak ada prestasi yang menunggu verifikasi' : 'Belum ada data prestasi'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map(a => (
            <Card key={a.id} className={cn(
              'border-l-4 hover:shadow-md transition-shadow',
              a.status === 'verified' ? 'border-l-emerald-500' :
              a.status === 'pending' ? 'border-l-blue-500' : 'border-l-red-500'
            )}>
              <CardContent className="p-5">
                <div className="flex flex-col md:flex-row md:items-start gap-4">
                  <div className="flex items-center gap-3 md:w-64 flex-shrink-0">
                    <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-semibold flex-shrink-0">
                      {(a.students?.full_name || '?').split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate">{a.students?.full_name || '-'}</p>
                      <p className="text-xs text-muted-foreground">NIS: {a.students?.nis || '-'}</p>
                      <p className="text-xs text-blue-600">{(a.students as any)?.classes?.name || '-'}</p>
                    </div>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <h3 className="font-semibold text-base line-clamp-1">{a.title}</h3>
                      <StatusBadge status={a.status} />
                    </div>
                    <div className="flex flex-wrap gap-2 mb-2">
                      <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">{a.category}</span>
                      {a.level && <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">{a.level}</span>}
                      <span className="text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full">
                        📅 {new Date(a.achievement_date).toLocaleDateString('id-ID')}
                      </span>
                    </div>
                    {a.description && <p className="text-sm text-muted-foreground line-clamp-2">{a.description}</p>}

                    {a.evidence_url && (
                      <div className="flex items-center gap-2 mt-2 p-2 bg-slate-50 rounded-lg">
                        <FileText className="w-4 h-4 text-red-600 flex-shrink-0" />
                        <span className="text-xs text-slate-700 flex-1 truncate">{a.evidence_filename || 'Sertifikat.pdf'}</span>
                        <a href={a.evidence_url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-800" title="Lihat">
                          <Eye className="w-4 h-4" />
                        </a>
                        <a href={a.evidence_url} download={a.evidence_filename || 'sertifikat.pdf'} className="text-emerald-600 hover:text-emerald-800" title="Download">
                          <Download className="w-4 h-4" />
                        </a>
                      </div>
                    )}

                    {a.status === 'rejected' && a.rejection_reason && (
                      <div className="mt-2 p-2 bg-red-50 rounded text-xs text-red-700 flex items-start gap-1">
                        <XCircle className="w-3 h-3 mt-0.5 flex-shrink-0" />
                        <span><strong>Alasan ditolak:</strong> {a.rejection_reason}</span>
                      </div>
                    )}

                    {a.status === 'verified' && a.verified_at && (
                      <div className="mt-2 p-2 bg-emerald-50 rounded text-xs text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Diverifikasi pada {new Date(a.verified_at).toLocaleDateString('id-ID')}
                      </div>
                    )}
                  </div>

                  <div className="flex md:flex-col gap-2 flex-shrink-0">
                    {a.status === 'pending' && (
                      <>
                        <Button
                          size="sm"
                          className="bg-emerald-600 hover:bg-emerald-700"
                          onClick={() => { setSelectedAchievement(a); setShowVerifyModal(true); }}
                        >
                          <Check className="w-4 h-4 mr-1" /> Terima
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-red-600 border-red-200 hover:bg-red-50"
                          onClick={() => { setSelectedAchievement(a); setRejectReason(''); setShowRejectModal(true); }}
                        >
                          <XCircle className="w-4 h-4 mr-1" /> Tolak
                        </Button>
                      </>
                    )}
                    {/* 📱 TOMBOL KIRIM WA (muncul setelah diverifikasi) */}
                    {a.status === 'verified' && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-emerald-600 border-emerald-200 hover:bg-emerald-50"
                        onClick={() => handleSendWhatsApp(a)}
                      >
                        <MessageCircle className="w-4 h-4 mr-1" /> Kirim WA
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {showVerifyModal && selectedAchievement && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                Konfirmasi Verifikasi
              </h2>
              <button onClick={() => setShowVerifyModal(false)} className="p-1 hover:bg-muted rounded-lg"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200">
                <p className="text-sm font-semibold text-emerald-900 mb-1">{selectedAchievement.title}</p>
                <p className="text-xs text-emerald-700">Oleh: {selectedAchievement.students?.full_name} ({selectedAchievement.students?.nis})</p>
              </div>
              <p className="text-sm text-slate-700">
                Apakah Anda yakin ingin <strong>menerima</strong> prestasi ini sebagai prestasi resmi siswa?
              </p>
              <div className="flex gap-2 pt-2">
                <Button variant="outline" onClick={() => setShowVerifyModal(false)} className="flex-1">Batal</Button>
                <Button onClick={() => handleVerify(selectedAchievement)} disabled={processing} className="flex-1 bg-emerald-600 hover:bg-emerald-700">
                  {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Check className="w-4 h-4 mr-1" /> Ya, Terima</>}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showRejectModal && selectedAchievement && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <XCircle className="w-5 h-5 text-red-600" />
                Tolak Prestasi
              </h2>
              <button onClick={() => setShowRejectModal(false)} className="p-1 hover:bg-muted rounded-lg"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="p-3 bg-red-50 rounded-lg border border-red-200">
                <p className="text-sm font-semibold text-red-900 mb-1">{selectedAchievement.title}</p>
                <p className="text-xs text-red-700">Oleh: {selectedAchievement.students?.full_name}</p>
              </div>
              <div>
                <Label className="text-sm font-medium">Alasan Penolakan *</Label>
                <textarea
                  value={rejectReason}
                  onChange={e => setRejectReason(e.target.value)}
                  rows={4}
                  className="w-full mt-1 rounded-lg border px-3 py-2 text-sm"
                  placeholder="Contoh: Sertifikat tidak jelas, data tidak valid, dll..."
                />
                <p className="text-xs text-muted-foreground mt-1">Alasan ini akan ditampilkan kepada siswa</p>
              </div>
              <div className="flex gap-2 pt-2">
                <Button variant="outline" onClick={() => setShowRejectModal(false)} className="flex-1">Batal</Button>
                <Button onClick={handleReject} disabled={processing || !rejectReason.trim()} className="flex-1 bg-red-600 hover:bg-red-700">
                  {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <><XCircle className="w-4 h-4 mr-1" /> Tolak Prestasi</>}
                </Button>
              </div>
            </div>
          </div>
        </div>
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
  return <span className={cn('text-xs px-2 py-1 rounded-full font-medium whitespace-nowrap', styles[status])}>{STATUS_LABELS[status]}</span>;
}