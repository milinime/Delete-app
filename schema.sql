-- =========================================================================
-- SAVE THE FILE - SUPABASE POSTGRESQL SCHEMA
-- Paste this script into your Supabase Dashboard -> SQL Editor and click RUN.
-- =========================================================================

-- 1. USERS TABLE
CREATE TABLE IF NOT EXISTS users (
    id BIGINT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    email TEXT UNIQUE,
    password_hash TEXT NOT NULL,
    pfp_data TEXT,
    created_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
);

-- Case-insensitive index for usernames
CREATE INDEX IF NOT EXISTS idx_users_username_lower ON users (LOWER(username));

-- 2. USER STATS TABLE
CREATE TABLE IF NOT EXISTS user_stats (
    user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    score INT NOT NULL DEFAULT 0,
    ultimatums_posed INT NOT NULL DEFAULT 0,
    defusal_cleared INT NOT NULL DEFAULT 0,
    defusal_failed INT NOT NULL DEFAULT 0,
    dst_remaining INT NOT NULL DEFAULT 15,
    dst_cooldown_until BIGINT NOT NULL DEFAULT 0,
    deploy_remaining INT NOT NULL DEFAULT 10,
    deploy_cooldown_until BIGINT NOT NULL DEFAULT 0
);
ALTER TABLE user_stats ADD COLUMN IF NOT EXISTS deploy_refill_version INT NOT NULL DEFAULT 0;

ALTER TABLE user_stats ADD COLUMN IF NOT EXISTS user_id BIGINT;
ALTER TABLE user_stats ADD COLUMN IF NOT EXISTS score INT NOT NULL DEFAULT 0;
ALTER TABLE user_stats ADD COLUMN IF NOT EXISTS ultimatums_posed INT NOT NULL DEFAULT 0;
ALTER TABLE user_stats ADD COLUMN IF NOT EXISTS defusal_cleared INT NOT NULL DEFAULT 0;
ALTER TABLE user_stats ADD COLUMN IF NOT EXISTS defusal_failed INT NOT NULL DEFAULT 0;
ALTER TABLE user_stats ADD COLUMN IF NOT EXISTS dst_remaining INT NOT NULL DEFAULT 15;
ALTER TABLE user_stats ADD COLUMN IF NOT EXISTS dst_cooldown_until BIGINT NOT NULL DEFAULT 0;
ALTER TABLE user_stats ADD COLUMN IF NOT EXISTS deploy_remaining INT NOT NULL DEFAULT 10;
ALTER TABLE user_stats ADD COLUMN IF NOT EXISTS deploy_cooldown_until BIGINT NOT NULL DEFAULT 0;
ALTER TABLE user_stats ADD COLUMN IF NOT EXISTS deploy_refill_version INT NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION update_user_stats(p_user_id BIGINT, p_increments JSONB DEFAULT '{}'::JSONB, p_fields JSONB DEFAULT '{}'::JSONB)
RETURNS VOID
LANGUAGE plpgsql
AS $$
BEGIN
    INSERT INTO user_stats (user_id) VALUES (p_user_id) ON CONFLICT (user_id) DO NOTHING;
    UPDATE user_stats
    SET score = score + COALESCE((p_increments->>'score')::INT, 0),
        ultimatums_posed = ultimatums_posed + COALESCE((p_increments->>'ultimatums_posed')::INT, 0),
        defusal_cleared = defusal_cleared + COALESCE((p_increments->>'defusal_cleared')::INT, 0),
        defusal_failed = defusal_failed + COALESCE((p_increments->>'defusal_failed')::INT, 0),
        dst_remaining = COALESCE((p_fields->>'dst_remaining')::INT, dst_remaining),
        dst_cooldown_until = COALESCE((p_fields->>'dst_cooldown_until')::BIGINT, dst_cooldown_until),
        deploy_remaining = COALESCE((p_fields->>'deploy_remaining')::INT, deploy_remaining),
        deploy_cooldown_until = COALESCE((p_fields->>'deploy_cooldown_until')::BIGINT, deploy_cooldown_until),
        deploy_refill_version = COALESCE((p_fields->>'deploy_refill_version')::INT, deploy_refill_version)
    WHERE user_id = p_user_id;
