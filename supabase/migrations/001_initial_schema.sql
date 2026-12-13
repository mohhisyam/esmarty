-- ============================================================================
-- eSMARTLY - Smart Attendance System
-- Migration 001: Initial Schema Foundation
-- SMA Dr. Musta'in Romly
-- ============================================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- ENUM TYPES
-- ============================================================================

CREATE TYPE public.user_role AS ENUM (
    'super_admin',
    'admin',
    'kepala_sekolah',
    'waka_kesiswaan',
    'guru_piket',
    'wali_kelas',
    'siswa'
);

CREATE TYPE public.gender AS ENUM ('L', 'P');

CREATE TYPE public.student_status AS ENUM (
    'aktif',
    'lulus',
    'pindah',
    'dropped_out',
    'nonaktif'
);

CREATE TYPE public.attendance_session_type AS ENUM ('masuk', 'pulang');

CREATE TYPE public.attendance_status AS ENUM (
    'hadir_tepat_waktu',
    'terlambat',
    'izin',
    'sakit',
    'alfa'
);

CREATE TYPE public.session_status AS ENUM (
    'open',
    'closed',
    'expired'
);

CREATE TYPE public.audit_action AS ENUM (
    'create',
    'update',
    'delete',
    'login',
    'logout',
    'correct_attendance',
    'generate_token',
    'close_session',
    'open_session'
);

-- ============================================================================
-- TABLES
-- ============================================================================

-- 1. PROFILES - Extended user data linked to Supabase Auth
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    role public.user_role NOT NULL DEFAULT 'siswa',
    phone_number TEXT,
    avatar_url TEXT,
    email TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. SCHOOL YEARS
CREATE TABLE public.school_years (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL UNIQUE,           -- e.g. "2026/2027"
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT valid_dates CHECK (end_date > start_date)
);

-- 3. CLASSES (Kelas / Rombel)
CREATE TABLE public.classes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code TEXT NOT NULL,                  -- e.g. "X-IPA-1"
    name TEXT NOT NULL,                  -- e.g. "X IPA 1"
    level TEXT NOT NULL,                 -- "10", "11", "12"
    academic_year_id UUID NOT NULL REFERENCES public.school_years(id) ON DELETE RESTRICT,
    homeroom_teacher_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    capacity INTEGER NOT NULL DEFAULT 36,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (code, academic_year_id)
);

-- 4. STUDENTS
CREATE TABLE public.students (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID UNIQUE REFERENCES public.profiles(id) ON DELETE SET NULL,
    nis TEXT NOT NULL UNIQUE,
    nisn TEXT UNIQUE,
    full_name TEXT NOT NULL,
    gender public.gender NOT NULL,
    photo_url TEXT,
    class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE RESTRICT,
    enrollment_year INTEGER NOT NULL,
    parent_phone TEXT,
    parent_email TEXT,
    address TEXT,
    birth_date DATE,
    status public.student_status NOT NULL DEFAULT 'aktif',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. ATTENDANCE SETTINGS (Global + Per Academic Year)
CREATE TABLE public.attendance_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academic_year_id UUID NOT NULL REFERENCES public.school_years(id) ON DELETE CASCADE,
    entry_time TIME NOT NULL DEFAULT '07:00:00',
    late_tolerance_minutes INTEGER NOT NULL DEFAULT 0,
    session_duration_seconds INTEGER NOT NULL DEFAULT 30,
    token_rotation_seconds INTEGER NOT NULL DEFAULT 30,
    allow_gps BOOLEAN NOT NULL DEFAULT FALSE,
    school_latitude DOUBLE PRECISION,
    school_longitude DOUBLE PRECISION,
    gps_radius_meters INTEGER DEFAULT 100,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (academic_year_id)
);

-- 6. DUTY SCHEDULES (Jadwal Piket Guru)
CREATE TABLE public.duty_schedules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    teacher_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    duty_date DATE NOT NULL,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (teacher_id, duty_date)
);

-- 7. ATTENDANCE SESSIONS (Sesi absensi per hari)
CREATE TABLE public.attendance_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    teacher_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    session_date DATE NOT NULL DEFAULT CURRENT_DATE,
    session_type public.attendance_session_type NOT NULL,
    status public.session_status NOT NULL DEFAULT 'open',
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT one_session_per_day_type UNIQUE (teacher_id, session_date, session_type)
);

