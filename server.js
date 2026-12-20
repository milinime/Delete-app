require('dotenv').config();
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const multer = require('multer');
const { createClient } = require('@supabase/supabase-js');
const { createDb } = require('./lib/supabase_db');
const { refreshDeployQuota, consumeDeployQuota, guessFeedback, cluesFor, validate2048Loss, validate2048Win } = require('./lib/pure');
const bcrypt = require('bcryptjs');
const { isCleanText } = require('./moderation');

const PORT = Number(process.env.PORT) || 3000;
const supportedLocales = ['en', 'fr', 'de'];
const rootDir = __dirname;
const privateDir = path.resolve(process.env.SAVE_THE_FILE_DATA_DIR || path.join(rootDir, '.save-the-file-data'));
const logFile = path.resolve(process.env.SAVE_THE_FILE_LOG_FILE || path.join(rootDir, 'server.log.txt'));
const feedbackDir = path.resolve(process.env.SAVE_THE_FILE_FEEDBACK_DIR || path.join(rootDir, 'feedback'));
const publicBaseUrl = String(process.env.PUBLIC_BASE_URL || '').replace(/\/+$/, '');
const rateBuckets = new Map();
const sensitiveNames = new Set(['.env', 'atlas-credentials.env', 'server.js', 'moderation.js', 'package.json', 'package-lock.json', 'README.md', 'AGENTS.md', 'congratulations.pdf']);
const DISPOSABLE_EMAIL_DOMAINS = new Set([
    'mailinator.com', '10minutemail.com', 'guerrillamail.com', 'sharklasers.com',
    'tempmail.com', 'throwawaymail.com', 'yopmail.com', 'trashmail.com',
    'getairmail.com', 'dispostable.com', 'temp-mail.org', 'fakemailgenerator.com',
    'mohmal.com', 'nada.ltd', 'burnermail.io', 'generator.email', 'crazymailing.com',
    'armyspy.com', 'cuvox.de', 'dayrep.com', 'fleckens.hu', 'gustr.com', 'jourrapide.com',
    'rhyta.com', 'superrito.com', 'teleworm.us', 'tinemail.com'
]);

const upload = multer({
    dest: privateDir,
    limits: { fileSize: 20 * 1024 * 1024 },
});

try { fs.mkdirSync(privateDir, { recursive: true, mode: 0o700 }); } catch {}
try { fs.mkdirSync(feedbackDir, { recursive: true, mode: 0o700 }); } catch {}

function logEvent(event, details = {}) {
    try {
        fs.appendFileSync(logFile, `${new Date().toISOString()} ${event} ${JSON.stringify(details)}\n`);
    } catch {}
}
function safeLogPath(requestPath) {
    return String(requestPath || '').replace(/(\/api\/(?:user|host)\/tasks\/)[^/?]+/g, '$1[redacted]');
}
logEvent('SERVER_STARTING', { port: PORT });
console.log(`MONGODB_URI configured: ${Boolean(process.env.MONGODB_URI)}`);

// Supabase client configuration
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY;
const supabaseBucket = process.env.SUPABASE_STORAGE_BUCKET || 'task-files';
const supabase = (supabaseUrl && supabaseKey) ? createClient(supabaseUrl, supabaseKey) : null;

async function initSupabaseStorage() {
    if (!supabase) return;
    try {
        const { data: buckets } = await supabase.storage.listBuckets();
        if (buckets && !buckets.some((b) => b.name === supabaseBucket)) {
            await supabase.storage.createBucket(supabaseBucket, { public: false });
        }
    } catch (err) {
        logEvent('STORAGE_BUCKET_INIT_WARN', { error: err.message });
    }
}

// Supabase Database Connection
const db = supabase ? createDb(supabase) : null;

const dbReady = (async () => {
    if (!supabase || !db) {
        throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.');
    }
    await initSupabaseStorage();
    logEvent('DATABASE_CONNECTED', { provider: 'supabase' });
    console.log('Connected to Supabase PostgreSQL database.');
})();

async function getNextId(sequenceName) {
    return db.getNextId(sequenceName);
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '20kb' }));
app.use((req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader(
        'Content-Security-Policy',
        [
            "default-src 'self'",
            "script-src 'self' 'unsafe-inline'",   // inline scripts used by locale/connection injection
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
            "font-src 'self' https://fonts.gstatic.com",
            "img-src 'self' data: blob:",
            "connect-src 'self'",
            "frame-ancestors 'self' https://*.itch.io https://itch.io https://*.hwcdn.net https://*.itch.zone",
            "base-uri 'self'",
            "form-action 'self'",
        ].join('; ')
    );
    next();
});

function rateLimit(name, limit, windowMs) {
    return (req, res, next) => {
        const key = `${name}:${req.ip}`;
        const now = Date.now();
        const bucket = rateBuckets.get(key);
        if (!bucket || bucket.resetAt <= now) {
            rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
            return next();
        }
        if (bucket.count >= limit) return json(res, 429, { error: 'Too many requests. Try again later.' });
        bucket.count += 1;
        return next();
    };
}

// Evict expired rate-limit buckets and login cooldowns so the maps cannot
// grow unboundedly with unique visitor IPs (a slow memory leak / OOM vector).
const RATE_SWEEP_INTERVAL_MS = 5 * 60 * 1000;
setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of rateBuckets) {
        if (bucket.resetAt <= now) rateBuckets.delete(key);
    }
    for (const [ip, lastAttempt] of loginCooldowns) {
        if (now - lastAttempt >= 5000) loginCooldowns.delete(ip);
    }
}, RATE_SWEEP_INTERVAL_MS).unref();

app.get('/api/health', async (req, res) => {
    try {
        await dbReady;
        const checks = [
            ['users', 'id,username,email,password_hash,pfp_data,created_at'],
            ['counters', 'id,seq'],
            ['sessions', 'token,user_id,expires_at'],
            ['user_stats', 'user_id,score,ultimatums_posed,defusal_cleared,defusal_failed,dst_remaining,dst_cooldown_until,deploy_remaining,deploy_cooldown_until,deploy_refill_version'],
            ['tasks', 'id,host_user_id,host_token,user_token,title,filename,game_type,game_attempts,game_attempts_remaining,game_seed,game_secret,duration_seconds,expires_at,status,storage_path,encrypted_path,encryption_key,resolved_remaining_ms,resolution_score,resolution_expires_at,resolution_reason,file_available,created_at,defused_at,defused_by_user_id,defused_by_username,downloaded_at,downloaded_by_user_id,downloaded_by_username,download_count'],
            ['task_recipients', 'task_id,user_id,created_at'],
            ['verification_codes', 'email,code,method,expires_at,last_sent_at,attempts,verified,verified_at'],
        ];
        for (const [table, columns] of checks) {
            const { error } = await supabase.from(table).select(columns).limit(0);
            if (error) {
                logEvent('DATABASE_SCHEMA_CHECK_FAILED', { table, error: error.message });
                return json(res, 503, { status: 'schema_error', table });
            }
        }
        return json(res, 200, { status: 'ok', database: 'ready', time: Date.now() });
    } catch (error) {
        logEvent('DATABASE_HEALTH_CHECK_FAILED', { error: error?.message });
        return json(res, 503, { status: 'unavailable', error: 'Database is not ready.' });
    }
});

const speedPayload = crypto.randomBytes(16 * 1024);
app.get('/api/speed/rx', rateLimit('speed-rx', 30, 60 * 1000), (req, res) => {
    res.writeHead(200, {
        'Content-Type': 'application/octet-stream',
        'Content-Length': speedPayload.length,
        'Cache-Control': 'no-store, no-cache',
    });
    res.end(speedPayload);
});
app.post('/api/speed/tx', rateLimit('speed-tx', 30, 60 * 1000), express.raw({ type: '*/*', limit: '2mb' }), (req, res) => {
    const received = req.body ? req.body.length : 0;
    json(res, 200, { ok: true, received });
});
app.use((req, res, next) => {
    res.on('finish', () => logEvent('HTTP', { method: req.method, path: safeLogPath(req.path), status: res.statusCode }));
    next();
});

const contentTypes = {
    '.css': 'text/css; charset=utf-8',
    '.html': 'text/html; charset=utf-8',
    '.ico': 'image/x-icon',
    '.js': 'text/javascript; charset=utf-8',
};

function json(res, status, body) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
}

function requestBaseUrl(req) {
    return publicBaseUrl || `${req.protocol}://${req.get('host')}`;
}

function token() {
    return crypto.randomBytes(32).toString('hex');
}

async function encryptAndUploadFile(inputPath, storagePath) {
    const key = crypto.randomBytes(32);
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const plaintext = await fs.promises.readFile(inputPath);
    const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const authTag = cipher.getAuthTag();
    const encryptedBuffer = Buffer.concat([iv, authTag, ciphertext]);

    if (supabase) {
        const { error } = await supabase.storage.from(supabaseBucket).upload(storagePath, encryptedBuffer, {
            contentType: 'application/octet-stream',
            upsert: true,
        });
        if (error) throw error;
    } else {
        const localPath = path.join(privateDir, storagePath);
        await fs.promises.writeFile(localPath, encryptedBuffer, { mode: 0o600 });
    }

    await fs.promises.rm(inputPath, { force: true }).catch(() => {});
    return key.toString('hex');
}

