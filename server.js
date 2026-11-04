const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const multer = require('multer');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const ngrok = require('ngrok');

const PORT = 3000;
const supportedLocales = ['en', 'fr', 'de'];
const rootDir = __dirname;
const privateDir = path.resolve(process.env.SAVE_THE_FILE_DATA_DIR || path.join(rootDir, '.save-the-file-data'));
const logFile = path.resolve(process.env.SAVE_THE_FILE_LOG_FILE || path.join(rootDir, 'server.log.txt'));
const feedbackDir = path.resolve(process.env.SAVE_THE_FILE_FEEDBACK_DIR || path.join(rootDir, 'feedback'));
const cloudflareUrlFile = path.resolve(process.env.CLOUDFLARE_URL_FILE || path.join(rootDir, 'cloudflare.txt'));
const zrokPublicUrl = String(process.env.ZROK_PUBLIC_URL || 'https://theultimatum2026.shares.zrok.io').replace(/\/$/, '');
let publicBaseUrl = String(process.env.PUBLIC_BASE_URL || '').replace(/\/+$/, '');
const upload = multer({
    dest: privateDir,
    limits: { fileSize: 20 * 1024 * 1024 },
});

fs.mkdirSync(privateDir, { recursive: true, mode: 0o700 });
fs.mkdirSync(feedbackDir, { recursive: true, mode: 0o700 });
function logEvent(event, details = {}) {
    fs.appendFileSync(logFile, `${new Date().toISOString()} ${event} ${JSON.stringify(details)}\n`);
}
logEvent('SERVER_STARTING', { port: PORT });
const db = new sqlite3.Database(path.join(privateDir, 'save-the-file.sqlite'));
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '20kb' }));
app.get('/api/health', (req, res) => json(res, 200, { status: 'ok', time: Date.now() }));
app.get('/api/portals', (req, res) => {
    let cloudflareUrl = null;
    try {
        const candidate = fs.readFileSync(cloudflareUrlFile, 'utf8').trim();
        if (/^https:\/\/[a-z0-9-]+\.trycloudflare\.com\/?$/i.test(candidate)) cloudflareUrl = candidate.replace(/\/$/, '');
    } catch {}
    return json(res, 200, {
        portals: [
            { id: 'zrok', name: 'zrok', url: zrokPublicUrl, status: 'available' },
            { id: 'cloudflare', name: 'Cloudflare', url: cloudflareUrl, status: cloudflareUrl ? 'available' : 'unavailable' },
            { id: 'ngrok', name: 'ngrok', url: null, status: 'coming_soon' },
        ],
    });
});
app.post('/api/portal-handoff', requireUser(async (req, res) => {
    const handoffToken = token();
    const tokenHash = crypto.createHash('sha256').update(handoffToken).digest('hex');
    await dbRun('INSERT INTO portal_handoffs (token_hash, user_id, expires_at) VALUES (?, ?, ?)', [tokenHash, req.user.id, Date.now() + 2 * 60 * 1000]);
    return json(res, 201, { token: handoffToken });
}));