-- 8. QR TOKENS (Rotating tokens per session)
CREATE TABLE public.qr_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID NOT NULL REFERENCES public.attendance_sessions(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL,            -- SHA-256 hash, never store plaintext
    issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. ATTENDANCE RECORDS
CREATE TABLE public.attendance_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID NOT NULL REFERENCES public.attendance_sessions(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    status public.attendance_status NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL, -- NULL = self scan
    gps_latitude DOUBLE PRECISION,
    gps_longitude DOUBLE PRECISION,
    notes TEXT,
    corrected_at TIMESTAMPTZ,
    corrected_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    correction_reason TEXT,
    CONSTRAINT one_record_per_student_per_session UNIQUE (session_id, student_id)
);

-- 10. AUDIT LOGS
CREATE TABLE public.audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    action public.audit_action NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id UUID,
    old_values JSONB,
    new_values JSONB,
    ip_address TEXT,
    user_agent TEXT,
    metadata JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- INDEXES (Performance)
-- ============================================================================

CREATE INDEX idx_profiles_role ON public.profiles(role);
CREATE INDEX idx_profiles_email ON public.profiles(email);
CREATE INDEX idx_students_nis ON public.students(nis);
CREATE INDEX idx_students_nisn ON public.students(nisn);
CREATE INDEX idx_students_class ON public.students(class_id);
CREATE INDEX idx_students_status ON public.students(status);
CREATE INDEX idx_students_user ON public.students(user_id);
CREATE INDEX idx_classes_academic_year ON public.classes(academic_year_id);
CREATE INDEX idx_duty_schedules_date ON public.duty_schedules(duty_date);
CREATE INDEX idx_duty_schedules_teacher ON public.duty_schedules(teacher_id);
CREATE INDEX idx_attendance_sessions_date ON public.attendance_sessions(session_date);
CREATE INDEX idx_attendance_sessions_teacher ON public.attendance_sessions(teacher_id);
CREATE INDEX idx_attendance_sessions_status ON public.attendance_sessions(status);
CREATE INDEX idx_qr_tokens_session ON public.qr_tokens(session_id);
CREATE INDEX idx_qr_tokens_active ON public.qr_tokens(session_id, is_active) WHERE is_active = TRUE;
CREATE INDEX idx_attendance_records_session ON public.attendance_records(session_id);
CREATE INDEX idx_attendance_records_student ON public.attendance_records(student_id);
CREATE INDEX idx_attendance_records_date ON public.attendance_records(recorded_at);
CREATE INDEX idx_audit_logs_actor ON public.audit_logs(actor_id);
CREATE INDEX idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_logs_created ON public.audit_logs(created_at);

-- ============================================================================
-- TRIGGERS: auto-update updated_at
-- ============================================================================

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_classes_updated_at
    BEFORE UPDATE ON public.classes
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_students_updated_at
    BEFORE UPDATE ON public.students
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_attendance_settings_updated_at
    BEFORE UPDATE ON public.attendance_settings
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================================
-- FUNCTION: Auto-create profile on signup
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, email, full_name, role)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
        COALESCE((NEW.raw_user_meta_data->>'role')::public.user_role, 'siswa')
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- FUNCTION: Audit logger
-- ============================================================================

CREATE OR REPLACE FUNCTION public.log_audit(
    p_action public.audit_action,
    p_entity_type TEXT,
    p_entity_id UUID,
    p_old JSONB DEFAULT NULL,
    p_new JSONB DEFAULT NULL,
    p_metadata JSONB DEFAULT NULL
)
RETURNS VOID AS $$
BEGIN
    INSERT INTO public.audit_logs (
        actor_id, action, entity_type, entity_id,
        old_values, new_values, metadata
    ) VALUES (
        auth.uid(), p_action, p_entity_type, p_entity_id,
        p_old, p_new, p_metadata
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_years ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.duty_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qr_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Helper function: check if current user has admin-level role
CREATE OR REPLACE FUNCTION public.is_admin_role()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid()
        AND role IN ('super_admin', 'admin', 'kepala_sekolah', 'waka_kesiswaan')
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_teacher_or_above()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid()
        AND role IN ('super_admin', 'admin', 'kepala_sekolah', 'waka_kesiswaan', 'guru_piket', 'wali_kelas')
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Helper: get student_id for current user (siswa only)
CREATE OR REPLACE FUNCTION public.current_student_id()
RETURNS UUID AS $$
    SELECT id FROM public.students WHERE user_id = auth.uid() LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- ---------------- PROFILES ----------------
CREATE POLICY "Users can view own profile"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id);

CREATE POLICY "Admins can view all profiles"
    ON public.profiles FOR SELECT
    USING (public.is_admin_role());

CREATE POLICY "Teachers can view student profiles in their scope"
    ON public.profiles FOR SELECT
    USING (public.is_teacher_or_above());

CREATE POLICY "Users can update own profile (limited fields)"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (
        auth.uid() = id
        AND role = (SELECT role FROM public.profiles WHERE id = auth.uid())
    );

-- ---------------- STUDENTS ----------------
CREATE POLICY "Siswa can view own student record"
    ON public.students FOR SELECT
    USING (user_id = auth.uid());

CREATE POLICY "Admins and teachers can view students"
    ON public.students FOR SELECT
    USING (public.is_teacher_or_above());

CREATE POLICY "Admins can manage students"
    ON public.students FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role IN ('super_admin', 'admin')
        )
    );

-- ---------------- CLASSES ----------------
CREATE POLICY "Everyone authenticated can view classes"
    ON public.classes FOR SELECT
    USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins can manage classes"
    ON public.classes FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role IN ('super_admin', 'admin')
        )
    );