async function downloadAndDecryptFile(storagePath, keyHex) {
    let payload;
    if (supabase) {
        const { data, error } = await supabase.storage.from(supabaseBucket).download(storagePath);
        if (error || !data) {
            const localPath = path.join(privateDir, storagePath);
            if (fs.existsSync(localPath)) {
                payload = await fs.promises.readFile(localPath);
            } else {
                throw new Error('File not found in storage');
            }
        } else {
            payload = Buffer.from(await data.arrayBuffer());
        }
    } else {
        const localPath = path.join(privateDir, storagePath);
        payload = await fs.promises.readFile(localPath);
    }
    const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(keyHex, 'hex'), payload.subarray(0, 12));
    decipher.setAuthTag(payload.subarray(12, 28));
    return Buffer.concat([decipher.update(payload.subarray(28)), decipher.final()]);
}

async function removeFileFromStorage(storagePath) {
    if (!storagePath) return;
    if (supabase) {
        await supabase.storage.from(supabaseBucket).remove([storagePath]).catch((err) => {
            logEvent('STORAGE_DELETE_WARN', { storagePath, error: err.message });
        });
    }
    const localPath = path.join(privateDir, storagePath);
    if (fs.existsSync(localPath)) {
        await fs.promises.rm(localPath, { force: true }).catch(() => {});
    }
}

function publicTask(task, baseUrl, includeHostToken = false, includeCondition = true) {
    const expiresAt = task.expiresAt ?? task.expires_at;
    const userToken = task.userToken ?? task.user_token;
    const hostToken = task.hostToken ?? task.host_token;
    const isDefused = task.status === 'defused';
    const fileAvailable = Boolean(task.file_available !== false && (task.storage_path || task.encrypted_path));
    const remainingMs = isDefused
        ? Math.max(0, task.resolved_remaining_ms || 0)
        : ['expired', 'aborted'].includes(task.status)
            ? 0
            : Math.max(0, expiresAt - Date.now());
    const result = {
        id: task.id,
        hostUsername: task.host_username || task.hostUsername || null,
        title: task.title,
        filename: task.filename,
        condition: includeCondition ? task.condition : null,
        gameType: task.game_type || task.gameType || null,
        gameAttemptsRemaining: task.game_type === '2048' ? Math.max(0, Number(task.game_attempts_remaining ?? task.game_attempts ?? 1)) : null,
        gameSeed: task.game_type === '2048' ? task.game_seed || null : null,
        status: task.status === 'active' && remainingMs === 0 ? 'expired' : task.status,
        expiresAt,
        remainingMs,
        userUrl: `${baseUrl}/savethefile/user/?token=${userToken}`,
        downloadAvailable: isDefused && fileAvailable,
        downloadUrl: isDefused && fileAvailable ? `${baseUrl}/api/user/tasks/${userToken}/download` : null,
    };
    if (task.status === 'defused' || task.status === 'expired' || task.status === 'aborted') {
        result.resolvedAt = task.defused_at || task.resolved_at || null;
        result.resolutionExpiresAt = task.resolution_expires_at || null;
        result.resolvedRemainingMs = task.resolved_remaining_ms || 0;
        result.resolutionScore = task.resolution_score || 0;
        result.resolutionReason = task.resolution_reason || null;
        result.defusedBy = task.defused_by_username || null;
        result.scoreWinner = isDefused ? (task.defused_by_username || task.host_username) : task.host_username;
        result.abortedMessage = task.status === 'aborted' ? 'Unable to fetch conditions. The challenge was aborted.' : null;
        result.downloadedAt = task.downloaded_at || null;
        result.downloadedBy = task.downloaded_by_username || null;
        result.downloadCount = task.download_count || 0;
    }
    if (includeHostToken) {
        result.hostToken = hostToken;
        result.hasBeenSeen = Boolean(task.seen_by_username);
        result.seenByUsername = task.seen_by_username || null;
        result.gameSolution = task.game_secret || task.gameSecret || null;
        if (isDefused && fileAvailable) {
            result.hostDownloadUrl = `${baseUrl}/api/host/tasks/${hostToken}/download`;
        }
    }
    return result;
}

async function expireTasks() {
    if (!db) return;
    const now = Date.now();
    const expired = await db.tasks.findExpiredActive(now);
    for (const task of expired) {
        await removeFileFromStorage(task.storage_path || task.encrypted_path || `${task.host_token}.bin`);
    }
    for (const task of expired) {
        const recipient = await db.task_recipients.findByTask(task.id);
        const isCustomCondition = !task.game_type;
        const hostScore = isCustomCondition ? 0 : recipient ? 20 : -5;
        const { modifiedCount } = await db.tasks.update(task.id, {
            status: 'expired',
            resolution_expires_at: now + 24 * 60 * 60 * 1000,
            resolution_score: hostScore,
            resolution_reason: !isCustomCondition && !recipient ? 'unseen_expired' : null,
            file_available: false,
            encrypted_path: '',
        }, { status: 'active' });
        if (!modifiedCount) continue;
        if (isCustomCondition) {
            await db.user_stats.inc(task.host_user_id, { ultimatums_posed: 1 });
        } else {
            await db.user_stats.inc(task.host_user_id, { score: hostScore, ultimatums_posed: 1 });
            if (recipient) await db.user_stats.inc(recipient.user_id, { defusal_failed: 1, score: -10 });
        }
        logEvent('ULTIMATUM_EXPIRED', { taskId: task.id, hostUserId: task.host_user_id, seen: Boolean(recipient), hostScore, customCondition: isCustomCondition });
    }
}

// Background cleanup check every 60 seconds
// expireTasks() is deduplicated: concurrent callers share the in-flight scan
// and repeated calls within the debounce window are no-ops. Without this,
// every task-token request would trigger an overlapping N+1 expiry sweep.
let lastExpireRun = 0;
let expireInFlight = null;
const EXPIRE_DEBOUNCE_MS = 5000;

function expireTasksDebounced() {
    const now = Date.now();
    if (expireInFlight) return expireInFlight;
    if (now - lastExpireRun < EXPIRE_DEBOUNCE_MS) return Promise.resolve();
    lastExpireRun = now;
    expireInFlight = expireTasks()
        .catch((err) => logEvent('EXPIRE_TASKS_ERR', { error: err.message }))
        .finally(() => { expireInFlight = null; });
    return expireInFlight;
}

setInterval(() => {
    expireTasks().catch((err) => logEvent('EXPIRE_TASKS_ERR', { error: err.message }));
}, 60 * 1000);

// Per-request paths call the deduplicated wrapper expireTasksDebounced().

async function sessionUser(req) {
    const cookies = String(req.headers.cookie || '').split(';').map((item) => item.trim().split('='));
    const sessionToken = cookies.find(([name]) => name === 'session')?.[1];
    if (!sessionToken) return null;
    const session = await db.sessions.findActive(sessionToken);
    if (!session) return null;
    return db.users.findById(session.user_id);
}

function requireUser(handler) {
    return async (req, res) => {
        try {
            await dbReady;
            const user = await sessionUser(req);
            if (!user) return json(res, 401, { error: 'Please log in to continue.' });
            req.user = user;
            return await handler(req, res);
        } catch (error) {
            console.error('requireUser handler error:', error?.message);
            logEvent('API_ERROR', { path: safeLogPath(req.path), message: error?.message });
            return json(res, 500, { error: 'The request could not be completed.' });
        }
    };
}

function setSession(res, sessionToken) {
    const isProd = process.env.NODE_ENV === 'production' || Boolean(publicBaseUrl.startsWith('https'));
    const cookieFlags = isProd ? '; Secure; SameSite=None' : '; SameSite=Lax';
    res.setHeader('Set-Cookie', `session=${sessionToken}; HttpOnly${cookieFlags}; Path=/; Max-Age=604800`);
}

function clearSession(res) {
    const isProd = process.env.NODE_ENV === 'production' || Boolean(publicBaseUrl.startsWith('https'));
    const cookieFlags = isProd ? '; Secure; SameSite=None' : '; SameSite=Lax';
    res.setHeader('Set-Cookie', `session=; HttpOnly${cookieFlags}; Path=/; Max-Age=0`);
}

function userProfile(user) {
    return { id: user.id, email: user.email, username: user.username, pfpData: user.pfp_data || user.pfpData || null };
}

async function ensureStats(userId) {
    let stats = await db.collection('user_stats').findOne({ user_id: userId });
    if (!stats) {
        stats = {
            user_id: userId,
            score: 0,
            dst_remaining: 15,
            dst_cooldown_until: 0,
            deploy_remaining: 10,
            deploy_cooldown_until: 0,
            deploy_refill_version: 1,
            defusal_cleared: 0,
            defusal_failed: 0,
            ultimatums_posed: 0,
        };
        await db.collection('user_stats').updateOne({ user_id: userId }, { $setOnInsert: stats }, { upsert: true });
        stats = await db.collection('user_stats').findOne({ user_id: userId });
    }
    const now = Date.now();
    const refreshedDeployQuota = refreshDeployQuota(stats, now);
    let updated = refreshedDeployQuota.deploy_remaining !== stats.deploy_remaining
        || refreshedDeployQuota.deploy_cooldown_until !== stats.deploy_cooldown_until
        || refreshedDeployQuota.deploy_refill_version !== stats.deploy_refill_version;
    const updateFields = { ...refreshedDeployQuota };
    if (stats.dst_cooldown_until && stats.dst_cooldown_until <= now && stats.dst_remaining < 15) {
        updateFields.dst_remaining = 15;
        updateFields.dst_cooldown_until = 0;
        stats.dst_remaining = 15;
        stats.dst_cooldown_until = 0;
        updated = true;
    }
    Object.assign(stats, refreshedDeployQuota);
    if (updated) {
        await db.collection('user_stats').updateOne({ user_id: userId }, { $set: updateFields });
    }
    return stats;
}