const speedPayload = crypto.randomBytes(64 * 1024);
app.get('/api/speed/rx', (req, res) => {
    res.writeHead(200, {
        'Content-Type': 'application/octet-stream',
        'Content-Length': speedPayload.length,
        'Cache-Control': 'no-store, no-cache',
    });
    res.end(speedPayload);
});
app.post('/api/speed/tx', express.raw({ type: '*/*', limit: '2mb' }), (req, res) => {
    const received = req.body ? req.body.length : 0;
    json(res, 200, { ok: true, received });
});
app.use((req, res, next) => {
    res.on('finish', () => logEvent('HTTP', { method: req.method, path: req.path, status: res.statusCode }));
    next();
});
const dbReady = new Promise((resolve, reject) => {
    db.serialize(() => {
        db.run('PRAGMA journal_mode = WAL');
        db.run(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT NOT NULL UNIQUE,
            username TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            pfp_data TEXT,
            created_at INTEGER NOT NULL
        )`);
        db.run(`CREATE TABLE IF NOT EXISTS verification_codes (
            email TEXT PRIMARY KEY,
            code TEXT NOT NULL,
            expires_at INTEGER NOT NULL
        )`);
        db.run(`CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL,
            expires_at INTEGER NOT NULL,
            FOREIGN KEY(user_id) REFERENCES users(id)
        )`);
        db.run(`CREATE TABLE IF NOT EXISTS portal_handoffs (
            token_hash TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL,
            expires_at INTEGER NOT NULL,
            consumed_at INTEGER,
            FOREIGN KEY(user_id) REFERENCES users(id)
        )`);
        db.run(`CREATE TABLE IF NOT EXISTS tasks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            host_user_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            filename TEXT NOT NULL,
            mime_type TEXT NOT NULL,
            condition TEXT NOT NULL,
            encrypted_path TEXT NOT NULL,
            encryption_key TEXT NOT NULL,
            host_token TEXT NOT NULL UNIQUE,
            user_token TEXT NOT NULL UNIQUE,
            expires_at INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'active',
            created_at INTEGER NOT NULL,
            defused_at INTEGER,
            resolution_expires_at INTEGER,
            resolved_remaining_ms INTEGER,
            defused_by_user_id INTEGER,
            resolution_score INTEGER,
            game_type TEXT,
            game_secret TEXT,
            game_won_at INTEGER,
            FOREIGN KEY(host_user_id) REFERENCES users(id)
        )`, (error) => {
            if (error) reject(error);
        });
        db.run(`CREATE TABLE IF NOT EXISTS task_recipients (
            task_id INTEGER NOT NULL,
            user_id INTEGER NOT NULL,
            PRIMARY KEY(task_id, user_id),
            FOREIGN KEY(task_id) REFERENCES tasks(id),
            FOREIGN KEY(user_id) REFERENCES users(id)
        )`);
        db.run(`CREATE TABLE IF NOT EXISTS user_stats (
            user_id INTEGER PRIMARY KEY,
            score INTEGER NOT NULL DEFAULT 0,
            dst_remaining INTEGER NOT NULL DEFAULT 15,
            dst_cooldown_until INTEGER NOT NULL DEFAULT 0,
            deploy_remaining INTEGER NOT NULL DEFAULT 10,
            deploy_cooldown_until INTEGER NOT NULL DEFAULT 0,
            defusal_cleared INTEGER NOT NULL DEFAULT 0,
            defusal_failed INTEGER NOT NULL DEFAULT 0,
            ultimatums_posed INTEGER NOT NULL DEFAULT 0,
            FOREIGN KEY(user_id) REFERENCES users(id)
        )`);
        db.run(`DELETE FROM task_recipients WHERE EXISTS (SELECT 1 FROM tasks WHERE tasks.id = task_recipients.task_id AND tasks.host_user_id = task_recipients.user_id)`);
        db.all('PRAGMA table_info(tasks)', (error, columns = []) => {
            if (error) return reject(error);
            const migrations = [
                ['outcome_awarded', 'INTEGER NOT NULL DEFAULT 0'],
                ['resolution_expires_at', 'INTEGER'],
                ['resolved_remaining_ms', 'INTEGER'],
                ['defused_by_user_id', 'INTEGER'],
                ['resolution_score', 'INTEGER'],
                ['game_type', 'TEXT'],
                ['game_secret', 'TEXT'],
                ['game_won_at', 'INTEGER'],
                ['downloaded_at', 'INTEGER'],
                ['downloaded_by_user_id', 'INTEGER'],
                ['download_count', 'INTEGER NOT NULL DEFAULT 0'],
            ].filter(([name]) => !columns.some((column) => column.name === name));
            let pending = migrations.length;
            if (!pending) return resolve();
            for (const [name, definition] of migrations) {
                db.run(`ALTER TABLE tasks ADD COLUMN ${name} ${definition}`, (migrationError) => {
                    if (migrationError) reject(migrationError);
                    pending -= 1;
                    if (!pending) resolve();
                });
            }
        });
    });
});

function dbRun(sql, params = []) {
    return new Promise((resolve, reject) => db.run(sql, params, function onRun(error) {
        if (error) reject(error); else resolve({ id: this.lastID, changes: this.changes });
    }));
}

function dbGet(sql, params = []) {
    return new Promise((resolve, reject) => db.get(sql, params, (error, row) => error ? reject(error) : resolve(row)));
}

function dbAll(sql, params = []) {
    return new Promise((resolve, reject) => db.all(sql, params, (error, rows) => error ? reject(error) : resolve(rows)));
}

const contentTypes = {
    '.css': 'text/css; charset=utf-8',
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
};

const randomConditions = [
    'Solve the three-question logic lock.',
    'Enter the secret phrase shown in the task panel.',
    'Complete the memory sequence without a mistake.',
];

function json(res, status, body) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(body));
}

function requestBaseUrl(req) {
    return publicBaseUrl || `${req.protocol}://${req.get('host')}`;
}

function token() {
    return crypto.randomBytes(32).toString('hex');
}

function encryptFile(inputPath, outputPath) {
    const key = crypto.randomBytes(32);
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const plaintext = fs.readFileSync(inputPath);
    const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const authTag = cipher.getAuthTag();
    fs.writeFileSync(outputPath, Buffer.concat([iv, authTag, ciphertext]), { mode: 0o600 });
    fs.rmSync(inputPath, { force: true });
    return key.toString('hex');
}

function decryptFile(encryptedPath, keyHex) {
    const payload = fs.readFileSync(encryptedPath);
    const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(keyHex, 'hex'), payload.subarray(0, 12));
    decipher.setAuthTag(payload.subarray(12, 28));
    return Buffer.concat([decipher.update(payload.subarray(28)), decipher.final()]);
}

