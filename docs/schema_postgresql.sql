-- Dibuat dari migrasi Knex (termasuk riwayat migrasi)
--
-- PostgreSQL database dump
--

\restrict hiCgcujbkcNTBTKO3D3TymbSkO3c86jAHjc25bQNgY2pylip0VotnuMgDG0q7wr

-- Dumped from database version 16.15 (Ubuntu 16.15-0ubuntu0.24.04.1)
-- Dumped by pg_dump version 16.15 (Ubuntu 16.15-0ubuntu0.24.04.1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: academic_periods; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.academic_periods (
    id integer NOT NULL,
    academic_year character varying(9) NOT NULL,
    semester_type text NOT NULL,
    start_date date NOT NULL,
    end_date date NOT NULL,
    reregistration_open_at timestamp with time zone NOT NULL,
    reregistration_close_at timestamp with time zone NOT NULL,
    course_registration_open_at timestamp with time zone NOT NULL,
    course_registration_close_at timestamp with time zone NOT NULL,
    is_active boolean DEFAULT false NOT NULL,
    CONSTRAINT academic_periods_semester_type_check CHECK ((semester_type = ANY (ARRAY['ODD'::text, 'EVEN'::text, 'SHORT'::text]))),
    CONSTRAINT chk_periods_order CHECK (((end_date > start_date) AND (reregistration_close_at > reregistration_open_at) AND (course_registration_close_at > course_registration_open_at)))
);


--
-- Name: academic_periods_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.academic_periods_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: academic_periods_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.academic_periods_id_seq OWNED BY public.academic_periods.id;


--
-- Name: accounts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.accounts (
    id integer NOT NULL,
    username character varying(50) NOT NULL,
    email character varying(100) NOT NULL,
    password_hash character varying(255) NOT NULL,
    role text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    last_login_at timestamp with time zone,
    token_version integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT accounts_role_check CHECK ((role = ANY (ARRAY['STUDENT'::text, 'LECTURER'::text, 'ADMIN'::text])))
);


--
-- Name: accounts_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.accounts_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: accounts_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.accounts_id_seq OWNED BY public.accounts.id;


--
-- Name: activity_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.activity_categories (
    id integer NOT NULL,
    name character varying(50) NOT NULL
);


--
-- Name: activity_categories_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.activity_categories_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: activity_categories_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.activity_categories_id_seq OWNED BY public.activity_categories.id;


--
-- Name: activity_submissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.activity_submissions (
    id integer NOT NULL,
    student_id integer NOT NULL,
    activity_type character varying(60) NOT NULL,
    activity_group character varying(150) NOT NULL,
    "position" character varying(150) NOT NULL,
    activity_name character varying(250) NOT NULL,
    activity_time character varying(100) NOT NULL,
    level character varying(40) NOT NULL,
    file_name character varying(150) NOT NULL,
    file_url character varying(100) NOT NULL,
    status character varying(20) DEFAULT 'SUBMITTED'::character varying NOT NULL,
    created_at timestamp with time zone NOT NULL,
    activity_id integer,
    reviewed_by integer,
    reviewed_at timestamp with time zone,
    review_note character varying(255)
);


--
-- Name: activity_submissions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.activity_submissions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: activity_submissions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.activity_submissions_id_seq OWNED BY public.activity_submissions.id;


--
-- Name: attendances; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.attendances (
    id integer NOT NULL,
    meeting_id integer NOT NULL,
    enrollment_id integer NOT NULL,
    status text NOT NULL,
    attended_at timestamp with time zone,
    CONSTRAINT attendances_status_check CHECK ((status = ANY (ARRAY['PRESENT'::text, 'EXCUSED'::text, 'SICK'::text, 'ABSENT'::text])))
);


--
-- Name: attendances_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.attendances_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: attendances_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.attendances_id_seq OWNED BY public.attendances.id;


--
-- Name: class_files; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.class_files (
    id integer NOT NULL,
    class_id integer NOT NULL,
    file_name character varying(150) NOT NULL,
    file_url character varying(255) NOT NULL,
    uploaded_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    is_rps boolean DEFAULT false NOT NULL
);


--
-- Name: class_files_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.class_files_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: class_files_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.class_files_id_seq OWNED BY public.class_files.id;


--
-- Name: class_lecturers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.class_lecturers (
    id integer NOT NULL,
    class_id integer NOT NULL,
    lecturer_id integer NOT NULL,
    role text NOT NULL,
    CONSTRAINT class_lecturers_role_check CHECK ((role = ANY (ARRAY['COORDINATOR'::text, 'MEMBER'::text])))
);


--
-- Name: class_lecturers_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.class_lecturers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: class_lecturers_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.class_lecturers_id_seq OWNED BY public.class_lecturers.id;


--
-- Name: class_schedules; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.class_schedules (
    id integer NOT NULL,
    class_id integer NOT NULL,
    room_id integer NOT NULL,
    day_of_week smallint NOT NULL,
    start_time time without time zone NOT NULL,
    end_time time without time zone NOT NULL,
    CONSTRAINT chk_schedules_day CHECK (((day_of_week >= 1) AND (day_of_week <= 7))),
    CONSTRAINT chk_schedules_time CHECK ((end_time > start_time))
);


--
-- Name: class_schedules_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.class_schedules_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: class_schedules_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.class_schedules_id_seq OWNED BY public.class_schedules.id;


--
-- Name: classes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.classes (
    id integer NOT NULL,
    course_id integer NOT NULL,
    academic_period_id integer NOT NULL,
    class_code character varying(5) NOT NULL,
    quota smallint NOT NULL,
    CONSTRAINT chk_classes_quota CHECK ((quota > 0))
);


--
-- Name: classes_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.classes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: classes_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.classes_id_seq OWNED BY public.classes.id;


--
-- Name: course_enrollments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.course_enrollments (
    id integer NOT NULL,
    student_id integer NOT NULL,
    class_id integer NOT NULL,
    take_type text DEFAULT 'NEW'::text NOT NULL,
    status text DEFAULT 'SUBMITTED'::text NOT NULL,
    approved_by integer,
    approved_at timestamp with time zone,
    note character varying(100),
    enrolled_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT course_enrollments_status_check CHECK ((status = ANY (ARRAY['SUBMITTED'::text, 'APPROVED'::text, 'REJECTED'::text, 'CANCELLED'::text]))),
    CONSTRAINT course_enrollments_take_type_check CHECK ((take_type = ANY (ARRAY['NEW'::text, 'REPEAT'::text])))
);


--
-- Name: course_enrollments_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.course_enrollments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: course_enrollments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.course_enrollments_id_seq OWNED BY public.course_enrollments.id;


--
-- Name: courses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.courses (
    id integer NOT NULL,
    code character varying(15) NOT NULL,
    study_program_id integer NOT NULL,
    name character varying(150) NOT NULL,
    credits smallint NOT NULL,
    theory_credits smallint NOT NULL,
    practice_credits smallint NOT NULL,
    recommended_semester smallint NOT NULL,
    CONSTRAINT courses_credits_sum CHECK ((credits = (theory_credits + practice_credits)))
);


--
-- Name: courses_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.courses_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: courses_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.courses_id_seq OWNED BY public.courses.id;


--
-- Name: faculties; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.faculties (
    id integer NOT NULL,
    code character varying(10) NOT NULL,
    name character varying(100) NOT NULL
);


--
-- Name: faculties_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.faculties_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: faculties_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.faculties_id_seq OWNED BY public.faculties.id;


--
-- Name: grade_scales; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.grade_scales (
    id integer NOT NULL,
    letter character varying(2) NOT NULL,
    grade_point numeric(3,2) NOT NULL,
    min_score numeric(5,2) NOT NULL,
    max_score numeric(5,2) NOT NULL,
    CONSTRAINT chk_scales_range CHECK ((((grade_point >= (0)::numeric) AND (grade_point <= (4)::numeric)) AND (min_score >= (0)::numeric) AND (max_score <= (100)::numeric) AND (min_score <= max_score)))
);


--
-- Name: grade_scales_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.grade_scales_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: grade_scales_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.grade_scales_id_seq OWNED BY public.grade_scales.id;


--
-- Name: grades; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.grades (
    id integer NOT NULL,
    enrollment_id integer NOT NULL,
    grade_scale_id integer NOT NULL,
    score numeric(5,2) NOT NULL,
    letter_snapshot character varying(2) NOT NULL,
    grade_point_snapshot numeric(3,2) NOT NULL,
    credits_snapshot smallint NOT NULL,
    entered_by integer,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_grades_score CHECK (((score >= (0)::numeric) AND (score <= (100)::numeric)))
);


--
-- Name: grades_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.grades_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: grades_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.grades_id_seq OWNED BY public.grades.id;


--
-- Name: invoice_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invoice_items (
    id integer NOT NULL,
    invoice_id integer NOT NULL,
    component_name character varying(100) NOT NULL,
    amount numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    CONSTRAINT chk_items_amount CHECK ((amount >= (0)::numeric))
);


--
-- Name: invoice_items_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.invoice_items_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: invoice_items_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.invoice_items_id_seq OWNED BY public.invoice_items.id;


--
-- Name: invoices; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invoices (
    id integer NOT NULL,
    student_id integer NOT NULL,
    academic_period_id integer NOT NULL,
    invoice_number character varying(30) NOT NULL,
    invoice_type text NOT NULL,
    due_date date,
    total_amount numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    status text DEFAULT 'UNPAID'::text NOT NULL,
    paid_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_invoices_total CHECK ((total_amount >= (0)::numeric)),
    CONSTRAINT invoices_invoice_type_check CHECK ((invoice_type = ANY (ARRAY['REGISTRATION'::text, 'TUITION'::text]))),
    CONSTRAINT invoices_status_check CHECK ((status = ANY (ARRAY['UNPAID'::text, 'PAID'::text, 'CANCELLED'::text])))
);


--
-- Name: invoices_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.invoices_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: invoices_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.invoices_id_seq OWNED BY public.invoices.id;


--
-- Name: knex_migrations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.knex_migrations (
    id integer NOT NULL,
    name character varying(255),
    batch integer,
    migration_time timestamp with time zone
);


--
-- Name: knex_migrations_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.knex_migrations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: knex_migrations_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.knex_migrations_id_seq OWNED BY public.knex_migrations.id;


--
-- Name: knex_migrations_lock; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.knex_migrations_lock (
    index integer NOT NULL,
    is_locked integer
);


--
-- Name: knex_migrations_lock_index_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.knex_migrations_lock_index_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: knex_migrations_lock_index_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.knex_migrations_lock_index_seq OWNED BY public.knex_migrations_lock.index;


--
-- Name: lecturers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lecturers (
    id integer NOT NULL,
    account_id integer NOT NULL,
    code character varying(10) NOT NULL,
    national_lecturer_number character varying(20) NOT NULL,
    name character varying(100) NOT NULL
);


--
-- Name: lecturers_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.lecturers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: lecturers_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.lecturers_id_seq OWNED BY public.lecturers.id;


--
-- Name: meeting_feedbacks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.meeting_feedbacks (
    id integer NOT NULL,
    meeting_id integer NOT NULL,
    enrollment_id integer NOT NULL,
    content character varying(500) NOT NULL,
    updated_at timestamp with time zone NOT NULL
);


--
-- Name: meeting_feedbacks_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.meeting_feedbacks_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: meeting_feedbacks_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.meeting_feedbacks_id_seq OWNED BY public.meeting_feedbacks.id;


--
-- Name: meetings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.meetings (
    id integer NOT NULL,
    class_id integer NOT NULL,
    meeting_number smallint NOT NULL,
    meeting_date date NOT NULL,
    topic character varying(200) NOT NULL,
    attendance_opened_at timestamp with time zone,
    attendance_closed_at timestamp with time zone,
    material_url character varying(500),
    meet_url character varying(500)
);


--
-- Name: meetings_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.meetings_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: meetings_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.meetings_id_seq OWNED BY public.meetings.id;


--
-- Name: password_reset_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.password_reset_tokens (
    id integer NOT NULL,
    account_id integer NOT NULL,
    token_hash character varying(255) NOT NULL,
    expired_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: password_reset_tokens_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.password_reset_tokens_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: password_reset_tokens_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.password_reset_tokens_id_seq OWNED BY public.password_reset_tokens.id;


--
-- Name: payments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payments (
    id integer NOT NULL,
    virtual_account_id integer NOT NULL,
    paid_at timestamp with time zone NOT NULL,
    amount numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    channel character varying(50) NOT NULL,
    bank_reference character varying(50) NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_payments_amount CHECK ((amount > (0)::numeric))
);


--
-- Name: payments_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.payments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: payments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.payments_id_seq OWNED BY public.payments.id;


--
-- Name: report_documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.report_documents (
    id integer NOT NULL,
    document_number character varying(40) NOT NULL,
    generated_by integer NOT NULL,
    student_id integer,
    filters character varying(255),
    generated_at timestamp with time zone NOT NULL
);


--
-- Name: report_documents_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.report_documents_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: report_documents_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.report_documents_id_seq OWNED BY public.report_documents.id;


--
-- Name: reregistrations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.reregistrations (
    id integer NOT NULL,
    student_id integer NOT NULL,
    academic_period_id integer NOT NULL,
    semester_number smallint NOT NULL,
    max_credits smallint NOT NULL,
    status text DEFAULT 'NOT_COMPLETED'::text NOT NULL,
    registered_at timestamp with time zone,
    CONSTRAINT reregistrations_status_check CHECK ((status = ANY (ARRAY['NOT_COMPLETED'::text, 'COMPLETED'::text])))
);


--
-- Name: reregistrations_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.reregistrations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: reregistrations_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.reregistrations_id_seq OWNED BY public.reregistrations.id;


--
-- Name: rooms; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rooms (
    id integer NOT NULL,
    code character varying(20) NOT NULL,
    name character varying(50) NOT NULL,
    capacity smallint NOT NULL,
    CONSTRAINT chk_rooms_capacity CHECK ((capacity > 0))
);


--
-- Name: rooms_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.rooms_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: rooms_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.rooms_id_seq OWNED BY public.rooms.id;


--
-- Name: student_activities; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_activities (
    id integer NOT NULL,
    student_id integer NOT NULL,
    category_id integer NOT NULL,
    activity_name character varying(150) NOT NULL,
    activity_date date NOT NULL,
    points integer NOT NULL,
    note character varying(255),
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_activities_points CHECK ((points > 0))
);


--
-- Name: student_activities_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.student_activities_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: student_activities_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.student_activities_id_seq OWNED BY public.student_activities.id;


--
-- Name: student_administrations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_administrations (
    id integer NOT NULL,
    student_id integer NOT NULL,
    birth_place character varying(50),
    birth_date date,
    family_card_number text,
    national_id_number text,
    national_id_hash character varying(64),
    phone_number character varying(20),
    contact_email character varying(100),
    bank_account_number text,
    bank_name character varying(50),
    bank_account_holder character varying(100),
    holder_relationship character varying(50),
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: student_administrations_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.student_administrations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: student_administrations_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.student_administrations_id_seq OWNED BY public.student_administrations.id;


--
-- Name: students; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.students (
    id integer NOT NULL,
    nim character varying(15) NOT NULL,
    study_program_id integer NOT NULL,
    account_id integer NOT NULL,
    advisor_id integer NOT NULL,
    name character varying(100) NOT NULL,
    intake_year smallint NOT NULL,
    academic_status text DEFAULT 'ACTIVE'::text NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT students_academic_status_check CHECK ((academic_status = ANY (ARRAY['ACTIVE'::text, 'ON_LEAVE'::text, 'INACTIVE'::text, 'GRADUATED'::text, 'DROPPED_OUT'::text])))
);


--
-- Name: students_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.students_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: students_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.students_id_seq OWNED BY public.students.id;


--
-- Name: study_programs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.study_programs (
    id integer NOT NULL,
    faculty_id integer NOT NULL,
    code character varying(10) NOT NULL,
    name character varying(100) NOT NULL,
    degree_level text NOT NULL,
    required_credits smallint DEFAULT '144'::smallint NOT NULL,
    registration_fee numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    fee_per_credit numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    CONSTRAINT chk_programs_values CHECK (((required_credits > 0) AND (registration_fee >= (0)::numeric) AND (fee_per_credit >= (0)::numeric))),
    CONSTRAINT study_programs_degree_level_check CHECK ((degree_level = ANY (ARRAY['D3'::text, 'D4'::text, 'S1'::text, 'S2'::text, 'S3'::text])))
);


--
-- Name: study_programs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.study_programs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: study_programs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.study_programs_id_seq OWNED BY public.study_programs.id;


--
-- Name: virtual_accounts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.virtual_accounts (
    id integer NOT NULL,
    invoice_id integer NOT NULL,
    va_number character varying(20) NOT NULL,
    amount numeric(12,2) DEFAULT '0'::numeric NOT NULL,
    expired_at timestamp with time zone NOT NULL,
    status text DEFAULT 'ACTIVE'::text NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_va_amount CHECK ((amount > (0)::numeric)),
    CONSTRAINT virtual_accounts_status_check CHECK ((status = ANY (ARRAY['ACTIVE'::text, 'EXPIRED'::text, 'PAID'::text, 'CANCELLED'::text])))
);


--
-- Name: virtual_accounts_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.virtual_accounts_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: virtual_accounts_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.virtual_accounts_id_seq OWNED BY public.virtual_accounts.id;


--
-- Name: academic_periods id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_periods ALTER COLUMN id SET DEFAULT nextval('public.academic_periods_id_seq'::regclass);


--
-- Name: accounts id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts ALTER COLUMN id SET DEFAULT nextval('public.accounts_id_seq'::regclass);


--
-- Name: activity_categories id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_categories ALTER COLUMN id SET DEFAULT nextval('public.activity_categories_id_seq'::regclass);


--
-- Name: activity_submissions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_submissions ALTER COLUMN id SET DEFAULT nextval('public.activity_submissions_id_seq'::regclass);


--
-- Name: attendances id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendances ALTER COLUMN id SET DEFAULT nextval('public.attendances_id_seq'::regclass);


--
-- Name: class_files id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.class_files ALTER COLUMN id SET DEFAULT nextval('public.class_files_id_seq'::regclass);


--
-- Name: class_lecturers id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.class_lecturers ALTER COLUMN id SET DEFAULT nextval('public.class_lecturers_id_seq'::regclass);


--
-- Name: class_schedules id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.class_schedules ALTER COLUMN id SET DEFAULT nextval('public.class_schedules_id_seq'::regclass);


--
-- Name: classes id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.classes ALTER COLUMN id SET DEFAULT nextval('public.classes_id_seq'::regclass);


--
-- Name: course_enrollments id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_enrollments ALTER COLUMN id SET DEFAULT nextval('public.course_enrollments_id_seq'::regclass);


--
-- Name: courses id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courses ALTER COLUMN id SET DEFAULT nextval('public.courses_id_seq'::regclass);


--
-- Name: faculties id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faculties ALTER COLUMN id SET DEFAULT nextval('public.faculties_id_seq'::regclass);


--
-- Name: grade_scales id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grade_scales ALTER COLUMN id SET DEFAULT nextval('public.grade_scales_id_seq'::regclass);


--
-- Name: grades id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grades ALTER COLUMN id SET DEFAULT nextval('public.grades_id_seq'::regclass);


--
-- Name: invoice_items id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_items ALTER COLUMN id SET DEFAULT nextval('public.invoice_items_id_seq'::regclass);


--
-- Name: invoices id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices ALTER COLUMN id SET DEFAULT nextval('public.invoices_id_seq'::regclass);


--
-- Name: knex_migrations id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knex_migrations ALTER COLUMN id SET DEFAULT nextval('public.knex_migrations_id_seq'::regclass);


--
-- Name: knex_migrations_lock index; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knex_migrations_lock ALTER COLUMN index SET DEFAULT nextval('public.knex_migrations_lock_index_seq'::regclass);


--
-- Name: lecturers id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lecturers ALTER COLUMN id SET DEFAULT nextval('public.lecturers_id_seq'::regclass);


--
-- Name: meeting_feedbacks id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.meeting_feedbacks ALTER COLUMN id SET DEFAULT nextval('public.meeting_feedbacks_id_seq'::regclass);


--
-- Name: meetings id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.meetings ALTER COLUMN id SET DEFAULT nextval('public.meetings_id_seq'::regclass);


--
-- Name: password_reset_tokens id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.password_reset_tokens ALTER COLUMN id SET DEFAULT nextval('public.password_reset_tokens_id_seq'::regclass);


--
-- Name: payments id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments ALTER COLUMN id SET DEFAULT nextval('public.payments_id_seq'::regclass);


--
-- Name: report_documents id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.report_documents ALTER COLUMN id SET DEFAULT nextval('public.report_documents_id_seq'::regclass);


--
-- Name: reregistrations id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reregistrations ALTER COLUMN id SET DEFAULT nextval('public.reregistrations_id_seq'::regclass);


--
-- Name: rooms id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rooms ALTER COLUMN id SET DEFAULT nextval('public.rooms_id_seq'::regclass);


--
-- Name: student_activities id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_activities ALTER COLUMN id SET DEFAULT nextval('public.student_activities_id_seq'::regclass);


--
-- Name: student_administrations id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_administrations ALTER COLUMN id SET DEFAULT nextval('public.student_administrations_id_seq'::regclass);


--
-- Name: students id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students ALTER COLUMN id SET DEFAULT nextval('public.students_id_seq'::regclass);


--
-- Name: study_programs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_programs ALTER COLUMN id SET DEFAULT nextval('public.study_programs_id_seq'::regclass);


--
-- Name: virtual_accounts id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.virtual_accounts ALTER COLUMN id SET DEFAULT nextval('public.virtual_accounts_id_seq'::regclass);


--
-- Name: academic_periods academic_periods_academic_year_semester_type_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_periods
    ADD CONSTRAINT academic_periods_academic_year_semester_type_unique UNIQUE (academic_year, semester_type);


--
-- Name: academic_periods academic_periods_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_periods
    ADD CONSTRAINT academic_periods_pkey PRIMARY KEY (id);


--
-- Name: accounts accounts_email_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_email_unique UNIQUE (email);


--
-- Name: accounts accounts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_pkey PRIMARY KEY (id);


--
-- Name: accounts accounts_username_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_username_unique UNIQUE (username);


--
-- Name: activity_categories activity_categories_name_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_categories
    ADD CONSTRAINT activity_categories_name_unique UNIQUE (name);


--
-- Name: activity_categories activity_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_categories
    ADD CONSTRAINT activity_categories_pkey PRIMARY KEY (id);


--
-- Name: activity_submissions activity_submissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_submissions
    ADD CONSTRAINT activity_submissions_pkey PRIMARY KEY (id);


--
-- Name: attendances attendances_meeting_id_enrollment_id_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendances
    ADD CONSTRAINT attendances_meeting_id_enrollment_id_unique UNIQUE (meeting_id, enrollment_id);


--
-- Name: attendances attendances_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendances
    ADD CONSTRAINT attendances_pkey PRIMARY KEY (id);


--
-- Name: class_files class_files_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.class_files
    ADD CONSTRAINT class_files_pkey PRIMARY KEY (id);


--
-- Name: class_lecturers class_lecturers_class_id_lecturer_id_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.class_lecturers
    ADD CONSTRAINT class_lecturers_class_id_lecturer_id_unique UNIQUE (class_id, lecturer_id);


--
-- Name: class_lecturers class_lecturers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.class_lecturers
    ADD CONSTRAINT class_lecturers_pkey PRIMARY KEY (id);


--
-- Name: class_schedules class_schedules_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.class_schedules
    ADD CONSTRAINT class_schedules_pkey PRIMARY KEY (id);


--
-- Name: classes classes_course_id_academic_period_id_class_code_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.classes
    ADD CONSTRAINT classes_course_id_academic_period_id_class_code_unique UNIQUE (course_id, academic_period_id, class_code);


--
-- Name: classes classes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.classes
    ADD CONSTRAINT classes_pkey PRIMARY KEY (id);


--
-- Name: course_enrollments course_enrollments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_enrollments
    ADD CONSTRAINT course_enrollments_pkey PRIMARY KEY (id);


--
-- Name: course_enrollments course_enrollments_student_id_class_id_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_enrollments
    ADD CONSTRAINT course_enrollments_student_id_class_id_unique UNIQUE (student_id, class_id);


--
-- Name: courses courses_code_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courses
    ADD CONSTRAINT courses_code_unique UNIQUE (code);


--
-- Name: courses courses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courses
    ADD CONSTRAINT courses_pkey PRIMARY KEY (id);


--
-- Name: faculties faculties_code_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faculties
    ADD CONSTRAINT faculties_code_unique UNIQUE (code);


--
-- Name: faculties faculties_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faculties
    ADD CONSTRAINT faculties_pkey PRIMARY KEY (id);


--
-- Name: grade_scales grade_scales_letter_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grade_scales
    ADD CONSTRAINT grade_scales_letter_unique UNIQUE (letter);


--
-- Name: grade_scales grade_scales_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grade_scales
    ADD CONSTRAINT grade_scales_pkey PRIMARY KEY (id);


--
-- Name: grades grades_enrollment_id_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grades
    ADD CONSTRAINT grades_enrollment_id_unique UNIQUE (enrollment_id);


--
-- Name: grades grades_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grades
    ADD CONSTRAINT grades_pkey PRIMARY KEY (id);


--
-- Name: invoice_items invoice_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_items
    ADD CONSTRAINT invoice_items_pkey PRIMARY KEY (id);


--
-- Name: invoices invoices_invoice_number_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_invoice_number_unique UNIQUE (invoice_number);


--
-- Name: invoices invoices_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_pkey PRIMARY KEY (id);


--
-- Name: knex_migrations_lock knex_migrations_lock_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knex_migrations_lock
    ADD CONSTRAINT knex_migrations_lock_pkey PRIMARY KEY (index);


--
-- Name: knex_migrations knex_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knex_migrations
    ADD CONSTRAINT knex_migrations_pkey PRIMARY KEY (id);


--
-- Name: lecturers lecturers_account_id_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lecturers
    ADD CONSTRAINT lecturers_account_id_unique UNIQUE (account_id);


--
-- Name: lecturers lecturers_code_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lecturers
    ADD CONSTRAINT lecturers_code_unique UNIQUE (code);


--
-- Name: lecturers lecturers_national_lecturer_number_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lecturers
    ADD CONSTRAINT lecturers_national_lecturer_number_unique UNIQUE (national_lecturer_number);


--
-- Name: lecturers lecturers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lecturers
    ADD CONSTRAINT lecturers_pkey PRIMARY KEY (id);


--
-- Name: meeting_feedbacks meeting_feedbacks_meeting_id_enrollment_id_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.meeting_feedbacks
    ADD CONSTRAINT meeting_feedbacks_meeting_id_enrollment_id_unique UNIQUE (meeting_id, enrollment_id);


--
-- Name: meeting_feedbacks meeting_feedbacks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.meeting_feedbacks
    ADD CONSTRAINT meeting_feedbacks_pkey PRIMARY KEY (id);


--
-- Name: meetings meetings_class_id_meeting_number_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.meetings
    ADD CONSTRAINT meetings_class_id_meeting_number_unique UNIQUE (class_id, meeting_number);


--
-- Name: meetings meetings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.meetings
    ADD CONSTRAINT meetings_pkey PRIMARY KEY (id);


--
-- Name: password_reset_tokens password_reset_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_pkey PRIMARY KEY (id);


--
-- Name: payments payments_bank_reference_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_bank_reference_unique UNIQUE (bank_reference);


--
-- Name: payments payments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_pkey PRIMARY KEY (id);


--
-- Name: report_documents report_documents_document_number_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.report_documents
    ADD CONSTRAINT report_documents_document_number_unique UNIQUE (document_number);


--
-- Name: report_documents report_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.report_documents
    ADD CONSTRAINT report_documents_pkey PRIMARY KEY (id);


--
-- Name: reregistrations reregistrations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reregistrations
    ADD CONSTRAINT reregistrations_pkey PRIMARY KEY (id);


--
-- Name: reregistrations reregistrations_student_id_academic_period_id_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reregistrations
    ADD CONSTRAINT reregistrations_student_id_academic_period_id_unique UNIQUE (student_id, academic_period_id);


--
-- Name: rooms rooms_code_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rooms
    ADD CONSTRAINT rooms_code_unique UNIQUE (code);


--
-- Name: rooms rooms_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rooms
    ADD CONSTRAINT rooms_pkey PRIMARY KEY (id);


--
-- Name: student_activities student_activities_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_activities
    ADD CONSTRAINT student_activities_pkey PRIMARY KEY (id);


--
-- Name: student_administrations student_administrations_national_id_hash_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_administrations
    ADD CONSTRAINT student_administrations_national_id_hash_unique UNIQUE (national_id_hash);


--
-- Name: student_administrations student_administrations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_administrations
    ADD CONSTRAINT student_administrations_pkey PRIMARY KEY (id);


--
-- Name: student_administrations student_administrations_student_id_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_administrations
    ADD CONSTRAINT student_administrations_student_id_unique UNIQUE (student_id);


--
-- Name: students students_account_id_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_account_id_unique UNIQUE (account_id);


--
-- Name: students students_nim_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_nim_unique UNIQUE (nim);


--
-- Name: students students_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_pkey PRIMARY KEY (id);


--
-- Name: study_programs study_programs_code_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_programs
    ADD CONSTRAINT study_programs_code_unique UNIQUE (code);


--
-- Name: study_programs study_programs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_programs
    ADD CONSTRAINT study_programs_pkey PRIMARY KEY (id);


--
-- Name: virtual_accounts virtual_accounts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.virtual_accounts
    ADD CONSTRAINT virtual_accounts_pkey PRIMARY KEY (id);


--
-- Name: virtual_accounts virtual_accounts_va_number_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.virtual_accounts
    ADD CONSTRAINT virtual_accounts_va_number_unique UNIQUE (va_number);


--
-- Name: activity_submissions_activity_id_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX activity_submissions_activity_id_index ON public.activity_submissions USING btree (activity_id);


--
-- Name: activity_submissions_reviewed_by_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX activity_submissions_reviewed_by_index ON public.activity_submissions USING btree (reviewed_by);


--
-- Name: activity_submissions_student_id_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX activity_submissions_student_id_index ON public.activity_submissions USING btree (student_id);


--
-- Name: idx_attendances_enrollment_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_attendances_enrollment_id ON public.attendances USING btree (enrollment_id);


--
-- Name: idx_class_files_class_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_class_files_class_id ON public.class_files USING btree (class_id);


--
-- Name: idx_class_lecturers_lecturer_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_class_lecturers_lecturer_id ON public.class_lecturers USING btree (lecturer_id);


--
-- Name: idx_class_schedules_class_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_class_schedules_class_id ON public.class_schedules USING btree (class_id);


--
-- Name: idx_class_schedules_room_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_class_schedules_room_id ON public.class_schedules USING btree (room_id);


--
-- Name: idx_classes_academic_period_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_classes_academic_period_id ON public.classes USING btree (academic_period_id);


--
-- Name: idx_course_enrollments_approved_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_course_enrollments_approved_by ON public.course_enrollments USING btree (approved_by);


--
-- Name: idx_course_enrollments_class_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_course_enrollments_class_id ON public.course_enrollments USING btree (class_id);


--
-- Name: idx_courses_study_program_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_courses_study_program_id ON public.courses USING btree (study_program_id);


--
-- Name: idx_grades_entered_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_grades_entered_by ON public.grades USING btree (entered_by);


--
-- Name: idx_grades_grade_scale_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_grades_grade_scale_id ON public.grades USING btree (grade_scale_id);


--
-- Name: idx_invoice_items_invoice_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoice_items_invoice_id ON public.invoice_items USING btree (invoice_id);


--
-- Name: idx_invoices_academic_period_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoices_academic_period_id ON public.invoices USING btree (academic_period_id);


--
-- Name: idx_invoices_student_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoices_student_id ON public.invoices USING btree (student_id);


--
-- Name: idx_password_reset_tokens_account_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_password_reset_tokens_account_id ON public.password_reset_tokens USING btree (account_id);


--
-- Name: idx_payments_virtual_account_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payments_virtual_account_id ON public.payments USING btree (virtual_account_id);


--
-- Name: idx_reregistrations_academic_period_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_reregistrations_academic_period_id ON public.reregistrations USING btree (academic_period_id);


--
-- Name: idx_student_activities_category_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_activities_category_id ON public.student_activities USING btree (category_id);


--
-- Name: idx_student_activities_student_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_activities_student_id ON public.student_activities USING btree (student_id);


--
-- Name: idx_students_advisor_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_students_advisor_id ON public.students USING btree (advisor_id);


--
-- Name: idx_students_study_program_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_students_study_program_id ON public.students USING btree (study_program_id);


--
-- Name: idx_study_programs_faculty_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_programs_faculty_id ON public.study_programs USING btree (faculty_id);


--
-- Name: idx_virtual_accounts_invoice_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_virtual_accounts_invoice_id ON public.virtual_accounts USING btree (invoice_id);


--
-- Name: meeting_feedbacks_enrollment_id_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX meeting_feedbacks_enrollment_id_index ON public.meeting_feedbacks USING btree (enrollment_id);


--
-- Name: password_reset_tokens_token_hash_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX password_reset_tokens_token_hash_index ON public.password_reset_tokens USING btree (token_hash);


--
-- Name: report_documents_generated_by_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX report_documents_generated_by_index ON public.report_documents USING btree (generated_by);


--
-- Name: report_documents_student_id_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX report_documents_student_id_index ON public.report_documents USING btree (student_id);


--
-- Name: activity_submissions activity_submissions_activity_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_submissions
    ADD CONSTRAINT activity_submissions_activity_id_foreign FOREIGN KEY (activity_id) REFERENCES public.student_activities(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: activity_submissions activity_submissions_reviewed_by_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_submissions
    ADD CONSTRAINT activity_submissions_reviewed_by_foreign FOREIGN KEY (reviewed_by) REFERENCES public.accounts(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: activity_submissions activity_submissions_student_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_submissions
    ADD CONSTRAINT activity_submissions_student_id_foreign FOREIGN KEY (student_id) REFERENCES public.students(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: attendances attendances_enrollment_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendances
    ADD CONSTRAINT attendances_enrollment_id_foreign FOREIGN KEY (enrollment_id) REFERENCES public.course_enrollments(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: attendances attendances_meeting_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendances
    ADD CONSTRAINT attendances_meeting_id_foreign FOREIGN KEY (meeting_id) REFERENCES public.meetings(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: class_files class_files_class_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.class_files
    ADD CONSTRAINT class_files_class_id_foreign FOREIGN KEY (class_id) REFERENCES public.classes(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: class_lecturers class_lecturers_class_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.class_lecturers
    ADD CONSTRAINT class_lecturers_class_id_foreign FOREIGN KEY (class_id) REFERENCES public.classes(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: class_lecturers class_lecturers_lecturer_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.class_lecturers
    ADD CONSTRAINT class_lecturers_lecturer_id_foreign FOREIGN KEY (lecturer_id) REFERENCES public.lecturers(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: class_schedules class_schedules_class_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.class_schedules
    ADD CONSTRAINT class_schedules_class_id_foreign FOREIGN KEY (class_id) REFERENCES public.classes(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: class_schedules class_schedules_room_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.class_schedules
    ADD CONSTRAINT class_schedules_room_id_foreign FOREIGN KEY (room_id) REFERENCES public.rooms(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: classes classes_academic_period_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.classes
    ADD CONSTRAINT classes_academic_period_id_foreign FOREIGN KEY (academic_period_id) REFERENCES public.academic_periods(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: classes classes_course_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.classes
    ADD CONSTRAINT classes_course_id_foreign FOREIGN KEY (course_id) REFERENCES public.courses(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: course_enrollments course_enrollments_approved_by_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_enrollments
    ADD CONSTRAINT course_enrollments_approved_by_foreign FOREIGN KEY (approved_by) REFERENCES public.lecturers(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: course_enrollments course_enrollments_class_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_enrollments
    ADD CONSTRAINT course_enrollments_class_id_foreign FOREIGN KEY (class_id) REFERENCES public.classes(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: course_enrollments course_enrollments_student_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_enrollments
    ADD CONSTRAINT course_enrollments_student_id_foreign FOREIGN KEY (student_id) REFERENCES public.students(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: courses courses_study_program_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courses
    ADD CONSTRAINT courses_study_program_id_foreign FOREIGN KEY (study_program_id) REFERENCES public.study_programs(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: grades grades_enrollment_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grades
    ADD CONSTRAINT grades_enrollment_id_foreign FOREIGN KEY (enrollment_id) REFERENCES public.course_enrollments(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: grades grades_entered_by_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grades
    ADD CONSTRAINT grades_entered_by_foreign FOREIGN KEY (entered_by) REFERENCES public.lecturers(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: grades grades_grade_scale_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.grades
    ADD CONSTRAINT grades_grade_scale_id_foreign FOREIGN KEY (grade_scale_id) REFERENCES public.grade_scales(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: invoice_items invoice_items_invoice_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_items
    ADD CONSTRAINT invoice_items_invoice_id_foreign FOREIGN KEY (invoice_id) REFERENCES public.invoices(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: invoices invoices_academic_period_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_academic_period_id_foreign FOREIGN KEY (academic_period_id) REFERENCES public.academic_periods(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: invoices invoices_student_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_student_id_foreign FOREIGN KEY (student_id) REFERENCES public.students(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: lecturers lecturers_account_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lecturers
    ADD CONSTRAINT lecturers_account_id_foreign FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: meeting_feedbacks meeting_feedbacks_enrollment_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.meeting_feedbacks
    ADD CONSTRAINT meeting_feedbacks_enrollment_id_foreign FOREIGN KEY (enrollment_id) REFERENCES public.course_enrollments(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: meeting_feedbacks meeting_feedbacks_meeting_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.meeting_feedbacks
    ADD CONSTRAINT meeting_feedbacks_meeting_id_foreign FOREIGN KEY (meeting_id) REFERENCES public.meetings(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: meetings meetings_class_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.meetings
    ADD CONSTRAINT meetings_class_id_foreign FOREIGN KEY (class_id) REFERENCES public.classes(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: password_reset_tokens password_reset_tokens_account_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_account_id_foreign FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: payments payments_virtual_account_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_virtual_account_id_foreign FOREIGN KEY (virtual_account_id) REFERENCES public.virtual_accounts(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: report_documents report_documents_generated_by_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.report_documents
    ADD CONSTRAINT report_documents_generated_by_foreign FOREIGN KEY (generated_by) REFERENCES public.accounts(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: report_documents report_documents_student_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.report_documents
    ADD CONSTRAINT report_documents_student_id_foreign FOREIGN KEY (student_id) REFERENCES public.students(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: reregistrations reregistrations_academic_period_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reregistrations
    ADD CONSTRAINT reregistrations_academic_period_id_foreign FOREIGN KEY (academic_period_id) REFERENCES public.academic_periods(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: reregistrations reregistrations_student_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reregistrations
    ADD CONSTRAINT reregistrations_student_id_foreign FOREIGN KEY (student_id) REFERENCES public.students(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: student_activities student_activities_category_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_activities
    ADD CONSTRAINT student_activities_category_id_foreign FOREIGN KEY (category_id) REFERENCES public.activity_categories(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: student_activities student_activities_student_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_activities
    ADD CONSTRAINT student_activities_student_id_foreign FOREIGN KEY (student_id) REFERENCES public.students(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: student_administrations student_administrations_student_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_administrations
    ADD CONSTRAINT student_administrations_student_id_foreign FOREIGN KEY (student_id) REFERENCES public.students(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: students students_account_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_account_id_foreign FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: students students_advisor_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_advisor_id_foreign FOREIGN KEY (advisor_id) REFERENCES public.lecturers(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: students students_study_program_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_study_program_id_foreign FOREIGN KEY (study_program_id) REFERENCES public.study_programs(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: study_programs study_programs_faculty_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_programs
    ADD CONSTRAINT study_programs_faculty_id_foreign FOREIGN KEY (faculty_id) REFERENCES public.faculties(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: virtual_accounts virtual_accounts_invoice_id_foreign; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.virtual_accounts
    ADD CONSTRAINT virtual_accounts_invoice_id_foreign FOREIGN KEY (invoice_id) REFERENCES public.invoices(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- PostgreSQL database dump complete
--

\unrestrict hiCgcujbkcNTBTKO3D3TymbSkO3c86jAHjc25bQNgY2pylip0VotnuMgDG0q7wr

--
-- PostgreSQL database dump
--

\restrict e0zWf2QjxVv95bSxelUAEAkxfARmrzMZJcRQYQ9Db3reMt3i4fe8YoA7d73pUSh

-- Dumped from database version 16.15 (Ubuntu 16.15-0ubuntu0.24.04.1)
-- Dumped by pg_dump version 16.15 (Ubuntu 16.15-0ubuntu0.24.04.1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Data for Name: knex_migrations; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.knex_migrations VALUES (1, '20261201000000_init_schema.js', 1, '2026-12-01 18:34:42.051+00');
INSERT INTO public.knex_migrations VALUES (2, '20261202000000_integrity.js', 1, '2026-12-01 18:34:42.086+00');
INSERT INTO public.knex_migrations VALUES (3, '20261202000100_report_documents.js', 1, '2026-12-01 18:34:42.09+00');
INSERT INTO public.knex_migrations VALUES (4, '20261202000200_schedule_materials.js', 1, '2026-12-01 18:34:42.095+00');
INSERT INTO public.knex_migrations VALUES (5, '20261202000300_activity_submissions.js', 1, '2026-12-01 18:34:42.098+00');
INSERT INTO public.knex_migrations VALUES (6, '20261202000400_submission_review.js', 1, '2026-12-01 18:34:42.1+00');


--
-- Data for Name: knex_migrations_lock; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.knex_migrations_lock VALUES (1, 0);


--
-- Name: knex_migrations_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.knex_migrations_id_seq', 6, true);


--
-- Name: knex_migrations_lock_index_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.knex_migrations_lock_index_seq', 1, true);


--
-- PostgreSQL database dump complete
--

\unrestrict e0zWf2QjxVv95bSxelUAEAkxfARmrzMZJcRQYQ9Db3reMt3i4fe8YoA7d73pUSh