function publicStats(stats) {
    return {
        score: stats.score,
        dstRemaining: stats.dst_remaining,
        dstCooldownUntil: stats.dst_cooldown_until,
        deployRemaining: stats.deploy_remaining,
        deployCooldownUntil: stats.deploy_cooldown_until,
        defusalCleared: stats.defusal_cleared,
        defusalFailed: stats.defusal_failed,
        ultimatumsPosed: stats.ultimatums_posed,
    };
}

async function taskByToken(tokenValue, column) {
    await expireTasksDebounced();
    const task = await db.collection('tasks').findOne({ [column]: tokenValue });
    if (!task) return null;
    if (task.status !== 'active' && task.resolution_expires_at && task.resolution_expires_at <= Date.now()) return null;

    const host = await db.collection('users').findOne({ id: task.host_user_id });
    task.host_username = host ? host.username : null;
    const firstViewer = await db.collection('task_recipients').findByTask(task.id);
    if (firstViewer && firstViewer.user_id !== task.host_user_id) {
        const viewer = await db.collection('users').findOne({ id: firstViewer.user_id });
        task.seen_by_username = viewer ? viewer.username : null;
    } else {
        task.seen_by_username = null;
    }
    if (task.defused_by_user_id) {
        const defuser = await db.collection('users').findOne({ id: task.defused_by_user_id });
        task.defused_by_username = defuser ? defuser.username : null;
    } else {
        task.defused_by_username = null;
    }
    if (task.downloaded_by_user_id) {
        const downloader = await db.collection('users').findOne({ id: task.downloaded_by_user_id });
        task.downloaded_by_username = downloader ? downloader.username : null;
    }
    return task;
}

function publicTaskList(tasksList, baseUrl) {
    return tasksList.map((task) => publicTask(task, baseUrl, true));
}

app.post('/api/auth/request-code', rateLimit('auth-code', 5, 15 * 60 * 1000), async (req, res) => {
    try {
        await dbReady;
        if (req.body.hp_check || req.body.website_trap || req.body.hp_field) {
            return json(res, 200, { message: 'Verification code sent.' });
        }

        const email = String(req.body.email || '').trim().toLowerCase();
        if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 100) {
            return json(res, 400, { error: 'Enter a valid email address.' });
        }

        const emailDomain = email.split('@')[1];
        if (DISPOSABLE_EMAIL_DOMAINS.has(emailDomain)) {
            return json(res, 400, { error: 'Temporary or disposable email addresses are not permitted.' });
        }

        const existingCode = await db.collection('verification_codes').findOne({ email });
        if (existingCode && existingCode.last_sent_at && (Date.now() - existingCode.last_sent_at < 60 * 1000)) {
            const secondsLeft = Math.ceil((60 * 1000 - (Date.now() - existingCode.last_sent_at)) / 1000);
            return json(res, 429, {
                error: `Please wait ${secondsLeft}s before requesting another verification code.`,
                cooldownSeconds: secondsLeft,
            });
        }

        // Email delivery is OFF by default: skip the mail provider and hand out
        // the local code instead. Set ENABLE_EMAIL_VERIFICATION=1 to turn it on.
        const emailDeliveryEnabled = Boolean(supabase) && process.env.ENABLE_EMAIL_VERIFICATION === '1';
        let sentViaSupabase = false;
        if (emailDeliveryEnabled) {
            try {
                const { error } = await supabase.auth.signInWithOtp({
                    email,
                    options: {
                        shouldCreateUser: true,
                    },
                });
                if (error) {
                    console.error('Supabase signInWithOtp error:', error.message);
                    logEvent('SUPABASE_OTP_ERROR', { email, error: error.message });
                    return json(res, 400, { error: error.message || 'Could not dispatch verification email.' });
                }
                sentViaSupabase = true;
            } catch (sbErr) {
                console.error('Supabase dispatch exception:', sbErr.message);
                logEvent('SUPABASE_DISPATCH_EXCEPTION', { email, error: sbErr.message });
                if (process.env.NODE_ENV === 'production') {
                    return json(res, 503, { error: 'Could not contact verification service. Please try again shortly.' });
                }
            }
        }

        const localCode = (!sentViaSupabase || process.env.NODE_ENV !== 'production')
            ? crypto.randomInt(100000, 1000000).toString()
            : null;

        await db.collection('verification_codes').updateOne(
            { email },
            {
                $set: {
                    email,
                    code: localCode,
                    method: sentViaSupabase ? 'supabase' : 'local',
                    expires_at: Date.now() + 15 * 60 * 1000,
                    last_sent_at: Date.now(),
                    attempts: 0,
                    verified: false,
                    verified_at: null,
                },
            },
            { upsert: true }
        );

        // The code is returned to the client whenever email delivery is off, so
        // the local (mail-free) flow works even in production.
        const exposeCode = Boolean(localCode) && (!sentViaSupabase || !emailDeliveryEnabled || process.env.NODE_ENV !== 'production');
        return json(res, 200, {
            email,
            cooldownSeconds: 60,
            message: sentViaSupabase
                ? 'Verification code dispatched to your mailbox.'
                : 'Verification code generated (email delivery is off).',
            ...(exposeCode ? { verificationCode: localCode } : {}),
        });
    } catch (error) {
        console.error('request-code error:', error);
        logEvent('AUTH_REQUEST_CODE_ERROR', { error: error.message });
        return json(res, 500, { error: 'Could not create a verification code.' });
    }
});

app.post('/api/auth/verify-code', rateLimit('auth-verify', 10, 15 * 60 * 1000), async (req, res) => {
    try {
        await dbReady;
        const email = String(req.body.email || '').trim().toLowerCase();
        const code = String(req.body.code || '').trim();
        if (!email || !code) return json(res, 400, { error: 'Enter your email and the 6-digit verification code.' });

        const record = await db.collection('verification_codes').findOne({
            email,
            expires_at: { $gt: Date.now() },
        });

        if (!record) {
            return json(res, 400, { error: 'No active verification code found for this email, or it has expired.' });
        }

        if (record.attempts >= 5) {
            return json(res, 429, { error: 'Too many incorrect attempts. Please request a new verification code.' });
        }

        await db.collection('verification_codes').updateOne({ email }, { $inc: { attempts: 1 } });

        let verified = false;
        // Offline / mail-free mode (the default): accept the locally generated code.
        // Also keep the non-production shortcut so the flow works without a mail provider.
        const emailDeliveryDisabled = process.env.ENABLE_EMAIL_VERIFICATION !== '1' || !supabase;
        if ((emailDeliveryDisabled || process.env.NODE_ENV !== 'production') && record.code && record.code === code) {
            verified = true;
        } else if (supabase && record.method === 'supabase') {
            const { error } = await supabase.auth.verifyOtp({
                email,
                token: code,
                type: 'email',
            });
            if (error) {
                logEvent('SUPABASE_VERIFY_FAIL', { email, error: error.message });
                return json(res, 400, { error: error.message || 'That verification code is invalid or expired.' });
            }
            verified = true;
        } else if (record.code && record.code === code) {
            verified = true;
        }

        if (!verified) {
            return json(res, 400, { error: 'That verification code is invalid or expired.' });
        }

        await db.collection('verification_codes').updateOne(
            { email },
            { $set: { verified: true, verified_at: Date.now() } }
        );

        const existingUser = await db.collection('users').findOne({ email });
        let loggedIn = false;
        if (existingUser && req.body.loginDirect) {
            const sessionToken = token();
            await db.collection('sessions').insertOne({
                token: sessionToken,
                user_id: existingUser.id,
                expires_at: Date.now() + 7 * 24 * 60 * 60 * 1000,
            });
            setSession(res, sessionToken);
            loggedIn = true;
        }

        return json(res, 200, {
            verified: true,
            email,
            isExistingUser: Boolean(existingUser),
            loggedIn,
            user: existingUser ? userProfile(existingUser) : null,
        });
    } catch (error) {
        console.error('verify-code error:', error);
        logEvent('AUTH_VERIFY_CODE_ERROR', { error: error.message });
        return json(res, 500, { error: 'Could not verify the code.' });
    }
});

const loginCooldowns = new Map();
function loginIntervalCheck(req, res, next) {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const lastAttempt = loginCooldowns.get(ip) || 0;
    const elapsed = now - lastAttempt;
    if (elapsed < 5000) {
        const remaining = Math.ceil((5000 - elapsed) / 1000);
        return json(res, 429, { error: `Please wait ${remaining}s before trying to log in again.` });
    }
    loginCooldowns.set(ip, now);
    next();
}