function publicTask(task, baseUrl, includeHostToken = false, includeCondition = true) {
    const expiresAt = task.expiresAt ?? task.expires_at;
    const userToken = task.userToken ?? task.user_token;
    const hostToken = task.hostToken ?? task.host_token;
    const isDefused = task.status === 'defused';
    const fileAvailable = Boolean(task.encrypted_path && fs.existsSync(task.encrypted_path));
    const remainingMs = isDefused
        ? Math.max(0, task.resolved_remaining_ms || 0)
        : Math.max(0, expiresAt - Date.now());
    const result = {
        id: task.id,
        title: task.title,
        filename: task.filename,
        condition: includeCondition ? task.condition : null,
        gameType: task.game_type || task.gameType || null,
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
        result.defusedBy = task.defused_by_username || null;
        result.scoreWinner = isDefused ? (task.defused_by_username || task.host_username) : task.host_username;
        result.abortedMessage = task.status === 'aborted' ? 'Unable to fetch conditions. The ultimatum was aborted.' : null;
        result.downloadedAt = task.downloaded_at || null;
        result.downloadedBy = task.downloaded_by_username || null;
        result.downloadCount = task.download_count || 0;
    }
    if (includeHostToken) {
        result.hostToken = hostToken;
        result.gameSolution = task.game_secret || task.gameSecret || null;
        if (isDefused && fileAvailable) {
            result.hostDownloadUrl = `${baseUrl}/api/host/tasks/${hostToken}/download`;
        }
    }
    return result;
}

async function expireTasks() {
    const expired = await dbAll('SELECT * FROM tasks WHERE status = ? AND expires_at <= ?', ['active', Date.now()]);
    for (const task of expired) fs.rmSync(task.encrypted_path, { force: true });
    if (expired.length) await dbRun('UPDATE tasks SET status = ?, resolution_expires_at = ?, resolution_score = ? WHERE status = ? AND expires_at <= ?', ['expired', Date.now() + 24 * 60 * 60 * 1000, 20, 'active', Date.now()]);
    for (const task of expired) {
        if (task.outcome_awarded) continue;
        await dbRun(`INSERT INTO user_stats (user_id, score, ultimatums_posed) VALUES (?, 20, 1)
            ON CONFLICT(user_id) DO UPDATE SET score = score + 20`, [task.host_user_id]);
        const recipient = await dbGet('SELECT user_id FROM task_recipients WHERE task_id = ?', [task.id]);
        if (recipient) await dbRun('UPDATE user_stats SET defusal_failed = defusal_failed + 1, score = score - 10 WHERE user_id = ?', [recipient.user_id]);
        await dbRun('UPDATE tasks SET outcome_awarded = 1 WHERE id = ?', [task.id]);
        logEvent('ULTIMATUM_EXPIRED', { taskId: task.id, hostUserId: task.host_user_id });
    }
}

async function sessionUser(req) {
    const cookies = String(req.headers.cookie || '').split(';').map((item) => item.trim().split('='));
    const sessionToken = cookies.find(([name]) => name === 'session')?.[1];
    if (!sessionToken) return null;
    return dbGet(`SELECT users.id, users.email, users.username, users.pfp_data
        FROM sessions JOIN users ON users.id = sessions.user_id
        WHERE sessions.token = ? AND sessions.expires_at > ?`, [sessionToken, Date.now()]);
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
            console.error('requireUser handler error:', error);
            logEvent('API_ERROR', { path: req.path, message: error?.message, stack: error?.stack });
            return json(res, 500, { error: 'The request could not be completed.' });
        }
    };
}

function setSession(res, sessionToken) {
    res.setHeader('Set-Cookie', `session=${sessionToken}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800`);
}

