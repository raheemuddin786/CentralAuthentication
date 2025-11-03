



-----------------------------------------------------------------
-- 1. DROP EVERYTHING (reverse dependency order)
-----------------------------------------------------------------
DROP TABLE IF EXISTS audit_logs                CASCADE;
DROP TABLE IF EXISTS tournament_stats          CASCADE;
DROP TABLE IF EXISTS tournament_lobby          CASCADE;
DROP TABLE IF EXISTS match_cancellations       CASCADE;
DROP TABLE IF EXISTS match_comments            CASCADE;
DROP TABLE IF EXISTS matches                   CASCADE;
DROP TABLE IF EXISTS tournament_rounds         CASCADE;
DROP TABLE IF EXISTS tournament_registrations  CASCADE;
DROP TABLE IF EXISTS tournaments               CASCADE;
DROP TABLE IF EXISTS venues                    CASCADE;
DROP TABLE IF EXISTS organizer_profiles        CASCADE;
DROP TABLE IF EXISTS customer_profiles         CASCADE;
DROP TABLE IF EXISTS user_preferences          CASCADE;
DROP TABLE IF EXISTS login_attempts            CASCADE;
DROP TABLE IF EXISTS user_sessions             CASCADE;
DROP TABLE IF EXISTS users                     CASCADE;

-- Enable pgcrypto extension for UUID and password functions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-----------------------------------------------------------------
-- 2. CREATE users (first!)
-----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    identifier            VARCHAR(100) NOT NULL,
    password_hash         VARCHAR(255) NOT NULL,
    user_type             VARCHAR(20)  NOT NULL CHECK (user_type IN ('customer','organizer','admin')),
    identifier_type       VARCHAR(20)  NOT NULL CHECK (identifier_type IN ('email','org_id')),
    is_active             BOOLEAN DEFAULT TRUE,
    is_verified           BOOLEAN DEFAULT FALSE,
    last_login_at         TIMESTAMP WITH TIME ZONE,
    last_login_ip         INET,
    login_attempts        INTEGER DEFAULT 0,
    locked_until          TIMESTAMP WITH TIME ZONE,
    password_reset_token  VARCHAR(100),
    password_reset_expires TIMESTAMP WITH TIME ZONE,
    verification_token    VARCHAR(100),
    verification_expires  TIMESTAMP WITH TIME ZONE,
    password_changed_at   TIMESTAMP WITH TIME ZONE,
    created_at            TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at            TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (identifier, identifier_type),
    CHECK (
        (identifier_type = 'email'  AND identifier ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$')
        OR
        (identifier_type = 'org_id' AND identifier ~* '^ORG[0-9]{4}$')
    )
);
CREATE INDEX IF NOT EXISTS idx_users_identifier ON users (identifier, identifier_type);
CREATE INDEX IF NOT EXISTS idx_users_user_type  ON users (user_type);
CREATE INDEX IF NOT EXISTS idx_users_is_active  ON users (is_active);

-- Normalize email + hash password
CREATE OR REPLACE FUNCTION normalize_and_hash_trigger()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.identifier_type = 'email' THEN
        NEW.identifier := LOWER(NEW.identifier);
    END IF;
    IF NEW.password_hash !~ '^\$2[aby]\$' THEN
        NEW.password_hash := crypt(NEW.password_hash, gen_salt('bf',12));
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER normalize_and_hash
BEFORE INSERT OR UPDATE OF identifier, password_hash ON users
FOR EACH ROW EXECUTE FUNCTION normalize_and_hash_trigger();