app.post('/api/auth/register', rateLimit('auth-register', 10, 15 * 60 * 1000), async (req, res) => {
    try {
        await dbReady;
        // Limit total accounts to 1000 to prevent DDoS
        const totalUsers = await db.collection('users').countDocuments();
        if (totalUsers >= 1000) {
            return json(res, 403, { error: 'Server registration limit reached (maximum 1000 accounts).' });
        }

        const username = String(req.body.username || '').trim();
        const password = String(req.body.password || '');
        if (!/^\w{3,24}$/.test(username) || password.length < 8) {
            return json(res, 400, { error: 'Choose a username (3-24 characters) and an 8+ character password.' });
        }

        const pfpData = req.body.pfpData ? String(req.body.pfpData) : null;
        if (pfpData && (!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(pfpData) || pfpData.length > 20000)) {
            return json(res, 400, { error: 'Profile image is invalid or too large.' });
        }
        if (!(await isCleanText(username))) {
            return json(res, 400, { error: 'Username contains prohibited language. Choose another username.' });
        }

        // Email verification is required: registration only accepts an address
        // that has a live, verified code record (see /api/auth/verify-code).
        const email = String(req.body.email || '').trim().toLowerCase();
        if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 100) {
            return json(res, 400, { error: 'Enter a valid email address and verify it before creating an account.' });
        }
        if (DISPOSABLE_EMAIL_DOMAINS.has(email.split('@')[1])) {
            return json(res, 400, { error: 'Temporary or disposable email addresses are not permitted.' });
        }
        const verification = await db.collection('verification_codes').findOne({ email });
        const emailVerified = Boolean(
            verification
            && (verification.verified === true || verification.verified === 'true')
            && verification.verified_at
            && Date.now() - Number(verification.verified_at) <= 30 * 60 * 1000
        );
        if (!emailVerified) {
            return json(res, 400, { error: 'Verify your email address with the code we sent before creating an account.' });
        }

        const existing = await db.collection('users').findOne({
            username: { $regex: new RegExp(`^${username}$`, 'i') }
        });
        if (existing) return json(res, 409, { error: 'That username is already taken. Please choose another.' });

        const existingEmail = await db.collection('users').findOne({ email });
        if (existingEmail) return json(res, 409, { error: 'An account with that email address already exists.' });

        const newId = await getNextId('users');
        const newUser = {
            id: newId,
            email,
            username,
            password_hash: await bcrypt.hash(password, 10),
            pfp_data: pfpData,
            created_at: Date.now(),
        };
        await db.collection('users').insertOne(newUser);
        await db.collection('verification_codes').deleteOne({ email }).catch(() => {});
        const sessionToken = token();
        await db.collection('sessions').insertOne({
            token: sessionToken,
            user_id: newId,
            expires_at: Date.now() + 7 * 24 * 60 * 60 * 1000,
        });
        setSession(res, sessionToken);
        logEvent('USER_REGISTERED', { id: newId, username });
        return json(res, 201, { user: userProfile(newUser) });
    } catch (error) {
        console.error('register error:', error);
        logEvent('AUTH_REGISTER_ERROR', { error: error.message });
        return json(res, 500, { error: 'Could not create the account.' });
    }
});

app.post('/api/auth/login', loginIntervalCheck, rateLimit('auth-login', 20, 15 * 60 * 1000), async (req, res) => {
    try {
        await dbReady;
        const loginStr = String(req.body.login || '').trim();
        const account = await db.collection('users').findOne({
            $or: [
                { username: { $regex: new RegExp(`^${loginStr}$`, 'i') } },
                { email: loginStr.toLowerCase() }
            ],
        });
        if (!account || !(await bcrypt.compare(String(req.body.password || ''), account.password_hash))) {
            return json(res, 401, { error: 'Login details are incorrect.' });
        }
        const sessionToken = token();
        await db.collection('sessions').insertOne({
            token: sessionToken,
            user_id: account.id,
            expires_at: Date.now() + 7 * 24 * 60 * 60 * 1000,
        });
        setSession(res, sessionToken);
        logEvent('USER_LOGGED_IN', { id: account.id, username: account.username });
        return json(res, 200, { user: userProfile(account) });
    } catch (error) {
        console.error('login error:', error);
        logEvent('AUTH_LOGIN_ERROR', { error: error.message });
        return json(res, 500, { error: 'Could not log in.' });
    }
});

app.post('/api/auth/logout', async (req, res) => {
    try {
        const cookies = String(req.headers.cookie || '').split(';').map((item) => item.trim().split('='));
        const sessionToken = cookies.find(([name]) => name === 'session')?.[1];
        if (sessionToken) await db.collection('sessions').deleteOne({ token: sessionToken });
        clearSession(res);
        return json(res, 200, { loggedOut: true });
    } catch (error) { return json(res, 500, { error: 'Could not log out.' }); }
});

app.get('/api/auth/me', requireUser(async (req, res) => json(res, 200, { user: userProfile(req.user) })));

app.get('/api/dashboard', requireUser(async (req, res) => {
    await expireTasksDebounced();
    const stats = await ensureStats(req.user.id);
    const hosted = await db.collection('tasks').find({ host_user_id: req.user.id }).sort({ created_at: -1 }).toArray();
    for (const t of hosted) {
        t.host_username = req.user.username;
        const firstViewer = await db.collection('task_recipients').findByTask(t.id);
        if (firstViewer && firstViewer.user_id !== req.user.id) {
            const viewer = await db.collection('users').findOne({ id: firstViewer.user_id });
            t.seen_by_username = viewer ? viewer.username : null;
        }
        if (t.defused_by_user_id) {
            const defuser = await db.collection('users').findOne({ id: t.defused_by_user_id });
            t.defused_by_username = defuser ? defuser.username : null;
        }
    }

    const recipientLinks = await db.collection('task_recipients').find({ user_id: req.user.id }).toArray();
    const taskIds = recipientLinks.map((r) => r.task_id);
    let awaiting = [];
    if (taskIds.length) {
        awaiting = await db.collection('tasks').find({
            id: { $in: taskIds },
            host_user_id: { $ne: req.user.id },
        }).sort({ created_at: -1 }).toArray();
        for (const t of awaiting) {
            const host = await db.collection('users').findOne({ id: t.host_user_id });
            t.host_username = host ? host.username : null;
            if (t.defused_by_user_id) {
                const defuser = await db.collection('users').findOne({ id: t.defused_by_user_id });
                t.defused_by_username = defuser ? defuser.username : null;
            }
        }
    }
    return json(res, 200, {
        user: userProfile(req.user),
        stats: publicStats(stats),
        hosted: publicTaskList(hosted, requestBaseUrl(req)),
        awaiting: awaiting.map((task) => publicTask(task, requestBaseUrl(req), false, false)),
    });
}));

app.get('/api/profile', requireUser(async (req, res) => json(res, 200, { user: userProfile(req.user) })));

app.post('/api/feedback', requireUser(async (req, res) => {
    const feedback = String(req.body.feedback || '').trim();
    const name = String(req.body.name || '').trim().slice(0, 120);
    if (!feedback || feedback.length > 5000) return json(res, 400, { error: 'Feedback must be between 1 and 5000 characters.' });
    if (!(await isCleanText(feedback)) || (name && !(await isCleanText(name)))) return json(res, 400, { error: 'Feedback contains prohibited language.' });
    const date = new Date().toISOString();
    const record = {
        username: req.user.username,
        name,
        date,
        email: req.user.email,
        feedback,
    };
    await db.collection('feedback').insertOne(record).catch(() => {});
    const safeUsername = req.user.username.replace(/[^A-Za-z0-9_-]/g, '_');
    const fileName = `${safeUsername}-${date.replace(/[^0-9]/g, '')}-${crypto.randomBytes(6).toString('hex')}.json`;
    try {
        fs.writeFileSync(path.join(feedbackDir, fileName), `${JSON.stringify(record, null, 2)}\n`, { mode: 0o600 });
    } catch {}
    return json(res, 201, { saved: true });
}));