function clearSession(res) {
    res.setHeader('Set-Cookie', 'session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
}

function userProfile(user) {
    return { id: user.id, email: user.email, username: user.username, pfpData: user.pfp_data || null };
}

async function ensureStats(userId) {
    await dbRun('INSERT OR IGNORE INTO user_stats (user_id) VALUES (?)', [userId]);
    const stats = await dbGet('SELECT * FROM user_stats WHERE user_id = ?', [userId]);
    const now = Date.now();
    if (stats.dst_cooldown_until && stats.dst_cooldown_until <= now && stats.dst_remaining < 15) {
        await dbRun('UPDATE user_stats SET dst_remaining = 15, dst_cooldown_until = 0 WHERE user_id = ?', [userId]);
        stats.dst_remaining = 15;
        stats.dst_cooldown_until = 0;
    }
    if (stats.deploy_cooldown_until && stats.deploy_cooldown_until <= now && stats.deploy_remaining < 10) {
        await dbRun('UPDATE user_stats SET deploy_remaining = 10, deploy_cooldown_until = 0 WHERE user_id = ?', [userId]);
        stats.deploy_remaining = 10;
        stats.deploy_cooldown_until = 0;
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
    await expireTasks();
    const task = await dbGet(`SELECT tasks.*, host.username AS host_username, defuser.username AS defused_by_username
        FROM tasks
        JOIN users AS host ON host.id = tasks.host_user_id
        LEFT JOIN users AS defuser ON defuser.id = tasks.defused_by_user_id
        WHERE tasks.${column} = ?`, [tokenValue]);
    if (task?.status !== 'active' && task?.resolution_expires_at && task.resolution_expires_at <= Date.now()) return null;
    return task;
}

function publicTaskList(tasksList, baseUrl) {
    return tasksList.map((task) => publicTask(task, baseUrl, true));
}

app.post('/api/auth/request-code', async (req, res) => {
    try {
        await dbReady;
        const email = String(req.body.email || '').trim().toLowerCase();
        if (!/^\S+@\S+\.\S+$/.test(email)) return json(res, 400, { error: 'Enter a valid email address.' });
        await dbRun('INSERT INTO verification_codes (email, code, expires_at) VALUES (?, ?, ?) ON CONFLICT(email) DO UPDATE SET code = excluded.code, expires_at = excluded.expires_at', [email, '00000', Date.now() + 15 * 60 * 1000]);
        return json(res, 200, { email, message: 'Verification code sent. On localhost, use 00000.' });
    } catch (error) { return json(res, 500, { error: 'Could not create a verification code.' }); }
});

app.post('/api/auth/verify-code', async (req, res) => {
    try {
        await dbReady;
        const email = String(req.body.email || '').trim().toLowerCase();
        const code = String(req.body.code || '').trim();
        const record = await dbGet('SELECT * FROM verification_codes WHERE email = ? AND expires_at > ?', [email, Date.now()]);
        if (!record || record.code !== code) return json(res, 400, { error: 'That verification code is invalid or expired.' });
        return json(res, 200, { verified: true, email });
    } catch (error) { return json(res, 500, { error: 'Could not verify the code.' }); }
});

app.post('/api/auth/register', async (req, res) => {
    try {
        await dbReady;
        const email = String(req.body.email || '').trim().toLowerCase();
        const username = String(req.body.username || '').trim();
        const password = String(req.body.password || '');
        const code = String(req.body.code || '').trim();
        const verification = await dbGet('SELECT * FROM verification_codes WHERE email = ? AND code = ? AND expires_at > ?', [email, code, Date.now()]);
        if (!verification || !/^\w{3,24}$/.test(username) || password.length < 8) return json(res, 400, { error: 'Verify your email, then choose a username and an 8+ character password.' });
        const existing = await dbGet('SELECT id FROM users WHERE email = ? OR username = ?', [email, username]);
        if (existing) return json(res, 409, { error: 'That email or username is already in use.' });
        const result = await dbRun('INSERT INTO users (email, username, password_hash, pfp_data, created_at) VALUES (?, ?, ?, ?, ?)', [email, username, await bcrypt.hash(password, 12), req.body.pfpData || null, Date.now()]);
        const sessionToken = token();
        await dbRun('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)', [sessionToken, result.id, Date.now() + 7 * 24 * 60 * 60 * 1000]);
        await dbRun('DELETE FROM verification_codes WHERE email = ?', [email]);
        setSession(res, sessionToken);
        return json(res, 201, { user: userProfile({ id: result.id, email, username, pfp_data: req.body.pfpData || null }) });
    } catch (error) { return json(res, 500, { error: 'Could not create the account.' }); }
});

app.post('/api/auth/login', async (req, res) => {
    try {
        await dbReady;
        const account = await dbGet('SELECT * FROM users WHERE email = ? OR username = ?', [String(req.body.login || '').trim().toLowerCase(), String(req.body.login || '').trim()]);
        if (!account || !(await bcrypt.compare(String(req.body.password || ''), account.password_hash))) return json(res, 401, { error: 'Login details are incorrect.' });
        const sessionToken = token();
        await dbRun('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)', [sessionToken, account.id, Date.now() + 7 * 24 * 60 * 60 * 1000]);
        setSession(res, sessionToken);
        return json(res, 200, { user: userProfile(account) });
    } catch (error) { return json(res, 500, { error: 'Could not log in.' }); }
});

app.post('/api/auth/logout', async (req, res) => {
    try {
        const cookies = String(req.headers.cookie || '').split(';').map((item) => item.trim().split('='));
        const sessionToken = cookies.find(([name]) => name === 'session')?.[1];
        if (sessionToken) await dbRun('DELETE FROM sessions WHERE token = ?', [sessionToken]);
        clearSession(res);
        return json(res, 200, { loggedOut: true });
    } catch (error) { return json(res, 500, { error: 'Could not log out.' }); }
});

app.get('/api/auth/me', requireUser(async (req, res) => json(res, 200, { user: userProfile(req.user) })));

app.get('/api/dashboard', requireUser(async (req, res) => {
    await expireTasks();
    const stats = await ensureStats(req.user.id);
    const hosted = await dbAll(`SELECT tasks.*, host.username AS host_username, defuser.username AS defused_by_username
        FROM tasks JOIN users AS host ON host.id = tasks.host_user_id
        LEFT JOIN users AS defuser ON defuser.id = tasks.defused_by_user_id
        WHERE tasks.host_user_id = ? ORDER BY tasks.created_at DESC`, [req.user.id]);
    const awaiting = await dbAll(`SELECT tasks.*, host.username AS host_username, defuser.username AS defused_by_username FROM tasks JOIN task_recipients ON task_recipients.task_id = tasks.id
        JOIN users AS host ON host.id = tasks.host_user_id LEFT JOIN users AS defuser ON defuser.id = tasks.defused_by_user_id
        WHERE task_recipients.user_id = ? AND tasks.host_user_id != ? ORDER BY tasks.created_at DESC`, [req.user.id, req.user.id]);
    return json(res, 200, { user: userProfile(req.user), stats: publicStats(stats), hosted: publicTaskList(hosted, requestBaseUrl(req)), awaiting: awaiting.map((task) => publicTask(task, requestBaseUrl(req), false, false)) });
}));

app.get('/api/profile', requireUser(async (req, res) => json(res, 200, { user: userProfile(req.user) })));

app.post('/api/feedback', requireUser(async (req, res) => {
    const feedback = String(req.body.feedback || '').trim();
    if (!feedback || feedback.length > 5000) return json(res, 400, { error: 'Feedback must be between 1 and 5000 characters.' });
    const date = new Date().toISOString();
    const record = {
        username: req.user.username,
        name: String(req.body.name || '').trim().slice(0, 120),
        date,
        email: req.user.email,
        feedback,
    };
    const safeUsername = req.user.username.replace(/[^A-Za-z0-9_-]/g, '_');
    const fileName = `${safeUsername}-${date.replace(/[^0-9]/g, '')}-${crypto.randomBytes(6).toString('hex')}.json`;
    fs.writeFileSync(path.join(feedbackDir, fileName), `${JSON.stringify(record, null, 2)}\n`, { mode: 0o600 });
    return json(res, 201, { saved: true });
}));

app.post('/api/host/tasks', upload.single('file'), requireUser(async (req, res) => {
    if (!req.file) return json(res, 400, { error: 'A file is required.' });
    const stats = await ensureStats(req.user.id);
    if (stats.deploy_remaining <= 0) {
        fs.rmSync(req.file.path, { force: true });
        return json(res, 429, { error: 'Your ultimatum quota is cooling down.', cooldownUntil: stats.deploy_cooldown_until });
    }
    const durationSeconds = Number(req.body.durationSeconds);
    const conditionMode = req.body.conditionMode;
    const customCondition = String(req.body.condition || '').trim();
    const title = String(req.body.title || '').trim();
    const gameDigits = [req.body.gameDigit1, req.body.gameDigit2, req.body.gameDigit3].map(Number);
    const validGame = conditionMode === 'game' && gameDigits.every((digit) => Number.isInteger(digit) && digit >= 0 && digit <= 9);
    if (!title || !Number.isSafeInteger(durationSeconds) || durationSeconds < 60 || durationSeconds > 7 * 24 * 60 * 60 || !['game', 'custom'].includes(conditionMode) || (conditionMode === 'custom' && !customCondition) || (conditionMode === 'game' && !validGame)) {
        fs.rmSync(req.file.path, { force: true });
        return json(res, 400, { error: 'Choose a title, valid countdown, and task condition.' });
    }
    const hostToken = token();
    const userToken = token();
    const encryptedPath = path.join(privateDir, `${hostToken}.bin`);
    let key;
    try { key = encryptFile(req.file.path, encryptedPath); } catch (error) { fs.rmSync(req.file.path, { force: true }); return json(res, 500, { error: 'The file could not be secured.' }); }
    const task = { hostToken, userToken, title, filename: req.file.originalname, mimeType: req.file.mimetype || 'application/octet-stream', condition: conditionMode === 'game' ? 'Guess the Code: crack the three-digit lock.' : customCondition, gameType: conditionMode === 'game' ? 'guessthecode' : null, gameSecret: conditionMode === 'game' ? gameDigits.join('') : null, encryptedPath, key, expiresAt: Date.now() + durationSeconds * 1000, status: 'active', host_user_id: req.user.id, created_at: Date.now() };
    try {
        const result = await dbRun(`INSERT INTO tasks (host_user_id, title, filename, mime_type, condition, encrypted_path, encryption_key, host_token, user_token, expires_at, status, created_at, game_type, game_secret) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [task.host_user_id, task.title, task.filename, task.mimeType, task.condition, task.encryptedPath, task.key, task.hostToken, task.userToken, task.expiresAt, task.status, task.created_at, task.gameType, task.gameSecret]);
        const remaining = stats.deploy_remaining - 1;
        await dbRun('UPDATE user_stats SET deploy_remaining = ?, deploy_cooldown_until = ?, ultimatums_posed = ultimatums_posed + 1 WHERE user_id = ?', [remaining, remaining === 0 ? Date.now() + 4 * 60 * 60 * 1000 : 0, req.user.id]);
        task.id = result.id;
        logEvent('ULTIMATUM_CREATED', { taskId: task.id, hostUserId: req.user.id, title: task.title, expiresAt: task.expiresAt });
        return json(res, 201, publicTask(task, requestBaseUrl(req), true));
    } catch (error) { fs.rmSync(encryptedPath, { force: true }); return json(res, 500, { error: 'Could not save the task.' }); }
}));

app.get('/api/host/tasks/:token', requireUser(async (req, res) => {
    const task = await taskByToken(req.params.token, 'host_token');
    if (!task || task.host_user_id !== req.user.id) return json(res, 404, { error: 'Task not found.' });
    return json(res, 200, publicTask(task, requestBaseUrl(req), true));
}));

app.post('/api/host/tasks/:token/defuse', requireUser(async (req, res) => {
    logEvent('BLOCKED_HOST_DEFUSE', { userId: req.user.id, token: req.params.token });
    return json(res, 403, { error: "You can't defuse your own file" });
}));

app.post('/api/host/tasks/:token/abort', requireUser(async (req, res) => {
    const task = await taskByToken(req.params.token, 'host_token');
    if (!task || task.host_user_id !== req.user.id) return json(res, 404, { error: 'Task not found.' });
    if (task.status !== 'active') return json(res, 409, { error: 'Only active ultimatums can be aborted.' });
    const now = Date.now();
    const updated = await dbRun('UPDATE tasks SET status = ?, resolution_expires_at = ?, resolution_score = ? WHERE id = ? AND status = ?', ['aborted', now + 24 * 60 * 60 * 1000, -15, task.id, 'active']);
    if (!updated.changes) return json(res, 409, { error: 'This ultimatum was already changed.' });
    fs.rmSync(task.encrypted_path, { force: true });
    await dbRun('INSERT INTO user_stats (user_id, score) VALUES (?, -15) ON CONFLICT(user_id) DO UPDATE SET score = score - 15', [req.user.id]);
    logEvent('ULTIMATUM_ABORTED', { taskId: task.id, hostUserId: req.user.id });
    return json(res, 200, publicTask({ ...task, status: 'aborted', resolution_expires_at: now + 24 * 60 * 60 * 1000, resolution_score: -15 }, requestBaseUrl(req), true));
}));

app.delete('/api/tasks/:id', requireUser(async (req, res) => {
    const task = await dbGet('SELECT * FROM tasks WHERE id = ?', [req.params.id]);
    if (!task || !['expired', 'defused', 'aborted'].includes(task.status)) return json(res, 409, { error: 'Only resolved ultimatums can be deleted.' });
    const recipient = await dbGet('SELECT user_id FROM task_recipients WHERE task_id = ?', [task.id]);
    if (task.host_user_id !== req.user.id && (!recipient || recipient.user_id !== req.user.id)) return json(res, 404, { error: 'Task not found.' });
    fs.rmSync(task.encrypted_path, { force: true });
    await dbRun('DELETE FROM task_recipients WHERE task_id = ?', [task.id]);
    await dbRun('DELETE FROM tasks WHERE id = ?', [task.id]);
    return json(res, 200, { deleted: true });
}));

app.post('/api/tasks/:id/remove-file', requireUser(async (req, res) => {
    const task = await dbGet('SELECT * FROM tasks WHERE id = ?', [req.params.id]);
    if (!task || task.status !== 'defused') return json(res, 409, { error: 'Only defused files can be removed.' });
    const recipient = await dbGet('SELECT user_id FROM task_recipients WHERE task_id = ?', [task.id]);
    if (task.host_user_id !== req.user.id && (!recipient || recipient.user_id !== req.user.id)) return json(res, 404, { error: 'Task not found.' });
    const removedAt = Date.now();
    fs.rmSync(task.encrypted_path, { force: true });
    await dbRun('UPDATE tasks SET resolution_expires_at = ?, resolved_remaining_ms = 0 WHERE id = ?', [removedAt, task.id]);
    return json(res, 200, publicTask({ ...task, resolution_expires_at: removedAt, resolved_remaining_ms: 0 }, requestBaseUrl(req), task.host_user_id === req.user.id));
}));

app.get('/api/user/tasks/:token', async (req, res) => {
    try {
        await dbReady;
        const task = await taskByToken(req.params.token, 'user_token');
        if (!task) return json(res, 404, { error: 'This task link is invalid.' });
        const user = await sessionUser(req);
        if (user && user.id !== task.host_user_id) await dbRun('INSERT OR IGNORE INTO task_recipients (task_id, user_id) VALUES (?, ?)', [task.id, user.id]);
        return json(res, 200, publicTask(task, requestBaseUrl(req)));
    } catch (error) { return json(res, 500, { error: 'This task could not be opened.' }); }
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
        if (task.status === 'defused' && task.defused_by_user_id === user.id) {
            return json(res, 200, publicTask(task, requestBaseUrl(req)));
        }
        if (task.status !== 'active') return json(res, 409, { error: 'This ultimatum is no longer active.' });
        await dbRun('INSERT OR IGNORE INTO task_recipients (task_id, user_id) VALUES (?, ?)', [task.id, user.id]);
        const resolvedAt = Date.now();
        const remaining = Math.max(0, task.expires_at - resolvedAt);
        const updated = await dbRun(`UPDATE tasks SET status = ?, defused_at = ?, resolution_expires_at = ?, resolved_remaining_ms = ?, defused_by_user_id = ?, resolution_score = ? WHERE id = ? AND status = ?`, ['defused', resolvedAt, resolvedAt + 24 * 60 * 60 * 1000, remaining, user.id, 15, task.id, 'active']);
        if (!updated.changes) return json(res, 409, { error: 'This ultimatum was already resolved.' });
        await dbRun(`INSERT INTO user_stats (user_id, score, defusal_cleared) VALUES (?, 15, 1) ON CONFLICT(user_id) DO UPDATE SET score = score + 15, defusal_cleared = defusal_cleared + 1`, [user.id]);
        await dbRun(`INSERT INTO user_stats (user_id, score) VALUES (?, -15) ON CONFLICT(user_id) DO UPDATE SET score = score - 15`, [task.host_user_id]);
        logEvent('ULTIMATUM_DEFUSED', { taskId: task.id, hostUserId: task.host_user_id, recipientUserId: user.id });
        return json(res, 200, publicTask({ ...task, status: 'defused', defused_at: resolvedAt, resolution_expires_at: resolvedAt + 24 * 60 * 60 * 1000, resolved_remaining_ms: remaining, defused_by_user_id: user.id, defused_by_username: user.username, resolution_score: 15 }, requestBaseUrl(req)));
    } catch (error) { return json(res, 500, { error: 'The file could not be defused.' }); }
});

app.post('/api/user/tasks/:token/game/guess', async (req, res) => {
    try {
        await dbReady;
        const user = await sessionUser(req);
        if (!user) return json(res, 401, { error: 'Log in before playing this game.' });
        const task = await taskByToken(req.params.token, 'user_token');
        if (!task || task.game_type !== 'guessthecode') return json(res, 404, { error: 'This game is unavailable.' });
        if (task.host_user_id === user.id) return json(res, 403, { error: "You can't defuse your own file" });
        if (task.status !== 'active') return json(res, 409, { error: 'This ultimatum is no longer active.' });
        const guess = String(req.body.guess || '');
        if (!/^\d{3}$/.test(guess)) return json(res, 400, { error: 'Enter three digits.' });
        const secret = task.game_secret;
        const exact = [...guess].filter((digit, index) => digit === secret[index]).length;
        const shared = [...new Set(guess)].reduce((total, digit) => total + Math.min([...guess].filter((item) => item === digit).length, [...secret].filter((item) => item === digit).length), 0);
        const misplaced = shared - exact;
        if (guess !== secret) return json(res, 200, { won: false, exact, misplaced });
        const resolvedAt = Date.now();
        const remaining = Math.max(0, task.expires_at - resolvedAt);
        const updated = await dbRun('UPDATE tasks SET status = ?, defused_at = ?, resolution_expires_at = ?, resolved_remaining_ms = ?, defused_by_user_id = ?, resolution_score = ? WHERE id = ? AND status = ?', ['defused', resolvedAt, resolvedAt + 24 * 60 * 60 * 1000, remaining, user.id, 15, task.id, 'active']);
        if (!updated.changes) return json(res, 409, { error: 'This ultimatum was already resolved.' });
        await dbRun('INSERT INTO user_stats (user_id, score, defusal_cleared) VALUES (?, 15, 1) ON CONFLICT(user_id) DO UPDATE SET score = score + 15, defusal_cleared = defusal_cleared + 1', [user.id]);
        await dbRun('INSERT INTO user_stats (user_id, score) VALUES (?, -15) ON CONFLICT(user_id) DO UPDATE SET score = score - 15', [task.host_user_id]);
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
        if (!task || task.game_type !== 'guessthecode') return json(res, 404, { error: 'This game is unavailable.' });
        if (task.host_user_id === user.id) return json(res, 403, { error: "You can't defuse your own file" });
        const secret = task.game_secret;
        const clueGuesses = [
            `${secret[0]}${(Number(secret[1]) + 1) % 10}${(Number(secret[2]) + 2) % 10}`,
            `${(Number(secret[0]) + 3) % 10}${secret[1]}${(Number(secret[2]) + 4) % 10}`,
            `${(Number(secret[0]) + 5) % 10}${(Number(secret[1]) + 6) % 10}${secret[2]}`,
            `${(Number(secret[0]) + 7) % 10}${(Number(secret[1]) + 8) % 10}${(Number(secret[2]) + 9) % 10}`,
            '999',
        ];
        return json(res, 200, { game: 'guessthecode', clues: clueGuesses });
    } catch (error) { return json(res, 500, { error: 'The game configuration could not be loaded.' }); }
});

app.get('/api/user/tasks/:token/download', async (req, res) => {
    try {
        await dbReady;
        const user = await sessionUser(req);
        if (!user) return json(res, 401, { error: 'Log in before downloading this file.' });
        const task = await taskByToken(req.params.token, 'user_token');
        if (!task) return json(res, 404, { error: 'This task link is invalid.' });
        if (task.status !== 'defused' || task.defused_by_user_id !== user.id) return json(res, 403, { error: 'Only the recipient who defused this file can download it.' });
        if (!fs.existsSync(task.encrypted_path)) return json(res, 410, { error: 'The file has been removed from the server.' });
        const content = decryptFile(task.encrypted_path, task.encryption_key);
        await dbRun('UPDATE tasks SET downloaded_at = ?, downloaded_by_user_id = ?, download_count = download_count + 1 WHERE id = ?', [Date.now(), user.id, task.id]);
        res.setHeader('Content-Type', task.mime_type || 'application/octet-stream');
        res.setHeader('Content-Disposition', `attachment; filename="${String(task.filename).replace(/[\\"\r\n]/g, '_')}"`);
        return res.end(content);
    } catch (error) { return json(res, 500, { error: 'The file could not be recovered.' }); }
});

app.post('/api/user/destroy', requireUser(async (req, res) => {
    const stats = await ensureStats(req.user.id);
    if (stats.dst_remaining <= 0) return json(res, 429, { error: 'Your destroy allowance is cooling down.', cooldownUntil: stats.dst_cooldown_until });
    const remaining = stats.dst_remaining - 1;
    await dbRun('UPDATE user_stats SET dst_remaining = ?, dst_cooldown_until = ?, score = score + 1 WHERE user_id = ?', [remaining, remaining === 0 ? Date.now() + 30 * 60 * 1000 : 0, req.user.id]);
    return json(res, 200, { dstRemaining: remaining, score: stats.score + 1 });
}));

app.use((err, req, res, next) => {
    console.error('Unhandled API Error:', err);
    logEvent('API_UNHANDLED_ERROR', { path: req.path, message: err?.message, stack: err?.stack });
    if (res.headersSent) return next(err);
    return json(res, 500, { error: 'Internal server error.' });
});

function firstHtmlFile(directory) {
    return fs.readdirSync(directory)
        .filter((entry) => path.extname(entry).toLowerCase() === '.html')
        .sort((first, second) => first.localeCompare(second))[0];
}

function sendNotFound(res) {
    try {
        let content = fs.readFileSync(path.join(rootDir, '404.html'));
        const connectionAssets = '<link rel="stylesheet" href="/connection.css"><script src="/connection.js" defer></script>';
        content = Buffer.from(content.toString('utf8').replace('</head>', `${connectionAssets}</head>`));
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(content);
    } catch (error) {
        console.error('Error loading 404 page:', error.message);
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
    }
}

async function consumePortalHandoff(req, res) {
    let requestUrl;
    try { requestUrl = new URL(req.url, `http://${req.headers.host}`); } catch { return false; }
    const handoff = requestUrl.searchParams.get('handoff');
    if (!handoff || !/^[a-f0-9]{64}$/i.test(handoff)) return false;
    try {
        await dbReady;
        const tokenHash = crypto.createHash('sha256').update(handoff).digest('hex');
        const record = await dbGet('SELECT user_id FROM portal_handoffs WHERE token_hash = ? AND consumed_at IS NULL AND expires_at > ?', [tokenHash, Date.now()]);
        if (!record) return false;
        const sessionToken = token();
        await dbRun('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)', [sessionToken, record.user_id, Date.now() + 7 * 24 * 60 * 60 * 1000]);
        await dbRun('UPDATE portal_handoffs SET consumed_at = ? WHERE token_hash = ?', [Date.now(), tokenHash]);
        setSession(res, sessionToken);
        requestUrl.searchParams.delete('handoff');
        res.writeHead(303, { Location: `${requestUrl.pathname}${requestUrl.search}` });
        res.end();
        return true;
    } catch (error) {
        console.error('Portal handoff error:', error.message);
        return false;
    }
}

const staticServer = http.createServer(async (req, res) => {
    if (await consumePortalHandoff(req, res)) return;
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
        sendNotFound(res);
        return;
    }
    if (requestedPath === privateDir || requestedPath.startsWith(`${privateDir}${path.sep}`) || requestedPath === feedbackDir || requestedPath.startsWith(`${feedbackDir}${path.sep}`) || requestedPath === logFile || requestedPath === cloudflareUrlFile) {
        sendNotFound(res);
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
                sendNotFound(res);
                return;
            }
            filePath = path.join(requestedPath, htmlFile);
        }

        let content = fs.readFileSync(filePath);
        const contentType = contentTypes[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
        if (path.extname(filePath).toLowerCase() === '.html') {
            const connectionAssets = `<link rel="stylesheet" href="/connection.css"><link rel="stylesheet" href="/locale.css"><script src="/connection.js" defer></script><script>window.APP_LOCALE = ${JSON.stringify(locale || 'en')};</script><script src="/locale.js"></script>`;
            content = Buffer.from(content.toString('utf8').replace('</head>', `${connectionAssets}</head>`));
        }
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(content);
    } catch (err) {
        if (err.code !== 'ENOENT' && err.code !== 'ENOTDIR') {
            console.error(`Error loading ${filePath}:`, err.message);
        }
        sendNotFound(res);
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
    console.error('Uncaught Exception:', err);
    logEvent('UNCAUGHT_EXCEPTION', { message: err?.message, stack: err?.stack });
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection:', reason);
    logEvent('UNHANDLED_REJECTION', { reason: reason instanceof Error ? reason.message : String(reason) });
});

let ngrokUrl = null;

async function announcePublicUrl() {
    if (process.env.DISABLE_PUBLIC_TUNNEL === '1' || process.env.DISABLE_TUNNEL === '1') return;
    const authtoken = process.env.NGROK_AUTHTOKEN;
    try {
        const connectOptions = { addr: PORT, proto: 'http' };
        if (authtoken) connectOptions.authtoken = authtoken;
        ngrokUrl = await ngrok.connect(connectOptions);
        if (!publicBaseUrl) publicBaseUrl = ngrokUrl;
        console.log(`Public URL (ngrok): ${ngrokUrl}`);
        logEvent('TUNNEL_CONNECTED', { provider: 'ngrok', url: ngrokUrl });
    } catch (error) {
        publicBaseUrl = String(process.env.PUBLIC_BASE_URL || '').replace(/\/+$/, '');
        console.warn(`ngrok tunnel unavailable: ${error.message}`);
        console.log(`The server is still available locally at http://localhost:${PORT}`);
        logEvent('TUNNEL_FAILED', { provider: 'ngrok', message: error.message });
    }
}

async function shutdown() {
    try {
        if (ngrokUrl) await ngrok.kill();
    } catch {}
    process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    announcePublicUrl();
});