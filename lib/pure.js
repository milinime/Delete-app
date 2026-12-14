// Pure, side-effect-free helpers extracted from server.js so they can be
// unit-tested without a database or running server.

/**
 * Replays a seeded 2048 game deterministically.
 * @param {string} seed
 * @param {number[]} moves integers 0-3 (up/right/down/left)
 * @returns {{ board: number[][], won: boolean }}
 */
function replay2048(seed, moves) {
    let state = 0;
    for (const character of String(seed)) state = Math.imul(state ^ character.charCodeAt(0), 16777619) | 0;
    const random = () => {
        state = (state + 0x6d2b79f5) | 0;
        let value = Math.imul(state ^ (state >>> 15), 1 | state);
        value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
    const board = Array.from({ length: 4 }, () => Array(4).fill(0));
    const addTile = () => {
        const cells = [];
        for (let x = 0; x < 4; x += 1) for (let y = 0; y < 4; y += 1) if (!board[x][y]) cells.push([x, y]);
        if (!cells.length) return;
        const cell = cells[Math.floor(random() * cells.length)];
        board[cell[0]][cell[1]] = random() < 0.9 ? 2 : 4;
    };
    addTile();
    addTile();
    for (const direction of moves) {
        const before = JSON.stringify(board);
        for (let line = 0; line < 4; line += 1) {
            const coordinates = direction === 0 ? [0, 1, 2, 3].map((y) => [line, y])
                : direction === 1 ? [3, 2, 1, 0].map((x) => [x, line])
                    : direction === 2 ? [3, 2, 1, 0].map((y) => [line, y])
                        : [0, 1, 2, 3].map((x) => [x, line]);
            const values = coordinates.map(([x, y]) => board[x][y]).filter(Boolean);
            const merged = [];
            for (let index = 0; index < values.length; index += 1) {
                if (values[index] === values[index + 1]) { merged.push(values[index] * 2); index += 1; } else merged.push(values[index]);
            }
            while (merged.length < 4) merged.push(0);
            coordinates.forEach(([x, y], index) => { board[x][y] = merged[index]; });
        }
        if (JSON.stringify(board) !== before) addTile();
    }
    return { board, won: board.some((column) => column.includes(2048)) };
}

/**
 * Mastermind-style feedback for a 3-digit guess against a 3-digit secret.
 * Returns the number of digits in exactly the right position and the number
 * of shared digits that are misplaced.
 */
function guessFeedback(guess, secret) {
    const exact = [...guess].filter((digit, index) => digit === secret[index]).length;
    const shared = [...new Set(guess)].reduce(
        (total, digit) => total + Math.min([...guess].filter((item) => item === digit).length, [...secret].filter((item) => item === digit).length),
        0
    );
    return { exact, misplaced: shared - exact };
}

/** The five fixed clue guesses derived from a secret (server-side clue list). */
function clueGuessesFor(secret) {
    return [
        `${secret[0]}${(Number(secret[1]) + 1) % 10}${(Number(secret[2]) + 2) % 10}`,
        `${(Number(secret[0]) + 3) % 10}${secret[1]}${(Number(secret[2]) + 4) % 10}`,
        `${(Number(secret[0]) + 5) % 10}${(Number(secret[1]) + 6) % 10}${secret[2]}`,
        `${(Number(secret[0]) + 7) % 10}${(Number(secret[1]) + 8) % 10}${(Number(secret[2]) + 9) % 10}`,
        '999',
    ];
}

/** Clue list plus feedback for each clue guess (never includes the secret). */
function cluesFor(secret) {
    return clueGuessesFor(secret).map((guess) => {
        const { exact, misplaced } = guessFeedback(guess, secret);
        return { guess, exact, misplaced };
    });
}

const DEPLOY_QUOTA_MAX = 10;
const DEPLOY_REFILL_INTERVAL = 48 * 60 * 60 * 1000;
const LEGACY_DEPLOY_COOLDOWN = 4 * 60 * 60 * 1000;

function refreshDeployQuota(stats, now = Date.now()) {
    let remaining = Math.max(0, Math.min(DEPLOY_QUOTA_MAX, Number(stats.deploy_remaining ?? DEPLOY_QUOTA_MAX)));
    let cooldownUntil = Number(stats.deploy_cooldown_until || 0);
    const refillVersion = Number(stats.deploy_refill_version || 0);

    if (refillVersion < 1) {
        if (remaining < DEPLOY_QUOTA_MAX) {
            const lastDeploymentAt = cooldownUntil ? cooldownUntil - LEGACY_DEPLOY_COOLDOWN : now;
            cooldownUntil = lastDeploymentAt + DEPLOY_REFILL_INTERVAL;
            if (cooldownUntil <= now) {
                const elapsedRefills = Math.floor((now - cooldownUntil) / DEPLOY_REFILL_INTERVAL) + 1;
                remaining = Math.min(DEPLOY_QUOTA_MAX, remaining + elapsedRefills);
                cooldownUntil = remaining === DEPLOY_QUOTA_MAX
                    ? 0
                    : cooldownUntil + elapsedRefills * DEPLOY_REFILL_INTERVAL;
            }
        } else {
            cooldownUntil = 0;
        }
    } else if (remaining < DEPLOY_QUOTA_MAX) {
        if (!cooldownUntil) cooldownUntil = now + DEPLOY_REFILL_INTERVAL;
        if (cooldownUntil <= now) {
            const elapsedRefills = Math.floor((now - cooldownUntil) / DEPLOY_REFILL_INTERVAL) + 1;
            remaining = Math.min(DEPLOY_QUOTA_MAX, remaining + elapsedRefills);
            cooldownUntil = remaining === DEPLOY_QUOTA_MAX
                ? 0
                : cooldownUntil + elapsedRefills * DEPLOY_REFILL_INTERVAL;
        }
    } else {
        cooldownUntil = 0;
    }

    return { deploy_remaining: remaining, deploy_cooldown_until: cooldownUntil, deploy_refill_version: 1 };
}

function consumeDeployQuota(stats, now = Date.now()) {
    const refreshed = refreshDeployQuota(stats, now);
    const remaining = Math.max(0, refreshed.deploy_remaining - 1);
    return {
        deploy_remaining: remaining,
        deploy_cooldown_until: refreshed.deploy_cooldown_until || now + DEPLOY_REFILL_INTERVAL,
        deploy_refill_version: 1,
    };
}

module.exports = { replay2048, guessFeedback, clueGuessesFor, cluesFor, refreshDeployQuota, consumeDeployQuota };
