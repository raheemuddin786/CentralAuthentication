-- Delete existing data from all tables (in reverse order of dependencies)
DELETE FROM audit_logs;
DELETE FROM tournament_stats;
DELETE FROM tournament_lobby;
DELETE FROM match_cancellations;
DELETE FROM match_comments;
DELETE FROM matches;
DELETE FROM tournament_rounds;
DELETE FROM tournament_registrations;
DELETE FROM tournaments;
DELETE FROM venues;
DELETE FROM organizer_profiles;
DELETE FROM customer_profiles;
DELETE FROM user_preferences;
DELETE FROM login_attempts;
DELETE FROM user_sessions;
DELETE FROM users;

-- Insert sample data
-- Insert 20 players, 1 organizer, and 1 admin into users table
INSERT INTO users (email, password_hash, first_name, last_name, phone, account_type, is_active, email_verified) VALUES
('admin@billiards.com', crypt('AdminPass123!', gen_salt('bf')), 'Admin', 'User', '+919000000001', 'admin', true, true),
('organizer@billiards.com', crypt('OrgPass123!', gen_salt('bf')), 'Mike', 'Organizer', '+919000000002', 'player', true, true),
('vishaltest@example.com', crypt('vishaltest123!', gen_salt('bf')), 'Vishal', 'Sharma', '+919000000003', 'player', true, true),
('priya.patel@example.com', crypt('Priya123!', gen_salt('bf')), 'Priya', 'Patel', '+919000000004', 'player', true, false),
('rahul.verma@example.com', crypt('Rahul123!', gen_salt('bf')), 'Rahul', 'Verma', '+919000000005', 'player', true, true),
('sneha.reddy@example.com', crypt('Sneha123!', gen_salt('bf')), 'Sneha', 'Reddy', '+919000000006', 'player', true, true),
('vikram.singh@example.com', crypt('Vikram123!', gen_salt('bf')), 'Vikram', 'Singh', '+919000000007', 'player', true, false),
('ananya.gupta@example.com', crypt('Ananya123!', gen_salt('bf')), 'Ananya', 'Gupta', '+919000000008', 'player', true, true),
('rohan.mehta@example.com', crypt('Rohan123!', gen_salt('bf')), 'Rohan', 'Mehta', '+919000000009', 'player', true, true),
('kavya.nair@example.com', crypt('Kavya123!', gen_salt('bf')), 'Kavya', 'Nair', '+919000000010', 'player', true, false),
('arjun.kumar@example.com', crypt('Arjun123!', gen_salt('bf')), 'Arjun', 'Kumar', '+919000000011', 'player', true, true),
('neha.joshi@example.com', crypt('Neha123!', gen_salt('bf')), 'Neha', 'Joshi', '+919000000012', 'player', true, true),
('siddharth.rao@example.com', crypt('Siddharth123!', gen_salt('bf')), 'Siddharth', 'Rao', '+919000000013', 'player', true, false),
('pooja.desai@example.com', crypt('Pooja123!', gen_salt('bf')), 'Pooja', 'Desai', '+919000000014', 'player', true, true),
('karan.yadav@example.com', crypt('Karan123!', gen_salt('bf')), 'Karan', 'Yadav', '+919000000015', 'player', true, true),
('riya.malhotra@example.com', crypt('Riya123!', gen_salt('bf')), 'Riya', 'Malhotra', '+919000000016', 'player', true, false),
('aditya.chopra@example.com', crypt('Aditya123!', gen_salt('bf')), 'Aditya', 'Chopra', '+919000000017', 'player', true, true),
('shreya.bose@example.com', crypt('Shreya123!', gen_salt('bf')), 'Shreya', 'Bose', '+919000000018', 'player', true, true),
('nikhil.thakur@example.com', crypt('Nikhil123!', gen_salt('bf')), 'Nikhil', 'Thakur', '+919000000019', 'player', true, false),
('tanya.saxena@example.com', crypt('Tanya123!', gen_salt('bf')), 'Tanya', 'Saxena', '+919000000020', 'player', true, true),
('vivek.mishra@example.com', crypt('Vivek123!', gen_salt('bf')), 'Vivek', 'Mishra', '+919000000021', 'player', true, true),
('divya.kapoor@example.com', crypt('Divya123!', gen_salt('bf')), 'Divya', 'Kapoor', '+919000000022', 'player', true, false);

