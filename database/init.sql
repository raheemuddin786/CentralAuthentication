-- Billiards Central Auth Service Database Initialization
-- Production-grade minimal user table for centralized authentication
-- Supports both customer and organization authentication
-- Database: billiards_auth

-- Create extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Users table - Minimal auth data for both customers and organizations
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    identifier VARCHAR(255) NOT NULL, -- email for customers, org_id for organizations
    password_hash VARCHAR(255) NOT NULL,
    user_type VARCHAR(20) NOT NULL CHECK (user_type IN ('customer', 'organizer')),
    identifier_type VARCHAR(20) NOT NULL CHECK (identifier_type IN ('email', 'org_id')),
    is_active BOOLEAN DEFAULT TRUE,
    is_verified BOOLEAN DEFAULT FALSE,
    last_login_at TIMESTAMP,
    last_login_ip INET,
    login_attempts INTEGER DEFAULT 0,
    locked_until TIMESTAMP,
    password_reset_token VARCHAR(255),
    password_reset_expires TIMESTAMP,
    verification_token VARCHAR(255),
    verification_expires TIMESTAMP,
    password_changed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Ensure unique combination of identifier and identifier_type
    UNIQUE(identifier, identifier_type)
);


-- Organizer profiles (extends users table for organizers only)
CREATE TABLE IF NOT EXISTS organizer_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_name VARCHAR(255) NOT NULL,
    contact_person_name VARCHAR(200) NOT NULL,
    phone VARCHAR(20),
    email VARCHAR(255),
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100) DEFAULT 'India',
    total_tournaments_organized INTEGER DEFAULT 0,
    rating DECIMAL(3,2) DEFAULT 0.00, -- organizer rating based on reviews
    is_premium BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT FALSE,
    -- === NEW: Social login auto-fill (optional but recommended) ===
    profile_picture_url VARCHAR(500),      -- From Google/Microsoft/Apple
    verified_domain VARCHAR(255),          -- e.g. 'eventsco.com' (from hd/tid)
    business_tax_id VARCHAR(100),          -- GSTIN, VAT, etc.
    linkedin_url VARCHAR(500),             -- From Microsoft Graph
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id)
);


-- INDEXES (SAFE TO RE-RUN)
CREATE UNIQUE INDEX IF NOT EXISTS idx_tournaments_tournament_id ON tournaments (tournament_id);
CREATE INDEX IF NOT EXISTS idx_tournaments_organizer_id ON tournaments (organizer_id);
CREATE INDEX IF NOT EXISTS idx_tournaments_venue_id ON tournaments (venue_id);
CREATE INDEX IF NOT EXISTS idx_tournaments_status ON tournaments (status);
CREATE INDEX IF NOT EXISTS idx_tournaments_is_live ON tournaments (is_live) WHERE is_live = TRUE;
CREATE INDEX IF NOT EXISTS idx_tournaments_date ON tournaments (tournament_date);


-- Tournaments
CREATE TABLE IF NOT EXISTS tournaments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tournament_name VARCHAR(255) NOT NULL,
    tournament_id VARCHAR(50) UNIQUE NOT NULL, -- tour_001, tour_002
    organizer_id UUID NOT NULL REFERENCES organizer_profiles(id),
    venue_id UUID REFERENCES venues(id),
    game_type VARCHAR(50) NOT NULL, -- 9-ball, 8-ball, snooker
    tournament_date DATE NOT NULL,
    tournament_time TIME NOT NULL,
    registration_deadline TIMESTAMP,
    max_players INTEGER DEFAULT 50,
    entry_fee DECIMAL(10,2) DEFAULT 0.00,
    prize_pool DECIMAL(10,2),
    status VARCHAR(20) DEFAULT 'scheduled', -- scheduled, registration_open, running, completed, cancelled
    current_round INTEGER DEFAULT 1,
    total_rounds INTEGER,
    description TEXT,
    rules TEXT,
    is_public BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    -- LIVE EVENT COLUMNS
    is_live BOOLEAN DEFAULT FALSE,
    live_started_at TIMESTAMP WITH TIME ZONE,
    live_ended_at TIMESTAMP WITH TIME ZONE,
    current_match_id UUID REFERENCES matches(id) ON DELETE SET NULL,
    status_comment TEXT,
    
    -- TOURNAMENT LIFECYCLE
    started_at TIMESTAMP WITH TIME ZONE,
    ended_at TIMESTAMP WITH TIME ZONE,
    
    -- REGISTRATION TRACKING
    registered_count INTEGER DEFAULT 0
);



-- User sessions table for JWT refresh tokens
CREATE TABLE IF NOT EXISTS user_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    refresh_token_hash VARCHAR(255) NOT NULL UNIQUE,
    device_info JSONB,
    ip_address INET,
    user_agent TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    expires_at TIMESTAMP NOT NULL,
    last_used_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Login attempts table for security monitoring
CREATE TABLE IF NOT EXISTS login_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    identifier VARCHAR(255) NOT NULL,
    identifier_type VARCHAR(20) NOT NULL,
    ip_address INET,
    user_agent TEXT,
    success BOOLEAN NOT NULL,
    failure_reason VARCHAR(100),
    attempted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for optimal performance
CREATE INDEX IF NOT EXISTS idx_users_identifier ON users(identifier);
CREATE INDEX IF NOT EXISTS idx_users_user_type ON users(user_type);
CREATE INDEX IF NOT EXISTS idx_users_identifier_type ON users(identifier_type);
CREATE INDEX IF NOT EXISTS idx_users_is_active ON users(is_active);
CREATE INDEX IF NOT EXISTS idx_users_is_verified ON users(is_verified);
CREATE INDEX IF NOT EXISTS idx_users_last_login ON users(last_login_at);
CREATE INDEX IF NOT EXISTS idx_users_locked_until ON users(locked_until);
CREATE INDEX IF NOT EXISTS idx_users_verification_token ON users(verification_token);
CREATE INDEX IF NOT EXISTS idx_users_password_reset_token ON users(password_reset_token);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_refresh_token ON user_sessions(refresh_token_hash);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at ON user_sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_user_sessions_is_active ON user_sessions(is_active);
CREATE INDEX IF NOT EXISTS idx_user_sessions_ip ON user_sessions(ip_address);

CREATE INDEX IF NOT EXISTS idx_login_attempts_identifier ON login_attempts(identifier, identifier_type);
CREATE INDEX IF NOT EXISTS idx_login_attempts_ip ON login_attempts(ip_address);
CREATE INDEX IF NOT EXISTS idx_login_attempts_success ON login_attempts(success);
CREATE INDEX IF NOT EXISTS idx_login_attempts_attempted_at ON login_attempts(attempted_at);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at
CREATE TRIGGER update_users_updated_at 
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_sessions_updated_at 
    BEFORE UPDATE ON user_sessions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert sample data for testing
INSERT INTO users (identifier, password_hash, user_type, identifier_type, is_active, is_verified) VALUES
('john@customer.com', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj4J/8Qz8K2O', 'customer', 'email', true, true),
('jane@customer.com', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj4J/8Qz8K2O', 'customer', 'email', true, false),
('ORG001', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj4J/8Qz8K2O', 'organizer', 'org_id', true, true),
('ORG002', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj4J/8Qz8K2O', 'organizer', 'org_id', true, false);

COMMIT;