app.post('/api/host/tasks', rateLimit('task-upload', 10, 60 * 60 * 1000), upload.single('file'), requireUser(async (req, res) => {
    if (!req.file) return json(res, 400, { error: 'A file is required.' });
    const stats = await ensureStats(req.user.id);
    if (stats.deploy_remaining <= 0) {
        fs.rmSync(req.file.path, { force: true });
        return json(res, 429, { error: 'Your deploy quota is cooling down.', cooldownUntil: stats.deploy_cooldown_until });
    }
    const durationSeconds = Number(req.body.durationSeconds);
    const conditionMode = req.body.conditionMode;
    const customCondition = String(req.body.condition || '').trim();
    const gameHint = String(req.body.gameHint || '').trim();
    const gameAttempts = Number(req.body.gameAttempts);
    const title = String(req.body.title || '').trim();
    const gameDigitCount = Number(req.body.gameDigitCount);
    const gameDigits = conditionMode === 'game'
        ? Array.from({ length: gameDigitCount }, (_, index) => Number(req.body[`gameDigit${index + 1}`]))
        : [];
    const validGame = conditionMode === 'game'
        && Number.isInteger(gameDigitCount)
        && gameDigitCount >= 3
        && gameDigitCount <= 8
        && gameDigits.length === gameDigitCount
        && gameDigits.every((digit) => Number.isInteger(digit) && digit >= 0 && digit <= 9);
    const isGameMode = ['game', '2048'].includes(conditionMode);
    const validAttempts = conditionMode === '2048'
        && Number.isSafeInteger(gameAttempts)
        && gameAttempts >= 1
        && gameAttempts <= 1000;
    if (!title || !Number.isSafeInteger(durationSeconds) || durationSeconds < 60 || durationSeconds > 7 * 24 * 60 * 60 || !['game', '2048', 'custom'].includes(conditionMode) || (conditionMode === 'custom' && !customCondition) || (isGameMode && !gameHint) || (conditionMode === 'game' && !validGame) || (conditionMode === '2048' && !validAttempts)) {
        fs.rmSync(req.file.path, { force: true });
        return json(res, 400, { error: 'Choose a title, valid countdown, and task condition.' });
    }
    const cleanTitle = await isCleanText(title);
    const cleanCondition = conditionMode === 'custom' ? await isCleanText(customCondition) : await isCleanText(gameHint);
    const cleanFilename = await isCleanText(req.file.originalname);
    if (!cleanTitle || !cleanCondition || !cleanFilename) {
        fs.rmSync(req.file.path, { force: true });
        return json(res, 400, { error: 'The title, condition, or file name contains prohibited language.' });
    }
    const hostToken = token();
    const userToken = token();
    const storagePath = `${hostToken}.bin`;
    let key;
    try {
        key = await encryptAndUploadFile(req.file.path, storagePath);
    } catch (error) {
        fs.rmSync(req.file.path, { force: true });
        logEvent('FILE_UPLOAD_ERROR', { error: error.message });
        return json(res, 500, { error: 'The file could not be secured.' });
    }
    const newTaskId = await getNextId('tasks');
    const task = {
        id: newTaskId,
        host_user_id: req.user.id,
        host_username: req.user.username,
        title,
        filename: req.file.originalname,
        condition: isGameMode ? `${req.user.username} let a hint: "${gameHint}"` : customCondition,
        storage_path: storagePath,
        encrypted_path: storagePath,
        encryption_key: key,
        host_token: hostToken,
        user_token: userToken,
        duration_seconds: durationSeconds,
        expires_at: Date.now() + durationSeconds * 1000,
        status: 'active',
        created_at: Date.now(),
        game_type: conditionMode === 'game' ? 'guessthecode' : conditionMode === '2048' ? '2048' : null,
        game_secret: conditionMode === 'game' ? gameDigits.join('') : null,
        game_attempts: conditionMode === '2048' ? gameAttempts : null,
        game_attempts_remaining: conditionMode === '2048' ? gameAttempts : null,
        game_seed: conditionMode === '2048' ? crypto.randomBytes(16).toString('hex') : null,
        file_available: true,
        download_count: 0,
    };
    try {
        await db.collection('tasks').insertOne(task);
        const quota = consumeDeployQuota(stats);
        await db.collection('user_stats').updateOne(
            { user_id: req.user.id },
            {
                $set: {
                    deploy_remaining: quota.deploy_remaining,
                    deploy_cooldown_until: quota.deploy_cooldown_until,
                    deploy_refill_version: quota.deploy_refill_version,
                },
                $inc: { ultimatums_posed: 1 },
            }
        );
        logEvent('ULTIMATUM_CREATED', { taskId: task.id, hostUserId: req.user.id, title: task.title, expiresAt: task.expires_at });
        return json(res, 201, publicTask(task, requestBaseUrl(req), true));
    } catch (error) {
        console.error('task save error:', error);
        logEvent('TASK_SAVE_ERROR', { error: error.message });
        await db.collection('tasks').deleteOne({ id: newTaskId });
        await removeFileFromStorage(storagePath);
        return json(res, 500, { error: 'Could not save the task.' });
    }
}));

app.get('/api/host/tasks/:token', requireUser(async (req, res) => {
    const task = await taskByToken(req.params.token, 'host_token');
    if (!task || task.host_user_id !== req.user.id) return json(res, 404, { error: 'Task not found.' });
    return json(res, 200, publicTask(task, requestBaseUrl(req), true));
}));

app.post('/api/host/tasks/:token/defuse', requireUser(async (req, res) => {
    const task = await taskByToken(req.params.token, 'host_token');
    if (!task || task.host_user_id !== req.user.id) return json(res, 404, { error: 'Task not found.' });
    if (task.game_type) return json(res, 403, { error: 'Game tasks are defused by winning the game.' });
    if (task.status !== 'active') return json(res, 409, { error: 'Only active text-condition tasks can be defused by the host.' });

    const resolvedAt = Date.now();
    const remaining = Math.max(0, task.expires_at - resolvedAt);
    const updated = await db.collection('tasks').updateOne(
        { id: task.id, status: 'active' },
        {
            $set: {
                status: 'defused',
                defused_at: resolvedAt,
                resolution_expires_at: resolvedAt + 24 * 60 * 60 * 1000,
                resolved_remaining_ms: remaining,
                defused_by_user_id: req.user.id,
                defused_by_username: req.user.username,
                resolution_score: 0,
            },
        }
    );
    if (!updated.modifiedCount) return json(res, 409, { error: 'This challenge was already resolved.' });
    logEvent('HOST_DEFUSED_TEXT_TASK', { taskId: task.id, hostUserId: req.user.id });
    return json(res, 200, publicTask({
        ...task,
        status: 'defused',
        defused_at: resolvedAt,
        resolution_expires_at: resolvedAt + 24 * 60 * 60 * 1000,
        resolved_remaining_ms: remaining,
        defused_by_user_id: req.user.id,
        defused_by_username: req.user.username,
        resolution_score: 0,
    }, requestBaseUrl(req), true));
}));

app.post('/api/host/tasks/:token/abort', requireUser(async (req, res) => {
    const task = await taskByToken(req.params.token, 'host_token');
    if (!task || task.host_user_id !== req.user.id) return json(res, 404, { error: 'Task not found.' });
    if (task.status !== 'active') return json(res, 409, { error: 'Only active challenges can be aborted.' });
    const now = Date.now();
    const updated = await db.collection('tasks').updateOne(
        { id: task.id, status: 'active' },
        {
            $set: {
                status: 'aborted',
                resolution_expires_at: now + 24 * 60 * 60 * 1000,
                resolution_score: -15,
                file_available: false,
                encrypted_path: '',
            },
        }
    );
    if (!updated.modifiedCount) return json(res, 409, { error: 'This challenge was already changed.' });
    await removeFileFromStorage(task.storage_path || task.encrypted_path || `${task.host_token}.bin`);
    await db.collection('user_stats').updateOne(
        { user_id: req.user.id },
        { $inc: { score: -15 } },
        { upsert: true }
    );
    logEvent('ULTIMATUM_ABORTED', { taskId: task.id, hostUserId: req.user.id });
    return json(res, 200, publicTask({ ...task, status: 'aborted', resolution_expires_at: now + 24 * 60 * 60 * 1000, resolution_score: -15, file_available: false }, requestBaseUrl(req), true));
}));

app.delete('/api/tasks/:id', requireUser(async (req, res) => {
    const taskId = Number(req.params.id) || req.params.id;
    const task = await db.collection('tasks').findOne({ $or: [{ id: taskId }, { id: req.params.id }, { id: Number(req.params.id) || 0 }] });
    if (!task || !['expired', 'defused', 'aborted'].includes(task.status)) return json(res, 409, { error: 'Only resolved challenges can be deleted.' });
    const recipient = await db.collection('task_recipients').findOne({ task_id: task.id, user_id: req.user.id });
    if (task.host_user_id !== req.user.id && !recipient) return json(res, 404, { error: 'Task not found.' });
    await removeFileFromStorage(task.storage_path || task.encrypted_path || `${task.host_token}.bin`);
    await db.collection('task_recipients').deleteMany({ task_id: task.id });
    await db.collection('tasks').deleteOne({ id: task.id });
    return json(res, 200, { deleted: true });
}));

app.post('/api/tasks/:id/remove-file', requireUser(async (req, res) => {
    const taskId = Number(req.params.id) || req.params.id;
    const task = await db.collection('tasks').findOne({ $or: [{ id: taskId }, { id: req.params.id }, { id: Number(req.params.id) || 0 }] });
    if (!task || task.status !== 'defused') return json(res, 409, { error: 'Only defused files can be removed.' });
    const recipient = await db.collection('task_recipients').findOne({ task_id: task.id, user_id: req.user.id });
    if (task.host_user_id !== req.user.id && !recipient) return json(res, 404, { error: 'Task not found.' });
    const removedAt = Date.now();
    await removeFileFromStorage(task.storage_path || task.encrypted_path || `${task.host_token}.bin`);
    await db.collection('tasks').updateOne(
        { id: task.id },
        { $set: { resolution_expires_at: removedAt, resolved_remaining_ms: 0, file_available: false, encrypted_path: '' } }
    );
    const host = await db.collection('users').findOne({ id: task.host_user_id });
    task.host_username = host ? host.username : null;
    return json(res, 200, publicTask({ ...task, resolution_expires_at: removedAt, resolved_remaining_ms: 0, file_available: false }, requestBaseUrl(req), task.host_user_id === req.user.id));
}));

app.get('/api/user/tasks/:token', async (req, res) => {
    try {
        await dbReady;
        const task = await taskByToken(req.params.token, 'user_token');
        if (!task) return json(res, 404, { error: 'This task link is invalid.' });
        const user = await sessionUser(req);
        if (user && user.id !== task.host_user_id && task.status === 'active' && task.expires_at > Date.now()) {
            await db.collection('task_recipients').updateOne(
                { task_id: task.id, user_id: user.id },
                { $set: { task_id: task.id, user_id: user.id } },
                { upsert: true }
            );
        }
        if (!task.host_username) {
            const host = await db.collection('users').findOne({ id: task.host_user_id });
            task.host_username = host ? host.username : null;
        }
        return json(res, 200, publicTask(task, requestBaseUrl(req)));
    } catch (error) {
        logEvent('RECIPIENT_TASK_OPEN_ERROR', { message: error.message });
        return json(res, 500, { error: 'This task could not be opened.' });
    }
});