-- Insert user preferences for all users (players, organizer, and admin)
INSERT INTO user_preferences (user_id, skill_level, bio, notification_settings, privacy_settings) 
SELECT id, 
       CASE 
           WHEN account_type = 'player' AND email != 'organizer@billiards.com' THEN 'intermediate' 
           ELSE 'beginner' 
       END, 
       'Passionate billiards player', 
       '{"email": true, "sms": false, "push": true}', 
       '{"profile_visible": true, "stats_visible": true}' 
FROM users;

-- Insert customer profiles for 20 players with profile pictures
INSERT INTO customer_profiles (user_id, first_name, last_name, phone, profile_pic, skill_level, rating, city, state, country, preferred_game_types)
SELECT 
    u.id, 
    u.first_name, 
    u.last_name, 
    u.phone, 
    'https://picsum.photos/seed/player' || (row_number() OVER ()) || '/200/200', 
    CASE 
        WHEN random() < 0.2 THEN 'Beginner'
        WHEN random() < 0.5 THEN 'Intermediate'
        WHEN random() < 0.8 THEN 'Advanced'
        ELSE 'Expert'
    END, 
    1000 + (random() * 500)::INTEGER, 
    'Mumbai', 
    'Maharashtra', 
    'India', 
    ARRAY['9-ball', '8-ball'] 
FROM users u 
WHERE u.account_type = 'player' AND u.email != 'organizer@billiards.com';

-- Insert organizer profile (without org_id)
INSERT INTO organizer_profiles (user_id, organization_name, contact_person_name, phone, email, city, state, country, is_premium)
SELECT 
    u.id, 
    'Mumbai Billiards Club', 
    u.first_name || ' ' || u.last_name, 
    u.phone, 
    u.email, 
    'Mumbai', 
    'Maharashtra', 
    'India', 
    false
FROM users u 
WHERE u.email = 'organizer@billiards.com';

-- Insert sample venue
INSERT INTO venues (organizer_id, name, address, city, state, country, postal_code, phone, email, total_tables, facilities, operating_hours)
SELECT 
    op.id, 
    'Mumbai Billiards Center', 
    '123 Marine Drive', 
    'Mumbai', 
    'Maharashtra', 
    'India', 
    '400001', 
    '+91-22-12345678', 
    'info@mumbaibilliards.com', 
    12,
    ARRAY['parking', 'restaurant', 'wifi', 'ac'],
    '{"monday": "9:00-23:00", "tuesday": "9:00-23:00", "wednesday": "9:00-23:00", "thursday": "9:00-23:00", "friday": "9:00-01:00", "saturday": "9:00-01:00", "sunday": "10:00-22:00"}'
FROM organizer_profiles op 
JOIN users u ON op.user_id = u.id 
WHERE u.email = 'organizer@billiards.com';

-- Insert sample tournament
INSERT INTO tournaments (tournament_name, tournament_id, organizer_id, venue_id, game_type, tournament_date, tournament_time, registration_deadline, max_players, entry_fee, prize_pool, status, description)
SELECT 
    'Weekly 8-Ball Championship', 
    'TOUR_001', 
    op.id, 
    v.id, 
    '8-ball', 
    CURRENT_DATE + INTERVAL '7 days', 
    '18:00:00', 
    CURRENT_TIMESTAMP + INTERVAL '5 days', 
    32, 
    500.00, 
    10000.00, 
    'scheduled',
    'Weekly 8-ball tournament with cash prizes for top performers'
FROM organizer_profiles op 
JOIN users u ON op.user_id = u.id 
JOIN venues v ON v.organizer_id = op.id
WHERE u.email = 'organizer@billiards.com';

-- Register all 20 players for the tournament
INSERT INTO tournament_registrations (tournament_id, customer_id, registration_date, payment_status, payment_amount, payment_method, status)
SELECT 
    t.id, 
    cp.id, 
    CURRENT_TIMESTAMP, 
    CASE 
        WHEN random() < 0.8 THEN 'paid' 
        ELSE 'pending' 
    END, 
    500.00, 
    CASE 
        WHEN random() < 0.5 THEN 'credit_card' 
        ELSE 'upi' 
    END, 
    'registered'
FROM tournaments t
JOIN customer_profiles cp ON cp.country = 'India'
WHERE t.tournament_id = 'TOUR_001';

-- Sample query to validate login for players (email)
SELECT u.id, u.email, u.password_hash, u.account_type
FROM users u
WHERE u.email = 'vishaltest@example.com' AND u.is_active = true;

-- Sample query to validate login for organizers (email, with organizer profile check)
SELECT u.id, u.email, u.password_hash, u.account_type
FROM users u
JOIN organizer_profiles op ON u.id = op.user_id
WHERE u.email = 'organizer@billiards.com' AND u.is_active = true;

COMMIT;
