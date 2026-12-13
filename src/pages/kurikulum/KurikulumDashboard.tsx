import { useState, useEffect } from 'react';
import {
  Calendar,
  Clock,
  Users,
  Shield,
  MessageCircle,
  Copy,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Plus,
  Trash2,
  BookOpen,
  Send,
  ClipboardList
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function KurikulumDashboard() {
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [schedules, setSchedules] = useState<any[]>([]);
  const [duties, setDuties] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: string; msg: string } | null>(null);
  const [copied, setCopied] = useState(false);

  // Form tambah jadwal
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [showDutyForm, setShowDutyForm] = useState(false);
  const [newSchedule, setNewSchedule] = useState({ teacher_name: '', subject: '', day_of_week: 'Senin', start_time: '07:00', end_time: '08:30', class_name: '' });
  const [newDuty, setNewDuty] = useState({ teacher_name: '', day_of_week: 'Senin' });

  const notify = (type: string, msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3000);
  };

  const selectedDay = DAYS_ID[new Date(selectedDate).getDay()];

  const loadData = async () => {
    setLoading(true);
    try {
      const { data: schedData } = await supabase
        .from('teacher_schedules')
        .select('*')
        .eq('day_of_week', selectedDay)
        .order('start_time');
      setSchedules(schedData || []);

      const { data: dutyData } = await supabase
        .from('teacher_duty')
        .select('*')
        .eq('day_of_week', selectedDay);
      setDuties(dutyData || []);
    } catch (e: any) {
      notify('error', e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, [selectedDate]);

  // Generate pesan WhatsApp
  const generateMessage = () => {
    const dateFormatted = new Date(selectedDate).toLocaleDateString('id-ID', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    });

    let msg = `📚 *JADWAL MENGAJAR & PIKET HARIAN*\n`;
    msg += `📅 ${dateFormatted}\n\n`;

    msg += `👨‍🏫 *GURU MENGAJAR HARI INI:*\n`;
    if (schedules.length === 0) {
      msg += `   _(Tidak ada jadwal mengajar)_\n`;
    } else {
      schedules.forEach((s, i) => {
        msg += `${i + 1}. *${s.teacher_name}*\n`;
        msg += `   📖 ${s.subject} | 🕐 ${s.start_time}-${s.end_time}\n`;
        if (s.class_name) msg += `   🏫 Kelas: ${s.class_name}\n`;
        msg += `\n`;
      });
    }

    msg += `━━━━━━━━━━━━━━━━━━\n`;
    msg += `🛡️ *GURU PIKET HARI INI:*\n`;
    if (duties.length === 0) {
      msg += `   _(Tidak ada jadwal piket)_\n`;
    } else {
      duties.forEach((d, i) => {
        msg += `${i + 1}. *${d.teacher_name}*\n`;
      });
    }

    msg += `\n━━━━━━━━━━━━━━━━━━\n`;
    msg += `📋 *TUGAS GURU PIKET:*\n`;
    msg += `1️⃣ Mengawal absensi barcode siswa saat *datang* dan *pulang*\n`;
    msg += `2️⃣ Mengganti guru yang sedang *izin/sakit/tugas*\n`;
    msg += `3️⃣ Memantau ketertiban siswa di lingkungan sekolah\n\n`;

    msg += `━━━━━━━━━━━━━━━━━━\n`;
    msg += `_Pesan otomatis dari sistem eSMARTLY_\n`;
    msg += `_SMA Dr. Musta'in Romly_`;

    return msg;
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(generateMessage());
    setCopied(true);
    notify('success', 'Pesan disalin ke clipboard!');
    setTimeout(() => setCopied(false), 2000);
  };

  const sendToWhatsApp = () => {
    const msg = generateMessage();
    const encoded = encodeURIComponent(msg);
    window.open(`https://web.whatsapp.com/send?text=${encoded}`, '_blank');
  };

  const addSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { error } = await supabase.from('teacher_schedules').insert([newSchedule]);
      if (error) throw error;
      notify('success', 'Jadwal mengajar ditambahkan!');
      setShowScheduleForm(false);
      setNewSchedule({ teacher_name: '', subject: '', day_of_week: 'Senin', start_time: '07:00', end_time: '08:30', class_name: '' });
      loadData();
    } catch (e: any) { notify('error', e.message); }
  };

  const addDuty = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { error } = await supabase.from('teacher_duty').insert([newDuty]);
      if (error) throw error;
      notify('success', 'Jadwal piket ditambahkan!');
      setShowDutyForm(false);
      setNewDuty({ teacher_name: '', day_of_week: 'Senin' });
      loadData();
    } catch (e: any) { notify('error', e.message); }
  };

  const deleteSchedule = async (id: string) => {
    if (!confirm('Hapus jadwal ini?')) return;
    await supabase.from('teacher_schedules').delete().eq('id', id);
    notify('success', 'Dihapus');
    loadData();
  };

  const deleteDuty = async (id: string) => {
    if (!confirm('Hapus jadwal piket ini?')) return;
    await supabase.from('teacher_duty').delete().eq('id', id);
    notify('success', 'Dihapus');
    loadData();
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

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Dashboard Waka Kurikulum</h1>
        <p className="text-muted-foreground">Peta jadwal mengajar & piket guru harian</p>
      </div>

      {/* Pilih Tanggal */}
      <Card>
        <CardContent className="p-4 flex flex-col sm:flex-row gap-3 items-end">
          <div className="flex-1">
            <Label className="text-xs text-muted-foreground mb-1 block">Pilih Hari</Label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            />
          </div>
          <div className="text-sm text-muted-foreground pb-2">
            Hari: <strong className="text-foreground">{selectedDay}</strong>
          </div>
        </CardContent>
      </Card>

      {/* Tombol Aksi WhatsApp */}
      <Card className="bg-gradient-to-r from-emerald-50 to-green-50 border-emerald-200">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-xl bg-emerald-600 flex items-center justify-center flex-shrink-0">
              <MessageCircle className="w-7 h-7 text-white" />
            </div>
            <div className="flex-1">
              <h3 className="font-bold text-lg text-emerald-900 mb-1">Kirim Notifikasi ke Grup WA Guru</h3>
              <p className="text-sm text-emerald-700 mb-4">
                Generate pesan otomatis berisi jadwal mengajar, piket, dan tugas guru piket hari ini.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button onClick={sendToWhatsApp} className="bg-emerald-600 hover:bg-emerald-700">
                  <Send className="w-4 h-4 mr-2" />
                  Kirim via WhatsApp
                </Button>
                <Button variant="outline" onClick={copyToClipboard}>
                  {copied ? <CheckCircle2 className="w-4 h-4 mr-2" /> : <Copy className="w-4 h-4 mr-2" />}
                  {copied ? 'Disalin!' : 'Salin Pesan'}
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Preview Pesan */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <MessageCircle className="w-4 h-4" />
            Preview Pesan WhatsApp
          </CardTitle>
        </CardHeader>
        <CardContent>
          <pre className="bg-slate-900 text-green-400 p-4 rounded-lg text-sm whitespace-pre-wrap font-mono max-h-96 overflow-y-auto">
            {generateMessage()}
          </pre>
        </CardContent>
      </Card>

      {/* Jadwal Mengajar */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-blue-600" />
            Guru Mengajar Hari Ini ({schedules.length})
          </h2>
          <Button size="sm" onClick={() => { setNewSchedule({ ...newSchedule, day_of_week: selectedDay }); setShowScheduleForm(true); }}>
            <Plus className="w-4 h-4 mr-1" /> Tambah Jadwal
          </Button>
        </div>

        {loading ? (
          <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
        ) : schedules.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              Tidak ada jadwal mengajar untuk hari {selectedDay}
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {schedules.map(s => (
              <Card key={s.id} className="hover:shadow-md transition">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-semibold">{s.teacher_name}</h3>
                      <p className="text-sm text-blue-600 font-medium">{s.subject}</p>
                      <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {s.start_time} - {s.end_time}</span>
                        {s.class_name && <span className="flex items-center gap-1"><Users className="w-3 h-3" /> {s.class_name}</span>}
                      </div>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => deleteSchedule(s.id)} className="text-red-600 h-8 w-8">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Jadwal Piket */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Shield className="w-5 h-5 text-amber-600" />
            Guru Piket Hari Ini ({duties.length})
          </h2>
          <Button size="sm" variant="outline" onClick={() => { setNewDuty({ ...newDuty, day_of_week: selectedDay }); setShowDutyForm(true); }}>
            <Plus className="w-4 h-4 mr-1" /> Tambah Piket
          </Button>
        </div>

        {duties.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              Tidak ada jadwal piket untuk hari {selectedDay}
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {duties.map(d => (
              <Card key={d.id} className="border-amber-200">
                <CardContent className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center">
                      <Shield className="w-5 h-5 text-amber-600" />
                    </div>
                    <div>
                      <p className="font-medium text-sm">{d.teacher_name}</p>
                      <p className="text-xs text-muted-foreground">Piket {selectedDay}</p>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => deleteDuty(d.id)} className="text-red-600 h-8 w-8">
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Modal Tambah Jadwal Mengajar */}
      {showScheduleForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <h2 className="text-lg font-semibold">Tambah Jadwal Mengajar</h2>
              <button onClick={() => setShowScheduleForm(false)} className="p-1 hover:bg-muted rounded-lg">✕</button>
            </div>
            <form onSubmit={addSchedule} className="p-6 space-y-3">
              <div>
                <Label>Nama Guru *</Label>
                <Input value={newSchedule.teacher_name} onChange={e => setNewSchedule({ ...newSchedule, teacher_name: e.target.value })} required />
              </div>
              <div>
                <Label>Mata Pelajaran *</Label>
                <Input value={newSchedule.subject} onChange={e => setNewSchedule({ ...newSchedule, subject: e.target.value })} required />
              </div>
              <div>
                <Label>Hari</Label>
                <select value={newSchedule.day_of_week} onChange={e => setNewSchedule({ ...newSchedule, day_of_week: e.target.value })}
                  className="w-full rounded-lg border px-3 py-2 text-sm">
                  {DAYS_ID.slice(1).map(d => <option key={d}>{d}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Jam Mulai</Label>
                  <Input type="time" value={newSchedule.start_time} onChange={e => setNewSchedule({ ...newSchedule, start_time: e.target.value })} />
                </div>
                <div>
                  <Label>Jam Selesai</Label>
                  <Input type="time" value={newSchedule.end_time} onChange={e => setNewSchedule({ ...newSchedule, end_time: e.target.value })} />
                </div>
              </div>
              <div>
                <Label>Kelas (Opsional)</Label>
                <Input value={newSchedule.class_name} onChange={e => setNewSchedule({ ...newSchedule, class_name: e.target.value })} placeholder="Contoh: X-A" />
              </div>
              <div className="flex gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setShowScheduleForm(false)} className="flex-1">Batal</Button>
                <Button type="submit" className="flex-1">Simpan</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah Piket */}
      {showDutyForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <h2 className="text-lg font-semibold">Tambah Jadwal Piket</h2>
              <button onClick={() => setShowDutyForm(false)} className="p-1 hover:bg-muted rounded-lg">✕</button>
            </div>
            <form onSubmit={addDuty} className="p-6 space-y-3">
              <div>
                <Label>Nama Guru *</Label>
                <Input value={newDuty.teacher_name} onChange={e => setNewDuty({ ...newDuty, teacher_name: e.target.value })} required />
              </div>
              <div>
                <Label>Hari</Label>
                <select value={newDuty.day_of_week} onChange={e => setNewDuty({ ...newDuty, day_of_week: e.target.value })}
                  className="w-full rounded-lg border px-3 py-2 text-sm">
                  {DAYS_ID.slice(1).map(d => <option key={d}>{d}</option>)}
                </select>
              </div>
              <div className="flex gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setShowDutyForm(false)} className="flex-1">Batal</Button>
                <Button type="submit" className="flex-1">Simpan</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}