app.post('/api/user/tasks/:token/defuse', async (req, res) => {
    try {
        await dbReady;
        const user = await sessionUser(req);
        if (!user) return json(res, 401, { error: 'Log in before defusing this file.' });
        const task = await taskByToken(req.params.token, 'user_token');
        if (!task) return json(res, 404, { error: 'This task link is invalid or expired.' });
        if (task.host_user_id === user.id) {
            logEvent('BLOCKED_SELF_DEFUSE', { userId: user.id, taskId: task.id });
            return json(res, 403, { error: "You can't defuse your own file" });
        }
        if (!task.game_type) return json(res, 403, { error: 'The host must defuse text-condition tasks.' });
        if (task.status === 'defused' && task.defused_by_user_id === user.id) {
            return json(res, 200, publicTask(task, requestBaseUrl(req)));
        }
        if (task.status !== 'active') return json(res, 409, { error: 'This challenge is no longer active.' });

        await db.collection('task_recipients').updateOne(
            { task_id: task.id, user_id: user.id },
            { $set: { task_id: task.id, user_id: user.id } },
            { upsert: true }
        );
        const resolvedAt = Date.now();
        const remaining = Math.max(0, task.expires_at - resolvedAt);
        const updated = await db.collection('tasks').updateOne(
            { id: task.id, status: 'active' },
            {
                $set: {
                    status: 'defused',
                    defused_at: resolvedAt,
                    resolution_expires_at: resolvedAt + 24 * 60 * 60 * 1000,
                    resolved_remaining_ms: remaining,
                    defused_by_user_id: user.id,
                    resolution_score: task.game_type ? 15 : 0,
                },
            }
        );
        if (!updated.modifiedCount) return json(res, 409, { error: 'This challenge was already resolved.' });

        if (task.game_type) {
            await db.collection('user_stats').updateOne(
                { user_id: user.id },
                { $inc: { score: 15, defusal_cleared: 1 } },
                { upsert: true }
            );
            await db.collection('user_stats').updateOne(
                { user_id: task.host_user_id },
                { $inc: { score: -15 } },
                { upsert: true }
            );
        }
        logEvent('ULTIMATUM_DEFUSED', { taskId: task.id, hostUserId: task.host_user_id, recipientUserId: user.id });
        return json(res, 200, publicTask({ ...task, status: 'defused', defused_at: resolvedAt, resolution_expires_at: resolvedAt + 24 * 60 * 60 * 1000, resolved_remaining_ms: remaining, defused_by_user_id: user.id, defused_by_username: user.username, resolution_score: task.game_type ? 15 : 0 }, requestBaseUrl(req)));
    } catch (error) { return json(res, 500, { error: 'The file could not be defused.' }); }
});

app.post('/api/user/tasks/:token/game/guess', rateLimit('game-guess', 120, 60 * 60 * 1000), async (req, res) => {
    try {
        await dbReady;
        const user = await sessionUser(req);
        if (!user) return json(res, 401, { error: 'Log in before playing this game.' });
        const task = await taskByToken(req.params.token, 'user_token');
        if (!task || task.game_type !== 'guessthecode') return json(res, 404, { error: 'This game is unavailable.' });
        if (task.host_user_id === user.id) return json(res, 403, { error: "You can't defuse your own file" });
        if (task.status !== 'active') return json(res, 409, { error: 'This challenge is no longer active.' });
        const guess = String(req.body.guess || '');
        const secret = task.game_secret;
        const digitCount = String(secret || '').length;
        if (!new RegExp(`^\\d{${digitCount}}$`).test(guess)) return json(res, 400, { error: `Enter ${digitCount} digits.` });
        const feedback = guessFeedback(guess, secret);
        const { exact, misplaced } = feedback;
        if (guess !== secret) return json(res, 200, { won: false, exact, misplaced });
        const resolvedAt = Date.now();
        const remaining = Math.max(0, task.expires_at - resolvedAt);
        const updated = await db.collection('tasks').updateOne(
            { id: task.id, status: 'active' },
            {
                $set: {
                    status: 'defused',
                    defused_at: resolvedAt,
                    resolution_expires_at: resolvedAt + 24 * 60 * 60 * 1000,
                    resolved_remaining_ms: remaining,
                    defused_by_user_id: user.id,
                    resolution_score: 15,
                },
            }
        );
        if (!updated.modifiedCount) return json(res, 409, { error: 'This challenge was already resolved.' });
        await db.collection('user_stats').updateOne(
            { user_id: user.id },
            { $inc: { score: 15, defusal_cleared: 1 } },
            { upsert: true }
        );
        await db.collection('user_stats').updateOne(
            { user_id: task.host_user_id },
            { $inc: { score: -15 } },
            { upsert: true }
        );
        logEvent('GAME_WON', { taskId: task.id, game: task.game_type, userId: user.id });
        return json(res, 200, { won: true, task: publicTask({ ...task, status: 'defused', defused_at: resolvedAt, resolution_expires_at: resolvedAt + 24 * 60 * 60 * 1000, resolved_remaining_ms: remaining, defused_by_username: user.username, resolution_score: 15 }, requestBaseUrl(req)) });
    } catch (error) { return json(res, 500, { error: 'The game could not submit your guess.' }); }
});

app.get('/api/user/tasks/:token/game/config', async (req, res) => {
    try {
        await dbReady;
        const user = await sessionUser(req);
        if (!user) return json(res, 401, { error: 'Log in before playing this game.' });
        const task = await taskByToken(req.params.token, 'user_token');
        if (!task || !['guessthecode', '2048'].includes(task.game_type)) return json(res, 404, { error: 'This game is unavailable.' });
        if (task.host_user_id === user.id) return json(res, 403, { error: "You can't defuse your own file" });
        const extractedHint = task.game_hint || (task.condition || '').replace(/^.*?let a hint: "(.*)"$/, '$1') || '';
        if (task.game_type === '2048') return json(res, 200, { game: '2048', hint: extractedHint, attemptsRemaining: Math.max(0, Number(task.game_attempts_remaining ?? task.game_attempts ?? 1)) });
        const secret = task.game_secret;
        const clues = cluesFor(secret);
        return json(res, 200, { game: 'guessthecode', hint: extractedHint, digitCount: secret.length, clues });
    } catch (error) { return json(res, 500, { error: 'The game configuration could not be loaded.' }); }
});

app.post('/api/user/tasks/:token/game/2048/fail', rateLimit('game-2048-fail', 120, 60 * 60 * 1000), async (req, res) => {
    try {
        await dbReady;
        const user = await sessionUser(req);
        if (!user) return json(res, 401, { error: 'Log in before playing this game.' });
        const task = await taskByToken(req.params.token, 'user_token');
        if (!task || task.game_type !== '2048') return json(res, 404, { error: 'This game is unavailable.' });
        if (task.host_user_id === user.id) return json(res, 403, { error: "You can't defuse your own file" });
        if (task.status !== 'active') return json(res, 409, { error: 'This challenge is no longer active.' });
        const remaining = Math.max(0, Number(task.game_attempts_remaining ?? task.game_attempts ?? 1));
        if (remaining <= 0) return json(res, 409, { error: 'No retries remain.' });
        // A retry is only consumed when the server replays the submitted move
        // history and confirms it ends on a full board with no legal moves.
        const loss = validate2048Loss(task.game_seed, req.body?.moves);
        if (!loss.ok) return json(res, 400, { error: loss.error });
        const nextRemaining = remaining - 1;
        if (nextRemaining > 0) {
            const updated = await db.collection('tasks').updateOne({ id: task.id, status: 'active', game_attempts_remaining: remaining }, { $set: { game_attempts_remaining: nextRemaining } });
            if (!updated.modifiedCount) return json(res, 409, { error: 'The retry count changed. Try again.' });
            return json(res, 200, { exhausted: false, attemptsRemaining: nextRemaining });
        }
        const now = Date.now();
        const updated = await db.collection('tasks').updateOne(
            { id: task.id, status: 'active', game_attempts_remaining: remaining },
            { $set: { status: 'expired', game_attempts_remaining: 0, resolution_expires_at: now + 24 * 60 * 60 * 1000, resolution_score: 20, resolution_reason: 'game_attempts_exhausted', file_available: false, encrypted_path: '' } }
        );
        if (!updated.modifiedCount) return json(res, 409, { error: 'This challenge was already resolved.' });
        await removeFileFromStorage(task.storage_path || task.encrypted_path || `${task.host_token}.bin`);
        await db.collection('task_recipients').updateOne({ task_id: task.id, user_id: user.id }, { $set: { task_id: task.id, user_id: user.id } }, { upsert: true });
        await db.collection('user_stats').updateOne({ user_id: task.host_user_id }, { $inc: { score: 20, ultimatums_posed: 1 } }, { upsert: true });
        await db.collection('user_stats').updateOne({ user_id: user.id }, { $inc: { score: -10, defusal_failed: 1 } }, { upsert: true });
        logEvent('GAME_FAILED', { taskId: task.id, game: task.game_type, userId: user.id });
        return json(res, 200, { exhausted: true, attemptsRemaining: 0, task: publicTask({ ...task, status: 'expired', game_attempts_remaining: 0, resolution_expires_at: now + 24 * 60 * 60 * 1000, resolution_score: 20, resolution_reason: 'game_attempts_exhausted', file_available: false, encrypted_path: '' }, requestBaseUrl(req)) });
    } catch (error) { return json(res, 500, { error: 'The game could not record the failed attempt.' }); }
});

