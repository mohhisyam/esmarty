export const APP_CONFIG = {
  name: 'eSMARTLY',
  fullName: 'eSMARTLY Smart Attendance System',
  school: 'SMA Dr. Musta\'in Romly',
  version: '1.0.0'
} as const;

export const USER_ROLES = {
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
  KEPALA_SEKOLAH: 'kepala_sekolah',
  WAKA_KESISWAAN: 'waka_kesiswaan',
  GURU_PIKET: 'guru_piket',
  WALI_KELAS: 'wali_kelas',
  SISWA: 'siswa'
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super Admin',
  admin: 'Administrator',
  kepala_sekolah: 'Kepala Sekolah',
  waka_kesiswaan: 'Waka Kesiswaan',
  guru_piket: 'Guru Piket',
  wali_kelas: 'Wali Kelas',
  siswa: 'Siswa'
};

export const ATTENDANCE_STATUS_LABELS = {
  hadir_tepat_waktu: 'Hadir Tepat Waktu',
  terlambat: 'Terlambat',
  izin: 'Izin',
  sakit: 'Sakit',
  alfa: 'Alfa'
} as const;

export const ATTENDANCE_STATUS_COLORS = {
  hadir_tepat_waktu: 'bg-emerald-100 text-emerald-700',
  terlambat: 'bg-amber-100 text-amber-700',
  izin: 'bg-blue-100 text-blue-700',
  sakit: 'bg-purple-100 text-purple-700',
  alfa: 'bg-red-100 text-red-700'
} as const;

export const SESSION_TYPES = {
  MASUK: 'masuk',
  PULANG: 'pulang'
} as const;

export const QR_TOKEN_LIFETIME_SECONDS = 30;