-- ---------------- SCHOOL YEARS ----------------
CREATE POLICY "Everyone authenticated can view school years"
    ON public.school_years FOR SELECT
    USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins can manage school years"
    ON public.school_years FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role IN ('super_admin', 'admin')
        )
    );

-- ---------------- ATTENDANCE SETTINGS ----------------
CREATE POLICY "Teachers and above can view settings"
    ON public.attendance_settings FOR SELECT
    USING (public.is_teacher_or_above());

CREATE POLICY "Admins can manage settings"
    ON public.attendance_settings FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role IN ('super_admin', 'admin')
        )
    );

-- ---------------- DUTY SCHEDULES ----------------
CREATE POLICY "Teachers can view own duty"
    ON public.duty_schedules FOR SELECT
    USING (teacher_id = auth.uid() OR public.is_teacher_or_above());

CREATE POLICY "Admins can manage duty schedules"
    ON public.duty_schedules FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role IN ('super_admin', 'admin')
        )
    );

-- ---------------- ATTENDANCE SESSIONS ----------------
CREATE POLICY "Teachers can view sessions they created or all if admin"
    ON public.attendance_sessions FOR SELECT
    USING (
        teacher_id = auth.uid()
        OR public.is_admin_role()
        OR EXISTS (
            SELECT 1 FROM public.attendance_records ar
            JOIN public.students s ON s.id = ar.student_id
            WHERE ar.session_id = attendance_sessions.id
            AND s.user_id = auth.uid()
        )
    );

CREATE POLICY "Guru piket can create own sessions"
    ON public.attendance_sessions FOR INSERT
    WITH CHECK (
        teacher_id = auth.uid()
        AND EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid()
            AND role IN ('super_admin', 'admin', 'guru_piket')
        )
    );

CREATE POLICY "Teachers can update own sessions"
    ON public.attendance_sessions FOR UPDATE
    USING (
        teacher_id = auth.uid()
        OR EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role IN ('super_admin', 'admin')
        )
    );

-- ---------------- QR TOKENS ----------------
CREATE POLICY "Teachers can view tokens of own sessions"
    ON public.qr_tokens FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.attendance_sessions
            WHERE id = qr_tokens.session_id
            AND (teacher_id = auth.uid() OR public.is_admin_role())
        )
    );

-- Note: QR token INSERT/UPDATE only via Edge Function (service role)

-- ---------------- ATTENDANCE RECORDS ----------------
CREATE POLICY "Siswa can view own attendance"
    ON public.attendance_records FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.students
            WHERE students.id = attendance_records.student_id
            AND students.user_id = auth.uid()
        )
    );

CREATE POLICY "Teachers and admins can view attendance"
    ON public.attendance_records FOR SELECT
    USING (public.is_teacher_or_above());

-- Note: INSERT only via Edge Function (submit-attendance)
-- Note: UPDATE (correction) only via Edge Function (correct-attendance-record)

-- ---------------- AUDIT LOGS ----------------
CREATE POLICY "Users can view own audit logs"
    ON public.audit_logs FOR SELECT
    USING (actor_id = auth.uid());

CREATE POLICY "Admins can view all audit logs"
    ON public.audit_logs FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid()
            AND role IN ('super_admin', 'admin', 'kepala_sekolah', 'waka_kesiswaan')
        )
    );

-- Audit logs are INSERT-only from application (via SECURITY DEFINER functions)

-- ============================================================================
-- REALTIME: Enable for relevant tables
-- ============================================================================

ALTER PUBLICATION supabase_realtime ADD TABLE public.attendance_records;
ALTER PUBLICATION supabase_realtime ADD TABLE public.attendance_sessions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.qr_tokens;

-- ============================================================================
-- SEED: Initial super admin (password must be set via Supabase Dashboard)
-- Note: This is a template. Actual user creation via Supabase Auth UI.
-- ============================================================================

-- Example metadata for super admin signup:
-- { "full_name": "Administrator", "role": "super_admin" }

-- ============================================================================
-- VIEWS: Helpful aggregated views
-- ============================================================================

CREATE OR REPLACE VIEW public.v_today_attendance_summary AS
SELECT
    s.id AS session_id,
    s.session_date,
    s.session_type,
    s.status,
    p.full_name AS teacher_name,
    COUNT(ar.id) AS total_present,
    COUNT(ar.id) FILTER (WHERE ar.status = 'hadir_tepat_waktu') AS on_time,
    COUNT(ar.id) FILTER (WHERE ar.status = 'terlambat') AS late,
    COUNT(ar.id) FILTER (WHERE ar.status = 'izin') AS permission,
    COUNT(ar.id) FILTER (WHERE ar.status = 'sakit') AS sick,
    COUNT(ar.id) FILTER (WHERE ar.status = 'alfa') AS absent
FROM public.attendance_sessions s
JOIN public.profiles p ON p.id = s.teacher_id
LEFT JOIN public.attendance_records ar ON ar.session_id = s.id
WHERE s.session_date = CURRENT_DATE
GROUP BY s.id, s.session_date, s.session_type, s.status, p.full_name;

COMMENT ON VIEW public.v_today_attendance_summary IS
    'Real-time summary of today attendance sessions';