app.post('/api/user/tasks/:token/game/2048/complete', rateLimit('game-2048-complete', 10, 60 * 60 * 1000), async (req, res) => {
    try {
        await dbReady;
        const user = await sessionUser(req);
        if (!user) return json(res, 401, { error: 'Log in before playing this game.' });
        const task = await taskByToken(req.params.token, 'user_token');
        if (!task || task.game_type !== '2048') return json(res, 404, { error: 'This game is unavailable.' });
        if (task.host_user_id === user.id) return json(res, 403, { error: "You can't defuse your own file" });
        if (task.status !== 'active') return json(res, 409, { error: 'This challenge is no longer active.' });
        const win = validate2048Win(task.game_seed, req.body?.proof?.moves);
        if (!win.ok) return json(res, 400, { error: win.error });
        const moves = win.moves;
        const resolvedAt = Date.now();
        const remaining = Math.max(0, task.expires_at - resolvedAt);
        const updated = await db.collection('tasks').updateOne(
            { id: task.id, status: 'active' },
            { $set: { status: 'defused', defused_at: resolvedAt, resolution_expires_at: resolvedAt + 24 * 60 * 60 * 1000, resolved_remaining_ms: remaining, defused_by_user_id: user.id, resolution_score: 15 } }
        );
        if (!updated.modifiedCount) return json(res, 409, { error: 'This challenge was already resolved.' });
        await db.collection('user_stats').updateOne({ user_id: user.id }, { $inc: { score: 15, defusal_cleared: 1 } }, { upsert: true });
        await db.collection('user_stats').updateOne({ user_id: task.host_user_id }, { $inc: { score: -15 } }, { upsert: true });
        logEvent('GAME_WON', { taskId: task.id, game: task.game_type, userId: user.id, moves: moves.length });
        return json(res, 200, { won: true, task: publicTask({ ...task, status: 'defused', defused_at: resolvedAt, resolution_expires_at: resolvedAt + 24 * 60 * 60 * 1000, resolved_remaining_ms: remaining, defused_by_username: user.username, resolution_score: 15 }, requestBaseUrl(req)) });
    } catch (error) { return json(res, 500, { error: 'The game could not submit its completion.' }); }
});

app.get('/api/user/tasks/:token/download', rateLimit('user-download', 20, 60 * 60 * 1000), async (req, res) => {
    try {
        await dbReady;
        const user = await sessionUser(req);
        if (!user) return json(res, 401, { error: 'Log in before downloading this file.' });
        const task = await taskByToken(req.params.token, 'user_token');
        if (!task) return json(res, 404, { error: 'This task link is invalid.' });
        if (task.status !== 'defused') return json(res, 403, { error: 'The file is locked until defused.' });
        if (task.defused_by_user_id && task.defused_by_user_id !== user.id && task.defused_by_user_id !== task.host_user_id) {
            return json(res, 403, { error: 'Only the recipient who defused this file can download it.' });
        }
        if (task.file_available === false) return json(res, 410, { error: 'The file has been removed from the server.' });

        let content;
        try {
            content = await downloadAndDecryptFile(task.storage_path || task.encrypted_path || `${task.host_token}.bin`, task.encryption_key);
        } catch {
            return json(res, 410, { error: 'The file has been removed from the server.' });
        }
        await db.collection('tasks').updateOne(
            { id: task.id },
            {
                $set: { downloaded_at: Date.now(), downloaded_by_user_id: user.id },
                $inc: { download_count: 1 },
            }
        );
        res.setHeader('Content-Type', task.mime_type || 'application/octet-stream');
        res.setHeader('Content-Disposition', `attachment; filename="${String(task.filename).replace(/[\\"\r\n]/g, '_')}"`);
        return res.end(content);
    } catch (error) { return json(res, 500, { error: 'The file could not be recovered.' }); }
});

app.get('/api/host/tasks/:token/download', rateLimit('host-download', 20, 60 * 60 * 1000), requireUser(async (req, res) => {
    try {
        const task = await taskByToken(req.params.token, 'host_token');
        if (!task || task.host_user_id !== req.user.id) return json(res, 404, { error: 'Task not found.' });
        if (task.status !== 'defused' || task.file_available === false) return json(res, 403, { error: 'The file is not available for download.' });
        let content;
        try {
            content = await downloadAndDecryptFile(task.storage_path || task.encrypted_path || `${task.host_token}.bin`, task.encryption_key);
        } catch {
            return json(res, 410, { error: 'The file has been removed from the server.' });
        }
        res.setHeader('Content-Type', task.mime_type || 'application/octet-stream');
        res.setHeader('Content-Disposition', `attachment; filename="${String(task.filename).replace(/[\\"\r\n]/g, '_')}"`);
        return res.end(content);
    } catch (error) { return json(res, 500, { error: 'The file could not be recovered.' }); }
}));

app.post('/api/user/destroy', requireUser(async (req, res) => {
    const stats = await ensureStats(req.user.id);
    if (stats.dst_remaining <= 0) return json(res, 429, { error: 'Your destroy allowance is cooling down.', cooldownUntil: stats.dst_cooldown_until });
    const remaining = stats.dst_remaining - 1;
    await db.collection('user_stats').updateOne(
        { user_id: req.user.id },
        {
            $set: {
                dst_remaining: remaining,
                dst_cooldown_until: remaining === 0 ? Date.now() + 30 * 60 * 1000 : 0,
            },
            $inc: { score: 1 },
        }
    );
    return json(res, 200, { dstRemaining: remaining, score: stats.score + 1 });
}));

// ==================== TRIAL MISSION ENGINE ====================
// Trials are persisted in MongoDB (collection: trials) with a TTL index on purgeAt.
// In-memory cache is used only as a write-through layer for sub-millisecond reads
// within the same process lifetime; on restart, the DB is authoritative.
const trialCache = new Map();

async function ensureTrialIndexes() {
    // Indexes are maintained in Supabase PostgreSQL schema
}

dbReady.then(ensureTrialIndexes).catch(() => {});

async function getTrial(tokenStr) {
    if (trialCache.has(tokenStr)) return trialCache.get(tokenStr);
    if (db) {
        try {
            const doc = await db.trials.get(tokenStr);
            if (doc) {
                trialCache.set(tokenStr, doc);
                return doc;
            }
        } catch (err) {
            logEvent('TRIAL_GET_WARN', { error: err.message });
        }
    }
    return null;
}

async function saveTrial(trial) {
    trialCache.set(trial.token, trial);
    if (db) {
        try {
            await db.trials.save(trial);
        } catch (err) {
            logEvent('TRIAL_SAVE_WARN', { error: err.message });
        }
    }
}

// Keep cache tidy (entries expire naturally in DB via TTL, we mirror that in cache)
setInterval(() => {
    const now = Date.now();
    for (const [t, trial] of trialCache.entries()) {
        if (now >= trial.purgeAt) trialCache.delete(t);
    }
}, 15000);

app.post('/api/trial/start', rateLimit('trial-start', 15, 15 * 60 * 1000), async (req, res) => {
    try {
        const trialToken = crypto.randomBytes(16).toString('hex');
        const digit1 = crypto.randomInt(0, 10);
        const digit2 = crypto.randomInt(0, 10);
        const digit3 = crypto.randomInt(0, 10);
        const secret = `${digit1}${digit2}${digit3}`;
        const now = Date.now();
        const durationMs = 5 * 60 * 1000;
        const purgeAt = new Date(now + 10 * 60 * 1000); // Date so MongoDB TTL works

        const trial = {
            token: trialToken,
            host: 'Main Server',
            title: 'Protocol: Reward Asset',
            filename: 'congratulations.pdf',
            secret,
            status: 'active',
            createdAt: now,
            expiresAt: now + durationMs,
            purgeAt,
            hint: 'Three secret digits unlock the congratulatory reward document. Analyze the server clues carefully.',
            attempts: [],
            defusedAt: null,
        };

        await saveTrial(trial);
        logEvent('TRIAL_STARTED', { token: trialToken, expiresAt: trial.expiresAt });

        return json(res, 200, {
            token: trialToken,
            title: trial.title,
            host: trial.host,
            filename: trial.filename,
            remainingMs: durationMs,
            expiresAt: trial.expiresAt,
            purgeAt: purgeAt.getTime(),
        });
    } catch (err) {
        console.error('trial start error:', err);
        return json(res, 500, { error: 'Could not initialize trial protocol.' });
    }
});

app.get('/api/trial/:token', async (req, res) => {
    const trial = await getTrial(req.params.token);
    if (!trial || Date.now() >= new Date(trial.purgeAt).getTime()) {
        return json(res, 404, { error: 'This trial task has expired and has been permanently purged.' });
    }

    const now = Date.now();
    const TRIAL_GRACE_MS = 2500;
    if (trial.status === 'active' && now >= trial.expiresAt + TRIAL_GRACE_MS) {
        trial.status = 'expired';
        await saveTrial(trial);
    }

    return json(res, 200, {
        token: trial.token,
        title: trial.title,
        host: trial.host,
        filename: trial.filename,
        status: trial.status,
        remainingMs: Math.max(0, trial.expiresAt - now),
        expiresAt: trial.expiresAt,
        purgeAt: new Date(trial.purgeAt).getTime(),
        hint: trial.hint,
        gameType: 'guessthecode',
        defusedAt: trial.defusedAt,
    });
});

