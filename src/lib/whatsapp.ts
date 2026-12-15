// Format nomor HP ke format internasional (62xxx)
export function formatPhoneNumber(phone: string): string {
  if (!phone) return '';
  let cleaned = phone.replace(/\D/g, ''); // Hapus semua non-angka
  if (cleaned.startsWith('0')) {
    cleaned = '62' + cleaned.substring(1);
  } else if (!cleaned.startsWith('62')) {
    cleaned = '62' + cleaned;
  }
  return cleaned;
}

// Buka WhatsApp dengan pesan terisi
export function sendWhatsAppManual(phone: string, message: string) {
  const formattedPhone = formatPhoneNumber(phone);
  if (!formattedPhone) {
    alert('Nomor HP tidak valid!');
    return;
  }
  const url = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`;
  window.open(url, '_blank');
}

// Copy pesan ke clipboard (alternatif)
export function copyToClipboard(text: string) {
  navigator.clipboard.writeText(text);
  alert('Pesan berhasil disalin! Silakan paste di WhatsApp.');
}

// ===== TEMPLATE PESAN =====

export const templateTerlambat = (nama: string, kelas: string, jamMasuk: string, jamScan: string) => {
  const tanggal = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return `*NOTIFIKASI ABSENSI SEKOLAH*

Yth. Orang Tua/Wali Siswa,

Ananda *${nama}* (Kelas ${kelas}) tercatat *TERLAMBAT* masuk sekolah hari ini.

📅 Tanggal: ${tanggal}
⏰ Jam Masuk: ${jamMasuk}
🕐 Jam Tercatat: ${jamScan}

Mohon perhatian dan bimbingan Bapak/Ibu agar ananda dapat datang tepat waktu.

Terima kasih.
*SMA Dr. Musta'in Romly*`;
};

export const templateAlfa = (nama: string, kelas: string) => {
  const tanggal = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return `*PERINGATAN ABSENSI SEKOLAH*

Yth. Orang Tua/Wali Siswa,

Ananda *${nama}* (Kelas ${kelas}) *TIDAK MELAKUKAN ABSENSI* hari ini dan tercatat *ALFA*.

📅 Tanggal: ${tanggal}

Mohon konfirmasi kepada wali kelas atau BK mengenai ketidakhadiran ananda.

Terima kasih.
*SMA Dr. Musta'in Romly*`;
};

export const templatePrestasi = (nama: string, judul: string, tingkat: string) => {
  return `*SELAMAT! PRESTASI ANANDA*

Yth. Orang Tua/Wali Siswa,

Kami sampaikan kabar baik! Ananda *${nama}* telah meraih prestasi:

🏆 *${judul}*
📊 Tingkat: ${tingkat}

Prestasi ini telah diverifikasi oleh sekolah. Selamat dan terus berprestasi!

Terima kasih.
*SMA Dr. Musta'in Romly*`;
};