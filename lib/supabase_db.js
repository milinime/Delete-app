// =========================================================================
// SUPABASE POSTGRESQL DATABASE ADAPTER
// =========================================================================
// Provides clean, promise-based query abstractions over Supabase tables:
// users, sessions, tasks, task_recipients, user_stats, trials, feedback, counters
// =========================================================================

function createDb(supabase) {
    if (!supabase) throw new Error('Supabase client is required for createDb');

    // 1. Counters (Atomic Sequences)
    async function getNextId(sequenceName) {
        const { data } = await supabase
            .from('counters')
            .select('seq')
            .eq('id', sequenceName)
            .maybeSingle();

        const nextSeq = Number(data?.seq || 0) + 1;
        await supabase
            .from('counters')
            .upsert({ id: sequenceName, seq: nextSeq });

        return nextSeq;
    }

    // 2. Users
    const users = {
        async findById(id) {
            const numId = Number(id);
            if (!numId) return null;
            const { data, error } = await supabase
                .from('users')
                .select('*')
                .eq('id', numId)
                .maybeSingle();
            if (error) throw error;
            return data;
        },

        async findByUsername(username) {
            if (!username) return null;
            const { data, error } = await supabase
                .from('users')
                .select('*')
                .ilike('username', String(username).trim())
                .maybeSingle();
            if (error) throw error;
            return data;
        },

        async findByEmail(email) {
            if (!email) return null;
            const { data, error } = await supabase
                .from('users')
                .select('*')
                .eq('email', String(email).trim().toLowerCase())
                .maybeSingle();
            if (error) throw error;
            return data;
        },

        async findByLogin(loginStr) {
            const clean = String(loginStr || '').trim();
            if (!clean) return null;
            let user = await users.findByUsername(clean);
            if (!user) {
                user = await users.findByEmail(clean);
            }
            return user;
        },

        async count() {
            const { count } = await supabase
                .from('users')
                .select('*', { count: 'exact', head: true });
            return count || 0;
        },

        async countDocuments() {
            return users.count();
        },

        async findOne(filter) {
            if (filter.id) return users.findById(filter.id);
            if (filter.email) return users.findByEmail(filter.email);
            if (filter.username) {
                if (typeof filter.username === 'object' && filter.username.$regex) {
                    const clean = filter.username.$regex.source.replace(/^\^|\$$/g, '');
                    return users.findByUsername(clean);
                }
                return users.findByUsername(filter.username);
            }
            if (filter.$or) {
                for (const cond of filter.$or) {
                    if (cond.username) {
                        const clean = cond.username.$regex
                            ? cond.username.$regex.source.replace(/^\^|\$$/g, '')
                            : cond.username;
                        const u = await users.findByUsername(clean);
                        if (u) return u;
                    }
                    if (cond.email) {
                        const u = await users.findByEmail(cond.email);
                        if (u) return u;
                    }
                }
            }
            return null;
        },

        async insertOne(userData) {
            const row = {
                id: Number(userData.id),
                username: userData.username,
                email: userData.email,
                password_hash: userData.password_hash,
                pfp_data: userData.pfp_data || null,
                created_at: Number(userData.created_at || Date.now()),
            };
            const { data, error } = await supabase
                .from('users')
                .insert(row)
                .select()
                .single();
            if (error) throw error;
            return { insertedId: row.id, data };
        },

        async create(userData) {
            return users.insertOne(userData);
        },
    };

    // 3. Sessions
    const sessions = {
        async findActive(token) {
            if (!token) return null;
            const now = Date.now();
            const { data, error } = await supabase
                .from('sessions')
                .select('*')
                .eq('token', token)
                .gt('expires_at', now)
                .maybeSingle();
            if (error) throw error;
            return data;
        },

        async findOne(filter) {
            if (filter.token) {
                if (filter.expires_at?.$gt) {
                    const { data } = await supabase
                        .from('sessions')
                        .select('*')
                        .eq('token', filter.token)
                        .gt('expires_at', filter.expires_at.$gt)
                        .maybeSingle();
                    return data;
                }
                const { data } = await supabase
                    .from('sessions')
                    .select('*')
                    .eq('token', filter.token)
                    .maybeSingle();
                return data;
            }
            return null;
        },

        async insertOne(sessionData) {
            const row = {
                token: sessionData.token,
                user_id: Number(sessionData.user_id),
                expires_at: Number(sessionData.expires_at),
                created_at: Number(sessionData.created_at || Date.now()),
            };
            const { error } = await supabase.from('sessions').insert(row);
            if (error) throw error;
            return row;
        },

        async create(sessionData) {
            return sessions.insertOne(sessionData);
        },

        async deleteOne(filter) {
            if (!filter.token) return { deletedCount: 0 };
            const { error } = await supabase.from('sessions').delete().eq('token', filter.token);
            return { deletedCount: error ? 0 : 1 };
        },

        async delete(token) {
            return sessions.deleteOne({ token });
        },
    };

    // 4. User Stats
    const user_stats = {
        async findByUserId(userId) {
            const numId = Number(userId);
            if (!numId) return null;
            const { data, error } = await supabase
                .from('user_stats')
                .select('*')
                .eq('user_id', numId)
                .maybeSingle();
            if (error) throw error;
            if (!data) return null;
            return {
                user_id: numId,
                score: Number(data.score || 0),
                ultimatums_posed: Number(data.ultimatums_posed || 0),
                defusal_cleared: Number(data.defusal_cleared || 0),
                defusal_failed: Number(data.defusal_failed || 0),
                dst_remaining: Number(data.dst_remaining ?? 15),
                dst_cooldown_until: Number(data.dst_cooldown_until || 0),
                deploy_remaining: Number(data.deploy_remaining ?? 10),
                deploy_cooldown_until: Number(data.deploy_cooldown_until || 0),
                deploy_refill_version: Number(data.deploy_refill_version || 0),
            };
        },

        async findOne(filter) {
            const userId = Number(filter.user_id || filter.id);
            return user_stats.findByUserId(userId);
        },

        async ensure(userId) {
            const numId = Number(userId);
            let stats = await user_stats.findByUserId(numId);
            if (!stats) {
                stats = {
                    user_id: numId,
                    score: 0,
                    ultimatums_posed: 0,
                    defusal_cleared: 0,
                    defusal_failed: 0,
                    dst_remaining: 15,
                    dst_cooldown_until: 0,
                    deploy_remaining: 10,
                    deploy_cooldown_until: 0,
                    deploy_refill_version: 1,
                };
                await supabase.from('user_stats').upsert(stats);
            }
            return stats;
        },

        async update(userId, fields = {}) {
            const numId = Number(userId);
            const { data } = await supabase
                .from('user_stats')
                .update(fields)
                .eq('user_id', numId)
                .select()
                .maybeSingle();
            return data;
        },

        async updateOne(filter, update, options = {}) {
            const userId = Number(filter.user_id || filter.id);
            if (!userId) return { modifiedCount: 0 };
            const { error } = await supabase.rpc('update_user_stats', {
                p_user_id: userId,
                p_increments: update.$inc || {},
                p_fields: { ...update.$setOnInsert, ...update.$set },
            });
            if (!error) return { modifiedCount: 1 };

            const { data: current, error: readError } = await supabase
                .from('user_stats')
                .select('*')
                .eq('user_id', userId)
                .maybeSingle();
            if (readError) throw new Error(`Could not read user stats: ${readError.message}`);

            const updated = { user_id: userId, ...(current || {}) };
            delete updated.user_id;
            const existingKeys = new Set(Object.keys(updated));
            for (const [key, delta] of Object.entries(update.$inc || {})) {
                if (existingKeys.has(key) || ['score', 'ultimatums_posed', 'defusal_cleared', 'defusal_failed'].includes(key)) {
                    updated[key] = Number(updated[key] || 0) + Number(delta || 0);
                    existingKeys.add(key);
                }
            }
            for (const [key, value] of Object.entries({ ...update.$setOnInsert, ...update.$set })) {
                if (existingKeys.has(key)) {
                    updated[key] = value;
                }
            }
            const { error: upsertError } = await supabase.from('user_stats').upsert({ user_id: userId, ...updated });
            if (upsertError) throw new Error(`Could not update user stats: ${upsertError.message}`);
            return { modifiedCount: 1 };
        },

        async inc(userId, increments = {}, setFields = {}) {
            return user_stats.updateOne({ user_id: userId }, { $inc: increments, $set: setFields });
        },
    };

    // 5. Tasks
    const TASK_COLUMNS = new Set([
        'id', 'host_user_id', 'host_token', 'user_token', 'title', 'filename',
        'condition', 'game_type', 'game_attempts', 'game_attempts_remaining',
        'game_seed', 'game_secret', 'duration_seconds', 'expires_at', 'status',
        'storage_path', 'encrypted_path', 'encryption_key', 'resolved_remaining_ms',
        'resolution_score', 'resolution_expires_at', 'resolution_reason',
        'file_available', 'created_at', 'defused_at', 'defused_by_user_id',
        'defused_by_username', 'downloaded_at', 'downloaded_by_user_id',
        'downloaded_by_username', 'download_count',
    ]);

    function pickTaskColumns(obj) {
        const out = {};
        for (const [k, v] of Object.entries(obj || {})) {
            if (TASK_COLUMNS.has(k) && v !== undefined) {
                out[k] = v;
            }
        }
        return out;
    }

    const tasks = {
        async findById(taskId) {
            const numId = Number(taskId);
            if (!numId) return null;
            const { data } = await supabase
                .from('tasks')
                .select('*')
                .eq('id', numId)
                .maybeSingle();
            return data;
        },

        async findByToken(column, tokenValue) {
            if (!tokenValue) return null;
            const { data } = await supabase
                .from('tasks')
                .select('*')
                .eq(column, tokenValue)
                .maybeSingle();
            return data;
        },

        async findByHostUserId(hostUserId) {
            const numId = Number(hostUserId);
            const { data } = await supabase
                .from('tasks')
                .select('*')
                .eq('host_user_id', numId)
                .order('created_at', { ascending: false });
            return data || [];
        },

        async findAwaiting(taskIds, excludeHostUserId) {
            if (!Array.isArray(taskIds) || taskIds.length === 0) return [];
            const numExclude = Number(excludeHostUserId);
            const { data } = await supabase
                .from('tasks')
                .select('*')
                .in('id', taskIds)
                .neq('host_user_id', numExclude)
                .order('created_at', { ascending: false });
            return data || [];
        },

        async findExpiredActive(now = Date.now()) {
            const { data } = await supabase
                .from('tasks')
                .select('*')
                .eq('status', 'active')
                .lte('expires_at', now);
            return data || [];
        },

        find(filter = {}) {
            return {
                sort(sortObj = {}) {
                    return {
                        async toArray() {
                            let q = supabase.from('tasks').select('*');
                            if (filter.host_user_id && typeof filter.host_user_id !== 'object') q = q.eq('host_user_id', Number(filter.host_user_id));
                            if (filter.id?.$in) q = q.in('id', filter.id.$in);
                            if (filter.host_user_id?.$ne) q = q.neq('host_user_id', Number(filter.host_user_id.$ne));
                            if (filter.status) q = q.eq('status', filter.status);
                            if (filter.expires_at?.$lte) q = q.lte('expires_at', filter.expires_at.$lte);
                            if (sortObj.created_at === -1) q = q.order('created_at', { ascending: false });
                            else if (sortObj.created_at === 1) q = q.order('created_at', { ascending: true });
                            const { data } = await q;
                            return data || [];
                        }
                    };
                },
                async toArray() {
                    return this.sort({}).toArray();
                }
            };
        },

        async findOne(filter) {
            if (filter.$or) {
                for (const item of filter.$or) {
                    const id = Number(item.id);
                    if (id) {
                        const t = await tasks.findById(id);
                        if (t) return t;
                    }
                }
                return null;
            }
            if (filter.id) return tasks.findById(filter.id);
            if (filter.host_token) return tasks.findByToken('host_token', filter.host_token);
            if (filter.user_token) return tasks.findByToken('user_token', filter.user_token);
            return null;
        },

        async insertOne(taskData) {
            const row = pickTaskColumns(taskData);
            const { data, error } = await supabase
                .from('tasks')
                .insert(row)
                .select()
                .single();
            if (error) throw error;
            return { insertedId: row.id, data };
        },

        async create(taskData) {
            return tasks.insertOne(taskData);
        },

        async update(taskId, updateFields, conditions = {}) {
            const numId = Number(taskId);
            const row = pickTaskColumns(updateFields);
            let query = supabase.from('tasks').update(row).eq('id', numId);
            if (conditions.status) query = query.eq('status', conditions.status);
            if (conditions.game_attempts_remaining != null) query = query.eq('game_attempts_remaining', conditions.game_attempts_remaining);
            const { data, error } = await query.select();
            if (error) throw error;
            const modifiedCount = (data && data.length > 0) ? data.length : 0;
            return { modifiedCount, data: data?.[0] };
        },

        async updateOne(filter, update, options = {}) {
            const taskId = Number(filter.id);
            if (!taskId) return { modifiedCount: 0 };
            const rawSets = update.$set ? { ...update.$set } : { ...update };
            delete rawSets.$set;
            delete rawSets.$inc;
            const sets = pickTaskColumns(rawSets);

            if (update.$inc && update.$inc.download_count) {
                const { data: cur } = await supabase.from('tasks').select('download_count').eq('id', taskId).maybeSingle();
                sets.download_count = Number(cur?.download_count || 0) + Number(update.$inc.download_count);
            }

            let query = supabase.from('tasks').update(sets).eq('id', taskId);
            if (filter.status) query = query.eq('status', filter.status);
            if (filter.game_attempts_remaining !== undefined) query = query.eq('game_attempts_remaining', filter.game_attempts_remaining);

            const { data, error } = await query.select();
            if (error) throw error;
            return { modifiedCount: (data && data.length > 0) ? data.length : 0 };
        },

        async deleteOne(filter) {
            const taskId = Number(filter.id);
            const { error } = await supabase.from('tasks').delete().eq('id', taskId);
            return { deletedCount: error ? 0 : 1 };
        },

        async delete(taskId) {
            return tasks.deleteOne({ id: taskId });
        },
    };

    // 6. Task Recipients
    const task_recipients = {
        async findForUser(userId) {
            const numId = Number(userId);
            const { data, error } = await supabase
                .from('task_recipients')
                .select('*')
                .eq('user_id', numId);
            if (error) throw error;
            return data || [];
        },

        async findByTask(taskId) {
            const numId = Number(taskId);
            const { data, error } = await supabase
                .from('task_recipients')
                .select('*')
                .eq('task_id', numId)
                .order('created_at', { ascending: true })
                .limit(1)
                .maybeSingle();
            if (error) throw error;
            return data;
        },

        async findOne(filter) {
            let q = supabase.from('task_recipients').select('*');
            if (filter.task_id) q = q.eq('task_id', Number(filter.task_id));
            if (filter.user_id) q = q.eq('user_id', Number(filter.user_id));
            const { data } = await q.maybeSingle();
            return data;
        },

        find(filter = {}) {
            return {
                async toArray() {
                    let q = supabase.from('task_recipients').select('*');
                    if (filter.user_id) q = q.eq('user_id', Number(filter.user_id));
                    if (filter.task_id) q = q.eq('task_id', Number(filter.task_id));
                    const { data, error } = await q;
                    if (error) throw error;
                    return data || [];
                }
            };
        },

        async updateOne(filter, update, options = {}) {
            const taskId = Number(filter.task_id);
            const userId = Number(filter.user_id);
            if (!taskId || !userId) return { modifiedCount: 0 };
            const row = {
                task_id: taskId,
                user_id: userId,
                created_at: Date.now(),
            };
            const { error } = await supabase
                .from('task_recipients')
                .upsert(row, { onConflict: 'task_id,user_id', ignoreDuplicates: true });
            if (error) throw new Error(`Could not record task view: ${error.message}`);
            return { modifiedCount: 1 };
        },

        async upsert(taskId, userId) {
            return task_recipients.updateOne({ task_id: taskId, user_id: userId }, {});
        },

        async deleteMany(filter) {
            let q = supabase.from('task_recipients').delete();
            if (filter.task_id) q = q.eq('task_id', Number(filter.task_id));
            if (filter.user_id) q = q.eq('user_id', Number(filter.user_id));
            const { error } = await q;
            return { deletedCount: error ? 0 : 1 };
        },

        async deleteByTask(taskId) {
            return task_recipients.deleteMany({ task_id: taskId });
        },
    };

    // 7. Trials
    const trials = {
        async get(tokenStr) {
            if (!tokenStr) return null;
            const now = Date.now();
            const { data } = await supabase
                .from('trials')
                .select('*')
                .eq('user_token', tokenStr)
                .maybeSingle();
            if (!data) return null;
            return {
                token: data.user_token,
                host: 'Main Server',
                title: 'Protocol: Reward Asset',
                filename: 'congratulations.pdf',
                secret: data.secret,
                status: now > Number(data.expires_at) ? 'expired' : 'active',
                createdAt: Number(data.created_at || now),
                expiresAt: Number(data.expires_at),
                purgeAt: new Date(Number(data.expires_at) + 5 * 60 * 1000),
                hint: 'Three secret digits unlock the congratulatory reward document. Analyze the server clues carefully.',
                attempts: [],
                defusedAt: null,
            };
        },

        async save(trial) {
            const row = {
                user_token: trial.token,
                secret: trial.secret,
                expires_at: Number(trial.expiresAt),
                created_at: Date.now(),
            };
            await supabase
                .from('trials')
                .upsert(row, { onConflict: 'user_token' });
        },
    };

    // 8. Feedback
    const feedback = {
        async insertOne(feedbackData) {
            const row = {
                name: feedbackData.name || null,
                email: feedbackData.email || null,
                portal: feedbackData.portal || null,
                message: feedbackData.feedback || feedbackData.message || '',
                created_at: Date.now(),
            };
            const { error } = await supabase.from('feedback').insert(row);
            return { insertedId: 1, error };
        },

        async create(feedbackData) {
            return feedback.insertOne(feedbackData);
        },
    };

    // 9. Persistent verification codes
    const verification_codes = {
        async findOne(query) {
            const email = String(query.email || '').trim().toLowerCase();
            if (!email) return null;
            let request = supabase.from('verification_codes').select('*').eq('email', email);
            if (query.expires_at?.$gt) request = request.gt('expires_at', Number(query.expires_at.$gt));
            const { data, error } = await request.maybeSingle();
            if (error) throw error;
            return data;
        },
        async updateOne(filter, update, options = {}) {
            const email = String(filter.email || '').trim().toLowerCase();
            if (!email) return { modifiedCount: 0 };
            const { data: current, error: readError } = await supabase.from('verification_codes').select('*').eq('email', email).maybeSingle();
            if (readError) throw readError;
            const record = { ...(current || {}), email };
            Object.assign(record, update.$set || {});
            for (const [key, increment] of Object.entries(update.$inc || {})) {
                record[key] = Number(record[key] || 0) + Number(increment || 0);
            }
            // Keep NOT NULL columns valid when an upsert creates a fresh row.
            if (update.$set && options.upsert) {
                if (record.method == null) record.method = 'local';
                if (record.expires_at == null) record.expires_at = 0;
                if (record.last_sent_at == null) record.last_sent_at = Date.now();
                if (record.attempts == null) record.attempts = 0;
                if (record.verified == null) record.verified = false;
            }
            const { error } = await supabase.from('verification_codes').upsert(record, { onConflict: 'email' });
            if (error) throw error;
            return { modifiedCount: 1 };
        },
        async deleteOne(filter) {
            const email = String(filter.email || '').trim().toLowerCase();
            if (!email) return { deletedCount: 0 };
            const { error } = await supabase.from('verification_codes').delete().eq('email', email);
            if (error) throw error;
            return { deletedCount: 1 };
        }
    };

    // Generic collection helper for backward compatibility
    function collection(name) {
        switch (name) {
            case 'users': return users;
            case 'sessions': return sessions;
            case 'user_stats': return user_stats;
            case 'tasks': return tasks;
            case 'task_recipients': return task_recipients;
            case 'trials': return trials;
            case 'feedback': return feedback;
            case 'verification_codes': return verification_codes;
            default:
                throw new Error(`Unknown collection: ${name}`);
        }
    }

    return {
        getNextId,
        users,
        sessions,
        user_stats,
        tasks,
        task_recipients,
        trials,
        feedback,
        verification_codes,
        collection,
    };
}

module.exports = { createDb };
