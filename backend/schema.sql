-- ============================================================
-- MediBook Database Schema
-- PostgreSQL 14+
-- ============================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm"; -- for text search

-- ============================================================
-- ENUM TYPES
-- ============================================================
CREATE TYPE user_role AS ENUM ('patient', 'doctor', 'admin');
CREATE TYPE appointment_status AS ENUM ('pending', 'confirmed', 'cancelled', 'completed', 'rejected', 'rescheduled');
CREATE TYPE doctor_status AS ENUM ('pending', 'approved', 'rejected', 'suspended');
CREATE TYPE payment_status AS ENUM ('unpaid', 'paid', 'refunded');
CREATE TYPE gender_type AS ENUM ('male', 'female', 'other');

-- ============================================================
-- USERS TABLE
-- ============================================================
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    gender gender_type,
    date_of_birth DATE,
    profile_image_url TEXT,
    role user_role NOT NULL DEFAULT 'patient',
    is_active BOOLEAN DEFAULT TRUE,
    is_email_verified BOOLEAN DEFAULT FALSE,
    email_verification_token VARCHAR(255),
    password_reset_token VARCHAR(255),
    password_reset_expires TIMESTAMPTZ,
    last_login TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for users
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_active ON users(is_active);

-- ============================================================
-- REFRESH TOKENS TABLE
-- ============================================================
CREATE TABLE refresh_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    is_revoked BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_refresh_tokens_user ON refresh_tokens(user_id);
CREATE INDEX idx_refresh_tokens_token ON refresh_tokens(token);