-----------------------------------------------------------------
-- 3. INSERT USERS (MUST BE FIRST)
-----------------------------------------------------------------
INSERT INTO users (identifier, password_hash, user_type, identifier_type, is_active, is_verified)
VALUES
('admin@billiards.com', crypt('AdminPass123!', gen_salt('bf',12)), 'admin',     'email',   TRUE, TRUE),
('ORG0022',            crypt('OrgPass123!',   gen_salt('bf',12)), 'organizer','org_id', TRUE, TRUE),
('vishaltest@example.com','vishaltest123!','customer','email',TRUE,TRUE),
('priya.patel@example.com','Priya123!','customer','email',TRUE,FALSE),
('rahul.verma@example.com','Rahul123!','customer','email',TRUE,TRUE),
('sneha.reddy@example.com','Sneha123!','customer','email',TRUE,TRUE),
('vikram.singh@example.com','Vikram123!','customer','email',TRUE,FALSE),
('ananya.gupta@example.com','Ananya123!','customer','email',TRUE,TRUE),
('rohan.mehta@example.com','Rohan123!','customer','email',TRUE,TRUE),
('kavya.nair@example.com','Kavya123!','customer','email',TRUE,FALSE),
('arjun.kumar@example.com','Arjun123!','customer','email',TRUE,TRUE),
('neha.joshi@example.com','Neha123!','customer','email',TRUE,TRUE),
('siddharth.rao@example.com','Siddharth123!','customer','email',TRUE,FALSE),
('pooja.desai@example.com','Pooja123!','customer','email',TRUE,TRUE),
('karan.yadav@example.com','Karan123!','customer','email',TRUE,TRUE),
('riya.malhotra@example.com','Riya123!','customer','email',TRUE,FALSE),
('aditya.chopra@example.com','Aditya123!','customer','email',TRUE,TRUE),
('shreya.bose@example.com','Shreya123!','customer','email',TRUE,TRUE),
('nikhil.thakur@example.com','Nikhil123!','customer','email',TRUE,FALSE),
('tanya.saxena@example.com','Tanya123!','customer','email',TRUE,TRUE),
('vivek.mishra@example.com','Vivek123!','customer','email',TRUE,TRUE),
('divya.kapoor@example.com','Divya123!','customer','email',TRUE,FALSE)
ON CONFLICT (identifier, identifier_type) DO NOTHING;

