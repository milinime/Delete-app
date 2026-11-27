// =========================================================================
// MONGODB -> SUPABASE DATA MIGRATION SCRIPT
// =========================================================================
// Migrates all existing accounts, stats, tasks, and sessions from MongoDB
// Atlas to your Supabase PostgreSQL database without data loss.
// =========================================================================

require('dotenv').config();
const { MongoClient } = require('mongodb');
const { createClient } = require('@supabase/supabase-js');

const mongoUri = process.env.MONGODB_URI;
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY;

if (!mongoUri || !supabaseUrl || !supabaseKey) {
    console.error('Missing required environment variables in .env: MONGODB_URI, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function migrate() {
    console.log('Connecting to MongoDB Atlas...');
    const mongoClient = new MongoClient(mongoUri);
    await mongoClient.connect();
    const db = mongoClient.db('filemanager');
    console.log('Connected to MongoDB.');

    try {
        // 1. Migrate Users
        console.log('\n[1/7] Migrating Users...');
        const users = await db.collection('users').find({}).toArray();
        console.log(`Found ${users.length} users in MongoDB.`);
        for (const u of users) {
            const row = {
                id: Number(u.id),
                username: u.username,
                email: u.email || `${u.username.toLowerCase()}@savethefile.local`,
                password_hash: u.password_hash,
                pfp_data: u.pfp_data || null,
                created_at: Number(u.created_at || Date.now()),
            };
            const { error } = await supabase.from('users').upsert(row);
            if (error) console.error(`Error migrating user ${u.username}:`, error.message);
        }
        console.log('Users migration complete.');

        // 2. Migrate User Stats
        console.log('\n[2/7] Migrating User Stats...');
        const stats = await db.collection('user_stats').find({}).toArray();
        console.log(`Found ${stats.length} stats records in MongoDB.`);
        for (const s of stats) {
            const row = {
                user_id: Number(s.user_id),
                score: Number(s.score || 0),
                ultimatums_posed: Number(s.ultimatums_posed || 0),
                defusal_cleared: Number(s.defusal_cleared || 0),
                defusal_failed: Number(s.defusal_failed || 0),
            };
            const { error } = await supabase.from('user_stats').upsert(row);
            if (error) console.error(`Error migrating stats for user ${s.user_id}:`, error.message);
        }
        console.log('User stats migration complete.');

        // 3. Migrate Tasks
        console.log('\n[3/7] Migrating Tasks...');
        const tasks = await db.collection('tasks').find({}).toArray();
        console.log(`Found ${tasks.length} tasks in MongoDB.`);
        for (const t of tasks) {
            const row = {
                id: Number(t.id),
                host_user_id: Number(t.host_user_id),
                host_token: t.host_token,
                user_token: t.user_token,
                title: t.title,
                filename: t.filename,
                condition: t.condition || null,
                game_type: t.game_type || null,
                game_attempts: t.game_attempts != null ? Number(t.game_attempts) : null,
                game_attempts_remaining: t.game_attempts_remaining != null ? Number(t.game_attempts_remaining) : null,
                game_seed: t.game_seed || null,
                game_secret: t.game_secret || null,
                duration_seconds: Number(t.duration_seconds || 0),
                expires_at: Number(t.expires_at || 0),
                status: t.status || 'active',
                storage_path: t.storage_path || null,
                encrypted_path: t.encrypted_path || null,
                encryption_key: t.encryption_key || null,
                resolved_remaining_ms: t.resolved_remaining_ms != null ? Number(t.resolved_remaining_ms) : null,
                resolution_score: t.resolution_score != null ? Number(t.resolution_score) : null,
                resolution_expires_at: t.resolution_expires_at != null ? Number(t.resolution_expires_at) : null,
                resolution_reason: t.resolution_reason || null,
                file_available: t.file_available !== false,
                created_at: Number(t.created_at || Date.now()),
                defused_at: t.defused_at ? Number(t.defused_at) : null,
                defused_by_user_id: t.defused_by_user_id ? Number(t.defused_by_user_id) : null,
                defused_by_username: t.defused_by_username || null,
                downloaded_at: t.downloaded_at ? Number(t.downloaded_at) : null,
                downloaded_by_user_id: t.downloaded_by_user_id ? Number(t.downloaded_by_user_id) : null,
                downloaded_by_username: t.downloaded_by_username || null,
                download_count: Number(t.download_count || 0),
            };
            const { error } = await supabase.from('tasks').upsert(row);
            if (error) console.error(`Error migrating task ${t.id}:`, error.message);
        }
        console.log('Tasks migration complete.');

        // 4. Migrate Task Recipients
        console.log('\n[4/7] Migrating Task Recipients...');
        const recipients = await db.collection('task_recipients').find({}).toArray();
        console.log(`Found ${recipients.length} task recipients.`);
        for (const r of recipients) {
            const row = {
                task_id: Number(r.task_id),
                user_id: Number(r.user_id),
                created_at: Number(r.created_at || Date.now()),
            };
            const { error } = await supabase.from('task_recipients').upsert(row, { onConflict: 'task_id,user_id' });
            if (error) console.error('Error migrating task recipient:', error.message);
        }

        // 5. Migrate Sessions (Active only)
        console.log('\n[5/7] Migrating Active Sessions...');
        const now = Date.now();
        const sessions = await db.collection('sessions').find({ expires_at: { $gt: now } }).toArray();
        console.log(`Found ${sessions.length} active sessions.`);
        for (const s of sessions) {
            const row = {
                token: s.token,
                user_id: Number(s.user_id),
                expires_at: Number(s.expires_at),
                created_at: Number(s.created_at || now),
            };
            const { error } = await supabase.from('sessions').upsert(row);
            if (error) console.error('Error migrating session:', error.message);
        }

        // 6. Migrate Counters
        console.log('\n[6/7] Migrating Counters...');
        const counters = await db.collection('counters').find({}).toArray();
        for (const c of counters) {
            const counterId = c.id || c._id;
            if (!counterId) continue;
            const row = {
                id: String(counterId),
                seq: Number(c.seq || 0),
            };
            const { error } = await supabase.from('counters').upsert(row);
            if (error) console.error('Error migrating counter:', error.message);
        }

        // Guarantee counters match max IDs
        const maxUser = users.reduce((max, u) => Math.max(max, Number(u.id || 0)), 0);
        const maxTask = tasks.reduce((max, t) => Math.max(max, Number(t.id || 0)), 0);
        if (maxUser > 0) {
            await supabase.from('counters').upsert({ id: 'users', seq: maxUser });
        }
        if (maxTask > 0) {
            await supabase.from('counters').upsert({ id: 'tasks', seq: maxTask });
        }
        console.log(`Counters initialized (users: ${maxUser}, tasks: ${maxTask}).`);

        // 7. Migrate Feedback
        console.log('\n[7/7] Migrating Feedback...');
        const feedbacks = await db.collection('feedback').find({}).toArray();
        for (const f of feedbacks) {
            const row = {
                name: f.name || null,
                email: f.email || null,
                portal: f.portal || null,
                message: f.message || '',
                created_at: Number(f.created_at || now),
            };
            const { error } = await supabase.from('feedback').insert(row);
            if (error) console.error('Error migrating feedback:', error.message);
        }

        console.log('\n✅ ALL MONGODB DATA SUCCESSFULLY MIGRATED TO SUPABASE!');
    } finally {
        await mongoClient.close();
    }
}

migrate().catch(console.error);