END;
$$;
GRANT EXECUTE ON FUNCTION update_user_stats(BIGINT, JSONB, JSONB) TO service_role;

-- 3. SESSIONS TABLE
CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at BIGINT NOT NULL,
    created_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions (expires_at);

-- Email verification state is persisted so it survives restarts and multiple instances.
CREATE TABLE IF NOT EXISTS verification_codes (
    email TEXT PRIMARY KEY,
    code TEXT,
    method TEXT NOT NULL,
    expires_at BIGINT NOT NULL,
    last_sent_at BIGINT NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    verified BOOLEAN NOT NULL DEFAULT FALSE,
    verified_at BIGINT
);

-- 4. TASKS TABLE
CREATE TABLE IF NOT EXISTS tasks (
    id BIGINT PRIMARY KEY,
    host_user_id BIGINT NOT NULL,
    host_token TEXT NOT NULL UNIQUE,
    user_token TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    filename TEXT NOT NULL,
    condition TEXT,
    game_type TEXT,
    game_attempts INT,
    game_attempts_remaining INT,
    game_seed TEXT,
    game_secret TEXT,
    duration_seconds INT NOT NULL,
    expires_at BIGINT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    storage_path TEXT,
    encrypted_path TEXT,
    encryption_key TEXT,
    resolved_remaining_ms BIGINT,
    resolution_score INT,
    resolution_expires_at BIGINT,
    resolution_reason TEXT,
    file_available BOOLEAN DEFAULT TRUE,
    created_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT,
    defused_at BIGINT,
    defused_by_user_id BIGINT,
    defused_by_username TEXT,
    downloaded_at BIGINT,
    downloaded_by_user_id BIGINT,
    downloaded_by_username TEXT,
    download_count INT DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_tasks_host_token ON tasks (host_token);
CREATE INDEX IF NOT EXISTS idx_tasks_user_token ON tasks (user_token);
CREATE INDEX IF NOT EXISTS idx_tasks_host_user_id ON tasks (host_user_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks (status);

-- 5. TASK RECIPIENTS (Tracks which recipients interacted with a task)
CREATE TABLE IF NOT EXISTS task_recipients (
    id BIGSERIAL PRIMARY KEY,
    task_id BIGINT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT,
    UNIQUE (task_id, user_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_task_recipients_task_user ON task_recipients (task_id, user_id);

-- 6. TRIALS (Temporary guest trial tasks)
CREATE TABLE IF NOT EXISTS trials (
    id BIGSERIAL PRIMARY KEY,
    user_token TEXT NOT NULL UNIQUE,
    secret TEXT NOT NULL,
    expires_at BIGINT NOT NULL,
    created_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
);
CREATE INDEX IF NOT EXISTS idx_trials_user_token ON trials (user_token);

-- 7. FEEDBACK TABLE
CREATE TABLE IF NOT EXISTS feedback (
    id BIGSERIAL PRIMARY KEY,
    name TEXT,
    email TEXT,
    portal TEXT,
    message TEXT,
    created_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
);

-- 8. COUNTERS TABLE (To generate contiguous auto-increment IDs compatible with Mongo)
CREATE TABLE IF NOT EXISTS counters (
    id TEXT PRIMARY KEY,
    seq BIGINT NOT NULL DEFAULT 0
);

-- Disable Row Level Security (RLS) since Node.js backend handles access control
ALTER TABLE users DISABLE ROW LEVEL SECURITY;
ALTER TABLE user_stats DISABLE ROW LEVEL SECURITY;
ALTER TABLE sessions DISABLE ROW LEVEL SECURITY;
ALTER TABLE tasks DISABLE ROW LEVEL SECURITY;
ALTER TABLE task_recipients DISABLE ROW LEVEL SECURITY;
ALTER TABLE trials DISABLE ROW LEVEL SECURITY;
ALTER TABLE feedback DISABLE ROW LEVEL SECURITY;
ALTER TABLE counters DISABLE ROW LEVEL SECURITY;

-- Grant full permissions to service_role and postgres
GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO postgres, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO postgres, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres, service_role;