-----------------------------------------------------------------
-- 4. CREATE ALL OTHER TABLES
-----------------------------------------------------------------
-- user_sessions
CREATE TABLE IF NOT EXISTS user_sessions (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    refresh_token_hash  VARCHAR(255) NOT NULL,
    device_info         JSONB,
    ip_address          INET,
    user_agent          TEXT,
    is_active           BOOLEAN DEFAULT TRUE,
    expires_at          TIMESTAMP WITH TIME ZONE NOT NULL,
    last_used_at        TIMESTAMP WITH TIME ZONE,
    created_at          TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions (user_id);

-- login_attempts
CREATE TABLE IF NOT EXISTS login_attempts (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    identifier        VARCHAR(100) NOT NULL,
    identifier_type   VARCHAR(20) CHECK (identifier_type IN ('email','phone','org_id')),
    ip_address        INET,
    user_agent        TEXT,
    success           BOOLEAN NOT NULL,
    failure_reason    VARCHAR(100),
    attempted_at      TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_login_attempts_identifier ON login_attempts (identifier, identifier_type);

-- user_preferences
CREATE TABLE IF NOT EXISTS user_preferences (
    user_id            UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    skill_level        VARCHAR(20) CHECK (skill_level IN ('beginner','intermediate','advanced','expert')),
    bio                TEXT,
    notification_settings JSONB DEFAULT '{"email": true, "sms": false, "push": true}',
    privacy_settings      JSONB DEFAULT '{"profile_visible": true, "stats_visible": true}',
    created_at         TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at         TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- customer_profiles
CREATE TABLE IF NOT EXISTS customer_profiles (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id            UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    first_name         VARCHAR(50) NOT NULL,
    last_name          VARCHAR(50) NOT NULL,
    phone              VARCHAR(15),
    profile_pic        VARCHAR(255),
    skill_level        VARCHAR(20) CHECK (skill_level IN ('beginner','intermediate','advanced','expert')),
    rating             INTEGER CHECK (rating >= 0),
    city               VARCHAR(100),
    state              VARCHAR(100),
    country            VARCHAR(100),
    preferred_game_types VARCHAR(20)[] DEFAULT ARRAY['8-ball','9-ball'],
    created_at         TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at         TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id)
);
CREATE INDEX IF NOT EXISTS idx_customer_profiles_user_id ON customer_profiles (user_id);

-- organizer_profiles
CREATE TABLE IF NOT EXISTS organizer_profiles (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id           UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    org_id            VARCHAR(20) NOT NULL CHECK (org_id ~* '^ORG[0-9]{4}$'),
    organization_name VARCHAR(100) NOT NULL,
    contact_person_name VARCHAR(100),
    phone             VARCHAR(15),
    email             VARCHAR(100),
    city              VARCHAR(100),
    state             VARCHAR(100),
    country           VARCHAR(100),
    is_premium        BOOLEAN DEFAULT FALSE,
    created_at        TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (org_id),
    UNIQUE (user_id)
);
CREATE INDEX IF NOT EXISTS idx_organizer_profiles_user_id ON organizer_profiles (user_id);
CREATE INDEX IF NOT EXISTS idx_organizer_profiles_org_id  ON organizer_profiles (org_id);

-- venues
CREATE TABLE IF NOT EXISTS venues (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organizer_id     UUID NOT NULL REFERENCES organizer_profiles(id) ON DELETE RESTRICT,
    name             VARCHAR(100) NOT NULL,
    address          VARCHAR(255) NOT NULL,
    city             VARCHAR(100),
    state            VARCHAR(100),
    country          VARCHAR(100),
    postal_code      VARCHAR(20),
    phone            VARCHAR(15),
    email            VARCHAR(100),
    total_tables     INTEGER CHECK (total_tables >= 0),
    facilities       VARCHAR(50)[] DEFAULT ARRAY['parking','wifi'],
    operating_hours  JSONB,
    created_at       TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_venues_organizer_id ON venues (organizer_id);

-- tournaments
CREATE TABLE IF NOT EXISTS tournaments (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tournament_name       VARCHAR(100) NOT NULL,
    tournament_id         VARCHAR(20)  NOT NULL UNIQUE,
    organizer_id          UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    venue_id              UUID NOT NULL REFERENCES venues(id) ON DELETE RESTRICT,
    game_type             VARCHAR(20) CHECK (game_type IN ('8-ball','9-ball','snooker')),
    tournament_date       DATE NOT NULL,
    tournament_time       TIME WITHOUT TIME ZONE NOT NULL,
    registration_deadline TIMESTAMP WITH TIME ZONE NOT NULL,
    max_players           INTEGER CHECK (max_players > 0),
    entry_fee             DECIMAL(10,2) CHECK (entry_fee >= 0),
    prize_pool            DECIMAL(10,2) CHECK (prize_pool >= 0),
    status                VARCHAR(20) CHECK (status IN ('scheduled','ongoing','completed','cancelled')),
    description           TEXT,
    created_at            TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at            TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tournaments_tournament_id ON tournaments (tournament_id);
CREATE INDEX IF NOT EXISTS idx_tournaments_organizer_id   ON tournaments (organizer_id);
CREATE INDEX IF NOT EXISTS idx_tournaments_venue_id       ON tournaments (venue_id);

-- tournament_registrations
CREATE TABLE IF NOT EXISTS tournament_registrations (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tournament_id      UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    customer_id        UUID NOT NULL REFERENCES customer_profiles(id) ON DELETE CASCADE,
    registration_date  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    payment_status     VARCHAR(20) CHECK (payment_status IN ('paid','pending','failed')),
    payment_amount     DECIMAL(10,2) CHECK (payment_amount >= 0),
    payment_method     VARCHAR(20) CHECK (payment_method IN ('credit_card','upi','cash')),
    checked_in         BOOLEAN DEFAULT FALSE,                    -- ADDED
    check_in_time      TIMESTAMP WITH TIME ZONE,                 -- ADDED
    status             VARCHAR(20) CHECK (status IN ('registered','checked_in','withdrawn','disqualified')),
    created_at         TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at         TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ADD UNIQUE CONSTRAINT SAFELY
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'uq_tournament_customer' 
          AND conrelid = 'tournament_registrations'::regclass
    ) THEN
        ALTER TABLE tournament_registrations 
        ADD CONSTRAINT uq_tournament_customer UNIQUE (tournament_id, customer_id);
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_tournament_registrations_tournament_id ON tournament_registrations (tournament_id);
CREATE INDEX IF NOT EXISTS idx_tournament_registrations_customer_id   ON tournament_registrations (customer_id);

-- other tables
CREATE TABLE IF NOT EXISTS tournament_rounds (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    round_number  INTEGER NOT NULL CHECK (round_number > 0),
    created_at    TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Matches table will be created later after rounds table

-----------------------------------------------------------------
-- 5. SAMPLE DATA
-----------------------------------------------------------------
-- 5.1 Organizer profile
INSERT INTO organizer_profiles (user_id, org_id, organization_name, contact_person_name, phone, email, city, state, country, is_premium)
SELECT u.id, 'ORG0022', 'Mumbai Billiards Club', 'Mike Organizer', '+919000000002', 'organizer@mumbaibilliards.com', 'Mumbai', 'Maharashtra', 'India', FALSE
FROM users u
WHERE u.identifier = 'ORG0022' AND u.identifier_type = 'org_id'
ON CONFLICT (org_id) DO NOTHING;

-- 5.2 Venue
INSERT INTO venues (organizer_id, name, address, city, state, country, postal_code, phone, email, total_tables, facilities, operating_hours)
SELECT op.id, 'Mumbai Billiards Center', '123 Marine Drive', 'Mumbai', 'Maharashtra', 'India', '400001', '+91-22-12345678', 'info@mumbaibilliards.com', 12,
       ARRAY['parking','restaurant','wifi','ac'],
       '{"monday":"9:00-23:00","tuesday":"9:00-23:00","wednesday":"9:00-23:00","thursday":"9:00-23:00","friday":"9:00-01:00","saturday":"9:00-01:00","sunday":"10:00-22:00"}'
FROM organizer_profiles op
WHERE op.org_id = 'ORG0022'
ON CONFLICT DO NOTHING;


-- 5.3 Tournaments – CORRECTED: Added alias + simplified
DO $$
DECLARE
    org_user_id UUID;
    venue_id    UUID;
BEGIN
    SELECT id INTO org_user_id FROM users WHERE identifier = 'ORG0022' AND identifier_type = 'org_id';
    SELECT v.id INTO venue_id FROM venues v JOIN organizer_profiles op ON v.organizer_id = op.id WHERE op.org_id = 'ORG0022';

    INSERT INTO tournaments (
        tournament_name, tournament_id, organizer_id, venue_id,
        game_type, tournament_date, tournament_time,
        registration_deadline, max_players, entry_fee, prize_pool, status, description
    )
    SELECT 
        t.tournament_name,
        t.tournament_id,
        org_user_id,
        venue_id,
        t.game_type,
        t.tournament_date,
        t.tournament_time::time,
        t.registration_deadline,
        t.max_players,
        t.entry_fee,
        t.prize_pool,
        t.status,
        t.description
    FROM (VALUES
        ('Weekly 8-Ball Championship','TOUR_001','8-ball', CURRENT_DATE+7,'18:00:00',CURRENT_TIMESTAMP+5*interval'1 day',32,500.00,10000.00,'scheduled','Weekly 8-ball tournament with cash prizes'),
        ('Monthly 9-Ball Classic','TOUR_002','9-ball', CURRENT_DATE+14,'17:00:00',CURRENT_TIMESTAMP+12*interval'1 day',64,750.00,15000.00,'scheduled','Monthly 9-ball tournament with larger prize pool'),
        ('Snooker Showdown','TOUR_003','snooker', CURRENT_DATE+21,'19:00:00',CURRENT_TIMESTAMP+19*interval'1 day',16,1000.00,20000.00,'scheduled','High-stakes snooker tournament'),
        ('Mumbai Open 8-Ball','TOUR_004','8-ball', CURRENT_DATE+30,'16:00:00',CURRENT_TIMESTAMP+28*interval'1 day',48,600.00,12000.00,'scheduled','Annual 8-ball open tournament')
    ) AS t(tournament_name,tournament_id,game_type,tournament_date,tournament_time,registration_deadline,max_players,entry_fee,prize_pool,status,description)
    ON CONFLICT (tournament_id) DO UPDATE
        SET organizer_id = EXCLUDED.organizer_id,
            venue_id     = EXCLUDED.venue_id;
END $$;


-- 5.4 User preferences
INSERT INTO user_preferences (user_id, skill_level, bio)
SELECT u.id,
       CASE WHEN random() < 0.2 THEN 'beginner'
            WHEN random() < 0.5 THEN 'intermediate'
            WHEN random() < 0.8 THEN 'advanced'
            ELSE 'expert' END,
       'Passionate billiards player'
FROM users u WHERE u.user_type = 'customer'
ON CONFLICT (user_id) DO NOTHING;

-- 5.5 Customer profiles
INSERT INTO customer_profiles (user_id, first_name, last_name, phone, profile_pic, skill_level, rating, city, state, country)
SELECT u.id,
       split_part(u.identifier, '@', 1),
       'LastName',
       '+9190000000' || lpad(row_number() OVER (ORDER BY u.id)::text, 2, '0'),
       'https://randomuser.me/api/portraits/men/'||row_number() OVER (ORDER BY u.id)||'.jpg',
       CASE WHEN random() < 0.2 THEN 'beginner'
            WHEN random() < 0.5 THEN 'intermediate'
            WHEN random() < 0.8 THEN 'advanced'
            ELSE 'expert' END,
       1000 + (random()*500)::int,
       'Mumbai','Maharashtra','India'
FROM users u WHERE u.user_type = 'customer'
ON CONFLICT (user_id) DO NOTHING;

-- 5.6 Register ALL customers to ALL tournaments
INSERT INTO tournament_registrations (tournament_id, customer_id, registration_date, payment_status, payment_amount, payment_method, status)
SELECT t.id, cp.id,
       CURRENT_TIMESTAMP - (random()*interval '10 days'),
       CASE WHEN random() < 0.8 THEN 'paid' ELSE 'pending' END,
       t.entry_fee,
       CASE WHEN random() < 0.5 THEN 'upi' WHEN random() < 0.9 THEN 'credit_card' ELSE 'cash' END,
       'registered'
FROM tournaments t
CROSS JOIN customer_profiles cp
JOIN users u ON cp.user_id = u.id
WHERE u.user_type = 'customer'
  AND t.tournament_id IN ('TOUR_001','TOUR_002','TOUR_003','TOUR_004')
ON CONFLICT (tournament_id, customer_id) DO NOTHING;

-- 5.7 Enforce max_players for Snooker (TOUR_003)
WITH ranked AS (
    SELECT tr.id,
           row_number() OVER (PARTITION BY tr.tournament_id ORDER BY tr.registration_date) AS rn
    FROM tournament_registrations tr
    JOIN tournaments t ON tr.tournament_id = t.id
    WHERE t.tournament_id = 'TOUR_003'
)
DELETE FROM tournament_registrations tr
USING ranked r
WHERE tr.id = r.id AND r.rn > 16;


-- 5.8 Random check-ins (NOW WORKS)
UPDATE tournament_registrations tr
SET 
    status = 'checked_in',
    checked_in = TRUE,
    check_in_time = CURRENT_TIMESTAMP - (random() * interval '3 days')
FROM tournaments t
WHERE tr.tournament_id = t.id
  AND tr.payment_status = 'paid'
  AND random() < 0.35;

  

-----------------------------------------------------------------
-- 6. VERIFICATION
-----------------------------------------------------------------
-- Registrations per tournament
SELECT t.tournament_name, t.tournament_id, t.max_players,
       COUNT(tr.*) AS registered,
       COUNT(CASE WHEN tr.status='checked_in' THEN 1 END) AS checked_in,
       COUNT(CASE WHEN tr.payment_status='paid' THEN 1 END) AS paid
FROM tournaments t
LEFT JOIN tournament_registrations tr ON t.id = tr.tournament_id
GROUP BY t.id, t.tournament_name, t.tournament_id, t.max_players
ORDER BY t.tournament_id;

-- Sample 10 registrations
SELECT u.identifier AS email,
       cp.first_name||' '||cp.last_name AS name,
       t.tournament_name,
       tr.payment_status,
       tr.status
FROM tournament_registrations tr
JOIN tournaments t ON tr.tournament_id = t.id
JOIN customer_profiles cp ON tr.customer_id = cp.id
JOIN users u ON cp.user_id = u.id
ORDER BY t.tournament_id, tr.registration_date
LIMIT 10;







/* -------------------------------------------------
   1. ROUNDS
   ------------------------------------------------- */
DROP TABLE IF EXISTS matches CASCADE;
DROP TABLE IF EXISTS round_participants CASCADE;
DROP TABLE IF EXISTS rounds CASCADE;

CREATE TABLE IF NOT EXISTS rounds (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tournament_id   UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    round_number    INT NOT NULL,
    name            VARCHAR(50),                     -- optional: "Round 1", "Quarter-final"
    status          VARCHAR(20) DEFAULT 'active'
                    CHECK (status IN ('pending','active','completed')),
    created_at      TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (tournament_id, round_number)
);

/* -------------------------------------------------
   2. MATCHES (1-v-1 games) - COMPREHENSIVE TABLE
   ------------------------------------------------- */
CREATE TABLE IF NOT EXISTS matches (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tournament_id    UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    round_id         UUID REFERENCES rounds(id) ON DELETE CASCADE,
    player1_id       UUID NOT NULL REFERENCES customer_profiles(id) ON DELETE RESTRICT,
    player2_id       UUID NOT NULL REFERENCES customer_profiles(id) ON DELETE RESTRICT,
    player1_reg_id   UUID REFERENCES tournament_registrations(id),
    player2_reg_id   UUID REFERENCES tournament_registrations(id),
    winner_reg_id    UUID REFERENCES tournament_registrations(id),
    status           VARCHAR(20) DEFAULT 'scheduled'
                     CHECK (status IN ('scheduled','ongoing','completed','cancelled','pending','in_progress')),
    score_player1    NUMERIC(5,2) DEFAULT 0,
    score_player2    NUMERIC(5,2) DEFAULT 0,
    started_at       TIMESTAMP WITH TIME ZONE,
    completed_at     TIMESTAMP WITH TIME ZONE,
    created_at       TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CHECK (player1_id <> player2_id),
    CHECK (player1_reg_id <> player2_reg_id),
    UNIQUE (round_id, player1_reg_id, player2_reg_id)
);

CREATE TABLE IF NOT EXISTS match_comments (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    match_id   UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    comment    TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS match_cancellations (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    match_id    UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    reason      TEXT NOT NULL,
    cancelled_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at  TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS tournament_lobby (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    user_id       UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    status        VARCHAR(20) CHECK (status IN ('waiting','ready','disconnected')),
    created_at    TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS tournament_stats (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tournament_id  UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    customer_id    UUID NOT NULL REFERENCES customer_profiles(id) ON DELETE RESTRICT,
    matches_played INTEGER DEFAULT 0,
    matches_won    INTEGER DEFAULT 0,
    created_at     TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID REFERENCES users(id) ON DELETE SET NULL,
    action     VARCHAR(50) NOT NULL,
    details    TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs (user_id);

/* -------------------------------------------------
   3. ROUND_PARTICIPANTS – FULL PLAYER JOURNEY
   ------------------------------------------------- */
CREATE TABLE IF NOT EXISTS round_participants (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    round_id           UUID NOT NULL REFERENCES rounds(id) ON DELETE CASCADE,
    registration_id    UUID NOT NULL REFERENCES tournament_registrations(id) ON DELETE CASCADE,

    /* WHERE DID THE PLAYER COME FROM? */
    source             VARCHAR(50) NOT NULL
                       CHECK (source IN (
                           'initial_dashboard',      -- from tournament start
                           'lobby_approved',         -- late-join, admin approved
                           'winner_from_round_1',
                           'winner_from_round_2',
                           'winner_from_round_3',
                           'winner_from_round_4',
                           'winner_from_round_5',
                           'added_by_admin',         -- manual add
                           'carried_over'            -- unmatched from previous round
                       )),

    /* LINK TO PREVIOUS ROUND (for history) */
    previous_round_id  UUID REFERENCES rounds(id),

    status             VARCHAR(20) DEFAULT 'active'
                       CHECK (status IN ('active','eliminated','bye','waiting')),

    added_at           TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    advanced_at        TIMESTAMP WITH TIME ZONE,               -- when moved to next round

    UNIQUE (round_id, registration_id)
);

COMMIT;
