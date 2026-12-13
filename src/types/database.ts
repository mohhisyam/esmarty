export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole =
  | 'super_admin'
  | 'admin'
  | 'kepala_sekolah'
  | 'waka_kesiswaan'
  | 'waka_kurikulum'
  | 'guru_piket'
  | 'wali_kelas'
  | 'bk'
  | 'guru'
  | 'siswa';

export type Gender = 'L' | 'P';

export type StudentStatus = 'aktif' | 'lulus' | 'pindah' | 'dropped_out' | 'nonaktif';

export type AttendanceSessionType = 'masuk' | 'pulang';

export type AttendanceStatus =
  | 'hadir_tepat_waktu'
  | 'terlambat'
  | 'izin'
  | 'sakit'
  | 'alfa'
  | 'pulang_cepat';

export type SessionStatus = 'open' | 'closed' | 'expired';

export type AuditAction =
  | 'create'
  | 'update'
  | 'delete'
  | 'login'
  | 'logout'
  | 'correct_attendance'
  | 'generate_token'
  | 'close_session'
  | 'open_session';

// Flexible table type untuk tabel yang belum didefinisikan detail
type FlexibleTable = {
  Row: Record<string, any>;
  Insert: Record<string, any>;
  Update: Record<string, any>;
};

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          role: UserRole;
          phone_number: string | null;
          avatar_url: string | null;
          email: string;
          is_active: boolean;
          last_login_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          role?: UserRole;
          phone_number?: string | null;
          avatar_url?: string | null;
          email: string;
          is_active?: boolean;
          last_login_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          role?: UserRole;
          phone_number?: string | null;
          avatar_url?: string | null;
          email?: string;
          is_active?: boolean;
          last_login_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      school_years: FlexibleTable;
      classes: FlexibleTable;
      students: FlexibleTable;
      attendance_settings: FlexibleTable;
      duty_schedules: FlexibleTable;
      attendance_sessions: FlexibleTable;
      qr_tokens: FlexibleTable;
      attendance_records: FlexibleTable;
      audit_logs: FlexibleTable;
      
      // ===== TABEL BARU =====
      school_settings: FlexibleTable;
      teacher_schedules: FlexibleTable;
      teacher_duty: FlexibleTable;
      teacher_absence: FlexibleTable;
      student_achievements: FlexibleTable;
      psychological_analyses: FlexibleTable;
      bk_bullying: FlexibleTable;
      bk_classical: FlexibleTable;
      bk_programs: FlexibleTable;
      bk_counseling: FlexibleTable;
      akpd_templates: FlexibleTable;
      akpd_responses: FlexibleTable;
      jurnal_kaih: FlexibleTable;
      achievements: FlexibleTable;
      student_activities: FlexibleTable;
    };
    Views: {
      v_today_attendance_summary: {
        Row: {
          session_id: string;
          session_date: string;
          session_type: AttendanceSessionType;
          status: SessionStatus;
          teacher_name: string;
          total_present: number;
          on_time: number;
          late: number;
          permission: number;
          sick: number;
          absent: number;
        };
      };
    };
    Functions: {
      is_admin_role: { Returns: boolean };
      is_teacher_or_above: { Returns: boolean };
      current_student_id: { Returns: string | null };
    };
  };
}