-- ============================================================
-- SPECIALIZATIONS TABLE
-- ============================================================
CREATE TABLE specializations (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    icon_name VARCHAR(50),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- DOCTORS TABLE
-- ============================================================
CREATE TABLE doctors (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    specialization_id INTEGER REFERENCES specializations(id),
    license_number VARCHAR(100) UNIQUE NOT NULL,
    qualification TEXT NOT NULL,
    experience_years INTEGER DEFAULT 0,
    bio TEXT,
    consultation_fee DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    clinic_name VARCHAR(255),
    clinic_address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100) DEFAULT 'India',
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    languages_spoken TEXT[], -- array of languages
    average_rating DECIMAL(3, 2) DEFAULT 0.00,
    total_reviews INTEGER DEFAULT 0,
    total_appointments INTEGER DEFAULT 0,
    status doctor_status DEFAULT 'pending',
    admin_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_doctors_user_id ON doctors(user_id);
CREATE INDEX idx_doctors_specialization ON doctors(specialization_id);
CREATE INDEX idx_doctors_status ON doctors(status);
CREATE INDEX idx_doctors_city ON doctors(city);
CREATE INDEX idx_doctors_rating ON doctors(average_rating DESC);
CREATE INDEX idx_doctors_fee ON doctors(consultation_fee);
-- Full-text search index
CREATE INDEX idx_doctors_clinic_name_trgm ON doctors USING gin(clinic_name gin_trgm_ops);
CREATE INDEX idx_doctors_city_trgm ON doctors USING gin(city gin_trgm_ops);

-- ============================================================
-- DOCTOR AVAILABILITY TABLE
-- ============================================================
CREATE TABLE doctor_availability (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    doctor_id UUID NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
    day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Sun, 6=Sat
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    slot_duration_minutes INTEGER DEFAULT 30,
    max_patients INTEGER DEFAULT 1,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(doctor_id, day_of_week, start_time)
);

CREATE INDEX idx_availability_doctor ON doctor_availability(doctor_id);
CREATE INDEX idx_availability_day ON doctor_availability(day_of_week);

-- ============================================================
-- DOCTOR LEAVES / HOLIDAYS
-- ============================================================
CREATE TABLE doctor_leaves (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    doctor_id UUID NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
    leave_date DATE NOT NULL,
    reason TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(doctor_id, leave_date)
);

CREATE INDEX idx_leaves_doctor ON doctor_leaves(doctor_id);
CREATE INDEX idx_leaves_date ON doctor_leaves(leave_date);

-- ============================================================
-- APPOINTMENTS TABLE
-- ============================================================
CREATE TABLE appointments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    doctor_id UUID NOT NULL REFERENCES doctors(id) ON DELETE RESTRICT,
    appointment_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    status appointment_status DEFAULT 'pending',
    reason_for_visit TEXT,
    patient_notes TEXT,
    doctor_notes TEXT,
    rejection_reason TEXT,
    consultation_fee DECIMAL(10, 2) NOT NULL,
    payment_status payment_status DEFAULT 'unpaid',
    payment_intent_id VARCHAR(255), -- Stripe payment intent
    stripe_session_id VARCHAR(255),
    is_followup BOOLEAN DEFAULT FALSE,
    parent_appointment_id UUID REFERENCES appointments(id),
    video_call_link TEXT,
    reminder_sent BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_appointments_patient ON appointments(patient_id);
CREATE INDEX idx_appointments_doctor ON appointments(doctor_id);
CREATE INDEX idx_appointments_date ON appointments(appointment_date);
CREATE INDEX idx_appointments_status ON appointments(status);
CREATE INDEX idx_appointments_doctor_date ON appointments(doctor_id, appointment_date);
CREATE INDEX idx_appointments_payment ON appointments(payment_status);

-- ============================================================
-- REVIEWS TABLE
-- ============================================================
CREATE TABLE reviews (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    appointment_id UUID NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
    patient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    doctor_id UUID NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT,
    doctor_reply TEXT,
    is_anonymous BOOLEAN DEFAULT FALSE,
    is_flagged BOOLEAN DEFAULT FALSE,
    flag_reason TEXT,
    helpful_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_reviews_doctor ON reviews(doctor_id);
CREATE INDEX idx_reviews_patient ON reviews(patient_id);
CREATE INDEX idx_reviews_rating ON reviews(rating);

-- ============================================================
-- NOTIFICATIONS TABLE
-- ============================================================
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(50) NOT NULL, -- 'appointment_confirmed', 'appointment_cancelled', etc.
    related_id UUID, -- ID of the related resource (appointment, etc.)
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON notifications(user_id);
CREATE INDEX idx_notifications_read ON notifications(is_read);
CREATE INDEX idx_notifications_created ON notifications(created_at DESC);

-- ============================================================
-- AUDIT LOGS TABLE
-- ============================================================
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(50),
    resource_id UUID,
    old_values JSONB,
    new_values JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_audit_user ON audit_logs(user_id);
CREATE INDEX idx_audit_action ON audit_logs(action);
CREATE INDEX idx_audit_created ON audit_logs(created_at DESC);

-- ============================================================
-- TRIGGER: Auto-update updated_at
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_doctors_updated_at
    BEFORE UPDATE ON doctors
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_appointments_updated_at
    BEFORE UPDATE ON appointments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_reviews_updated_at
    BEFORE UPDATE ON reviews
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- TRIGGER: Update doctor rating on new review
-- ============================================================
CREATE OR REPLACE FUNCTION update_doctor_rating()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE doctors
    SET 
        average_rating = (
            SELECT COALESCE(AVG(rating)::DECIMAL(3,2), 0.00)
            FROM reviews
            WHERE doctor_id = NEW.doctor_id
        ),
        total_reviews = (
            SELECT COUNT(*) FROM reviews WHERE doctor_id = NEW.doctor_id
        )
    WHERE id = NEW.doctor_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_doctor_rating
    AFTER INSERT OR UPDATE OR DELETE ON reviews
    FOR EACH ROW EXECUTE FUNCTION update_doctor_rating();

-- ============================================================
-- TRIGGER: Increment doctor appointment count
-- ============================================================
CREATE OR REPLACE FUNCTION update_doctor_appointment_count()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'completed' AND (OLD.status IS NULL OR OLD.status != 'completed') THEN
        UPDATE doctors SET total_appointments = total_appointments + 1 WHERE id = NEW.doctor_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_appointment_count
    AFTER INSERT OR UPDATE ON appointments
    FOR EACH ROW EXECUTE FUNCTION update_doctor_appointment_count();

-- ============================================================
-- SEED DATA
-- ============================================================

-- Specializations
INSERT INTO specializations (name, description, icon_name) VALUES
('Cardiology', 'Heart and cardiovascular system specialist', 'heart'),
('Dermatology', 'Skin, hair, and nail specialist', 'shield'),
('Neurology', 'Brain and nervous system specialist', 'brain'),
('Orthopedics', 'Bones, joints, and muscle specialist', 'activity'),
('Pediatrics', 'Children''s health specialist', 'smile'),
('Gynecology', 'Female reproductive health specialist', 'users'),
('Ophthalmology', 'Eye care specialist', 'eye'),
('ENT', 'Ear, Nose, and Throat specialist', 'mic'),
('Psychiatry', 'Mental health specialist', 'sun'),
('General Medicine', 'General health and primary care', 'stethoscope'),
('Endocrinology', 'Hormones and metabolism specialist', 'zap'),
('Gastroenterology', 'Digestive system specialist', 'layers');

-- Admin user (password: Admin@123)
INSERT INTO users (email, password_hash, first_name, last_name, role, is_active, is_email_verified)
VALUES (
    'admin@medibook.com',
    '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewaK1KvLrh9WCB8C',
    'Super', 'Admin', 'admin', TRUE, TRUE
);

-- Sample Patient (password: Patient@123)
INSERT INTO users (email, password_hash, first_name, last_name, phone, role, is_active, is_email_verified)
VALUES (
    'patient@medibook.com',
    '$2b$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uSWpxjPEe',
    'John', 'Doe', '+91 9876543210', 'patient', TRUE, TRUE
);

-- Sample Doctor (password: Doctor@123)
INSERT INTO users (email, password_hash, first_name, last_name, phone, role, is_active, is_email_verified)
VALUES (
    'doctor@medibook.com',
    '$2b$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uSWpxjPEe',
    'Dr. Sarah', 'Johnson', '+91 9876543211', 'doctor', TRUE, TRUE
);

-- Doctor profile (linked to above user)
INSERT INTO doctors (
    user_id, specialization_id, license_number, qualification,
    experience_years, bio, consultation_fee, clinic_name,
    clinic_address, city, state, average_rating, total_reviews, status
)
SELECT 
    u.id, 1, 'MED-2024-001', 'MBBS, MD (Cardiology)',
    12, 'Experienced cardiologist with over 12 years of practice in interventional cardiology.',
    800.00, 'HeartCare Clinic',
    '123 Medical Lane, Banjara Hills', 'Hyderabad', 'Telangana',
    4.80, 47, 'approved'
FROM users u WHERE u.email = 'doctor@medibook.com';

-- Doctor availability (Mon-Fri, 9am-5pm)
INSERT INTO doctor_availability (doctor_id, day_of_week, start_time, end_time, slot_duration_minutes, max_patients)
SELECT d.id, generate_series(1, 5), '09:00', '17:00', 30, 1
FROM doctors d
JOIN users u ON d.user_id = u.id
WHERE u.email = 'doctor@medibook.com';