app.get('/api/trial/:token/config', async (req, res) => {
    const trial = await getTrial(req.params.token);
    if (!trial || Date.now() >= new Date(trial.purgeAt).getTime()) {
        return json(res, 404, { error: 'This trial task has expired and has been permanently purged.' });
    }

    const secret = trial.secret;
    const clues = cluesFor(secret);
    return json(res, 200, {
        game: 'guessthecode',
        hint: trial.hint,
        clues,
        attempts: trial.attempts,
       });
});

app.post('/api/trial/:token/guess', rateLimit('trial-guess', 60, 15 * 60 * 1000), async (req, res) => {
    const trial = await getTrial(req.params.token);
    if (!trial || Date.now() >= new Date(trial.purgeAt).getTime()) {
        return json(res, 404, { error: 'This trial task has expired and has been permanently purged.' });
    }

    const now = Date.now();
    const TRIAL_GRACE_MS = 2500;
    if (now >= trial.expiresAt + TRIAL_GRACE_MS) {
        trial.status = 'expired';
        await saveTrial(trial);
        return json(res, 409, { error: 'Time expired. The file was lost.' });
    }
    if (trial.status !== 'active') {
        return json(res, 409, { error: 'This trial is no longer active.' });
    }

    const guess = String(req.body.guess || '').trim();
    if (!/^\d{3}$/.test(guess)) {
        return json(res, 400, { error: 'Enter three digits.' });
    }

    const secret = trial.secret;
    const exact = [...guess].filter((digit, index) => digit === secret[index]).length;
    const shared = [...new Set(guess)].reduce((total, digit) => total + Math.min([...guess].filter((item) => item === digit).length, [...secret].filter((item) => item === digit).length), 0);
    const misplaced = shared - exact;

    trial.attempts.push({ guess, exact, misplaced });

    if (guess === secret) {
        trial.status = 'defused';
        trial.defusedAt = now;
        await saveTrial(trial);
        logEvent('TRIAL_DEFUSED', { token: trial.token, attempts: trial.attempts.length });
        return json(res, 200, {
            won: true,
            message: "Well done ! here's your reward. You might receive later other files to save but for now enjoy your achievement :)",
            rewardUrl: `/api/trial/${trial.token}/reward`,
            remainingMs: Math.max(0, trial.expiresAt - now),
        });
    }

    await saveTrial(trial);
    return json(res, 200, { won: false, exact, misplaced });
});

app.get('/api/trial/:token/reward', async (req, res) => {
    const trial = await getTrial(req.params.token);
    if (!trial || Date.now() >= new Date(trial.purgeAt).getTime()) {
        return json(res, 404, { error: 'This trial task has expired and has been permanently purged.' });
    }
    if (trial.status !== 'defused') {
        return json(res, 403, { error: 'Access denied. The file is locked until defused.' });
    }

    const rewardPath = path.join(rootDir, 'congratulations.pdf');
    if (!fs.existsSync(rewardPath)) {
        return json(res, 404, { error: 'Reward file missing on server.' });
    }

    if (req.query.download === '1') {
        res.setHeader('Content-Disposition', 'attachment; filename="congratulations.pdf"');
    } else {
        res.setHeader('Content-Disposition', 'inline; filename="congratulations.pdf"');
    }
    res.setHeader('Content-Type', 'application/pdf');
    const pdfStream = fs.createReadStream(rewardPath);
    return pdfStream.pipe(res);
});

app.use((err, req, res, next) => {
    console.error('Unhandled API Error:', err?.message);
    logEvent('API_UNHANDLED_ERROR', { path: safeLogPath(req.path), message: err?.message });
    if (res.headersSent) return next(err);
    return json(res, 500, { error: 'Internal server error.' });
});

function firstHtmlFile(directory) {
    return fs.readdirSync(directory)
        .filter((entry) => path.extname(entry).toLowerCase() === '.html')
        .sort((first, second) => first.localeCompare(second))[0];
}

function localeFromPath(requestPath) {
    const match = String(requestPath || '').match(/^\/(en|fr|de)(?=\/|$)/);
    return match ? match[1] : 'en';
}

function sendNotFound(res, locale = 'en') {
    const safeLocale = ['en', 'fr', 'de'].includes(locale) ? locale : 'en';
    try {
        let content = fs.readFileSync(path.join(rootDir, '404.html'));
        const connectionAssets = `<link rel="icon" type="image/x-icon" href="/favicon.ico"><link rel="stylesheet" href="/connection.css"><link rel="stylesheet" href="/locale.css"><script src="/connection.js" defer></script><script>window.APP_LOCALE = ${JSON.stringify(safeLocale)};</script><script src="/locale.js"></script>`;
        content = Buffer.from(content.toString('utf8').replace('</head>', `${connectionAssets}</head>`));
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(content);
    } catch (error) {
        console.error('Error loading 404 page:', error.message);
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
    }
}

const staticServer = http.createServer(async (req, res) => {
    let requestPath;

    try {
        requestPath = decodeURIComponent(new URL(req.url, `http://${req.headers.host}`).pathname);
    } catch {
        sendNotFound(res);
        return;
    }

    const localeMatch = requestPath.match(/^\/(en|fr|de)(?=\/|$)/);
    const locale = localeMatch ? localeMatch[1] : null;
    const assetPath = localeMatch ? requestPath.slice(localeMatch[0].length) || '/' : requestPath;

    const requestedPath = path.resolve(rootDir, `.${assetPath}`);
    if (requestedPath !== rootDir && !requestedPath.startsWith(`${rootDir}${path.sep}`)) {
        sendNotFound(res, locale || 'en');
        return;
    }
    const relativePath = path.relative(rootDir, requestedPath);
    const pathParts = relativePath.split(path.sep);
    const hasSensitiveName = pathParts.some((part) => part.startsWith('.') || sensitiveNames.has(part) || part.endsWith('.env') || part.endsWith('.pem') || part.endsWith('.key') || part.endsWith('.log'));
    if (hasSensitiveName || requestedPath === privateDir || requestedPath.startsWith(`${privateDir}${path.sep}`) || requestedPath === feedbackDir || requestedPath.startsWith(`${feedbackDir}${path.sep}`) || requestedPath === logFile) {
        sendNotFound(res, locale || 'en');
        return;
    }

    let filePath = requestedPath;
    try {
        if (requestPath === '/') {
            res.writeHead(301, { Location: '/en/homepage/' });
            res.end();
            return;
        } else if (locale && (assetPath === '/' || assetPath === '')) {
            res.writeHead(301, { Location: `/${locale}/homepage/` });
            res.end();
            return;
        } else if (fs.statSync(requestedPath).isDirectory()) {
            if (!requestPath.endsWith('/')) {
                res.writeHead(301, { Location: `${requestPath}/` });
                res.end();
                return;
            }
            const htmlFile = firstHtmlFile(requestedPath);
            if (!htmlFile) {
                sendNotFound(res, locale || 'en');
                return;
            }
            filePath = path.join(requestedPath, htmlFile);
        }

        let content = fs.readFileSync(filePath);
        const ext = path.extname(filePath).toLowerCase();
        const contentType = contentTypes[ext] || 'application/octet-stream';
        const headers = {
            'Content-Type': contentType,
            'X-Content-Type-Options': 'nosniff',
        };
        if (ext === '.js') {
            headers['X-SourceMap'] = '';
            headers['SourceMap'] = '';
            headers['Cache-Control'] = 'no-cache';
            const stringContent = content.toString('utf8');
            if (stringContent.includes('sourceMappingURL')) {
                content = Buffer.from(stringContent.replace(/\/\/#\s*sourceMappingURL=[^\s]+/g, ''));
            }
        }
        if (ext === '.html') {
            headers['Content-Security-Policy'] = "frame-ancestors 'self' https://*.itch.io https://itch.io https://*.hwcdn.net;";
            const connectionAssets = `<link rel="icon" type="image/x-icon" href="/favicon.ico"><link rel="stylesheet" href="/connection.css"><link rel="stylesheet" href="/locale.css"><script src="/connection.js" defer></script><script>window.APP_LOCALE = ${JSON.stringify(locale || 'en')};</script><script src="/locale.js"></script>`;
            content = Buffer.from(content.toString('utf8').replace('</head>', `${connectionAssets}</head>`));
        }
        res.writeHead(200, headers);
        res.end(content);
    } catch (err) {
        if (err.code !== 'ENOENT' && err.code !== 'ENOTDIR') {
            console.error(`Error loading ${filePath}:`, err.message);
        }
        sendNotFound(res, locale || 'en');
    }
});

const server = http.createServer((req, res) => {
    if (req.url.startsWith('/api/')) return app(req, res);
    return staticServer.emit('request', req, res);
});

server.on('clientError', (err, socket) => {
    if (err.code === 'ECONNRESET' || !socket.writable) return;
    socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
});

process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception:', err?.message);
    logEvent('UNCAUGHT_EXCEPTION', { message: err?.message });
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection:', reason instanceof Error ? reason.message : String(reason));
    logEvent('UNHANDLED_REJECTION', { reason: reason instanceof Error ? reason.message : String(reason) });
});

server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});