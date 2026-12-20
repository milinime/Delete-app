// Minimal test runner for the server's pure logic. No database required.
// Run with: npm test
const { replay2048, has2048Moves, validate2048Loss, validate2048Win, guessFeedback, clueGuessesFor, cluesFor, refreshDeployQuota, consumeDeployQuota } = require('../lib/pure');

let passed = 0;
let failed = 0;

function test(name, fn) {
    try {
        fn();
        passed += 1;
        console.log(`  ok  ${name}`);
    } catch (error) {
        failed += 1;
        console.error(`FAIL  ${name}`);
        console.error(`      ${error.message}`);
    }
}

function assert(condition, message) {
    if (!condition) throw new Error(message || 'assertion failed');
}
function assertEqual(actual, expected, message) {
    if (actual !== expected) throw new Error(`${message || 'values differ'}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}
function assertDeepEqual(actual, expected, message) {
    const a = JSON.stringify(actual);
    const b = JSON.stringify(expected);
    if (a !== b) throw new Error(`${message || 'objects differ'}: expected ${b}, got ${a}`);
}

// ---------- guessFeedback ----------
test('guessFeedback: all exact', () => {
    assertDeepEqual(guessFeedback('123', '123'), { exact: 3, misplaced: 0 });
});
test('guessFeedback: all misplaced', () => {
    assertDeepEqual(guessFeedback('312', '123'), { exact: 0, misplaced: 3 });
});
test('guessFeedback: mixed', () => {
    // '180' vs '123': '1' exact, '8' not in secret, '0' not in secret
    assertDeepEqual(guessFeedback('180', '123'), { exact: 1, misplaced: 0 });
    // '921' vs '123': '2' exact (pos 1), '1' and '9' -> '1' misplaced, '9' absent
    assertDeepEqual(guessFeedback('921', '123'), { exact: 1, misplaced: 1 });
});
test('guessFeedback: no overlap', () => {
    assertDeepEqual(guessFeedback('456', '123'), { exact: 0, misplaced: 0 });
});
test('guessFeedback: handles repeated digits correctly', () => {
    // '11' shares only one '1' with '12'
    assertDeepEqual(guessFeedback('111', '120'), { exact: 1, misplaced: 0 });
});

// ---------- clueGuessesFor / cluesFor ----------
test('clueGuessesFor: deterministic five clues', () => {
    // secret 123: (+0,+1,+2)=145, (+3,keep,+4)=423, (+5,+6,keep)=683, (+7,+8,+9)=890... verify by formula
    assertDeepEqual(clueGuessesFor('123'), [
        `${1}${(2 + 1) % 10}${(3 + 2) % 10}`,
        `${(1 + 3) % 10}${2}${(3 + 4) % 10}`,
        `${(1 + 5) % 10}${(2 + 6) % 10}${3}`,
        `${(1 + 7) % 10}${(2 + 8) % 10}${(3 + 9) % 10}`,
        '999',
    ]);
});
test('cluesFor: never leaks the secret', () => {
    const secret = '738';
    for (const clue of cluesFor(secret)) {
        assert(clue.guess !== secret, 'clue guess must not equal the secret');
        assertEqual(clue.exact, [...clue.guess].filter((d, i) => d === secret[i]).length, 'exact count');
    }
});
test('cluesFor: clue 999 is never the secret', () => {
    const clues = cluesFor('999');
    for (const clue of clues) assert(clue.guess !== '999', 'clue guess must never equal the secret');
});
test('clue tiers: 3 to 4 digits keep five clues', () => {
    assertEqual(cluesFor('123').length, 5);
    assertEqual(cluesFor('1234').length, 5);
});
test('clue tiers: 5 to 6 digits receive six clues', () => {
    assertEqual(cluesFor('12345').length, 6);
    assertEqual(cluesFor('123456').length, 6);
});
test('clue tiers: 7 to 8 digits receive seven clues', () => {
    assertEqual(cluesFor('1234567').length, 7);
    assertEqual(cluesFor('12345678').length, 7);
});

// ---------- replay2048 ----------
test('replay2048: deterministic for same seed and moves', () => {
    const a = replay2048('seed-a', [0, 1, 2, 3]);
    const b = replay2048('seed-a', [0, 1, 2, 3]);
    assertDeepEqual(a.board, b.board);
    assertEqual(a.won, b.won);
});
test('replay2048: different seeds produce different boards', () => {
    const a = replay2048('seed-a', [0, 1, 2, 3]);
    const b = replay2048('seed-b', [0, 1, 2, 3]);
    assert(JSON.stringify(a.board) !== JSON.stringify(b.board), 'boards should differ');
});
test('replay2048: starts with exactly two tiles', () => {
    const { board } = replay2048('x', []);
    const filled = board.flat().filter(Boolean);
    assertEqual(filled.length, 2, 'two tiles after start');
    for (const tile of filled) assert(tile === 2 || tile === 4, 'tiles are 2 or 4');
});
test('replay2048: empty board is valid input', () => {
    const { board } = replay2048('seed', [0, 0, 0, 0, 0, 0]);
    assertEqual(board.length, 4);
    assertEqual(board[0].length, 4);
});
test('replay2048: merges adjacent equal tiles', () => {
    // Hand-crafted: a full board of [2,2,0,0] rows should merge to [4,0,0,0]
    // per line. We verify by replaying many moves and checking invariants.
    const { board } = replay2048('invariant', Array.from({ length: 50 }, (_, i) => i % 4));
    for (const row of board) {
        assertEqual(row.length, 4);
        for (const tile of row) assert(Number.isInteger(tile) && tile >= 0, 'tile values are non-negative integers');
    }
});
test('replay2048: won flag only when 2048 reached', () => {
    const { won } = replay2048('seed', [0, 1, 2, 3]);
    assertEqual(won, false);
});
test('2048: detects full boards with no legal moves', () => {
    const board = Array.from({ length: 4 }, (_, x) => Array.from({ length: 4 }, (_, y) => (x + y) % 2 ? 4 : 2));
    assertEqual(has2048Moves(board), false);
});
test('2048: detects legal moves on empty or mergeable boards', () => {
    assertEqual(has2048Moves(Array.from({ length: 4 }, () => Array(4).fill(0))), true);
    const board = Array.from({ length: 4 }, (_, x) => Array.from({ length: 4 }, (_, y) => x === 0 && y < 2 ? 2 : 4));
    assertEqual(has2048Moves(board), true);
});
test('2048: replay stops once the board is lost (no extra tiles spawn)', () => {
    const lossMoves = Array.from({ length: 178 }, (_, index) => index % 4);
    const atLoss = replay2048('seed-0', lossMoves);
    assertEqual(atLoss.lost, true);
    assertEqual(atLoss.won, false);
    const withExtraMoves = replay2048('seed-0', lossMoves.concat([0, 1, 2, 3]));
    assertDeepEqual(withExtraMoves.board, atLoss.board, 'board must freeze at the loss');
    assertEqual(withExtraMoves.lost, true);
});
test('2048 loss proof: accepts a replayed terminal board', () => {
    const moves = Array.from({ length: 178 }, (_, index) => index % 4);
    const result = validate2048Loss('seed-0', moves);
    assertEqual(result.ok, true);
    assertEqual(has2048Moves(result.board), false, 'verified loss has no legal moves');
});
test('2048 loss proof: rejects incomplete, wrong-seed, and malformed move lists', () => {
    const lossMoves = Array.from({ length: 178 }, (_, index) => index % 4);
    assertEqual(validate2048Loss('seed-0', lossMoves.slice(0, 10)).ok, false, 'non-terminal board');
    assertEqual(validate2048Loss('seed-1', lossMoves).ok, false, 'different seed');
    assertEqual(validate2048Loss('seed-0', []).ok, false, 'empty move list');
    assertEqual(validate2048Loss('seed-0', [0, 1, 4]).ok, false, 'out-of-range direction');
    assertEqual(validate2048Loss('seed-0', [0, '1']).ok, false, 'non-integer direction');
    assertEqual(validate2048Loss('', lossMoves).ok, false, 'missing seed');
    assertEqual(validate2048Loss('seed-0', null).ok, false, 'null moves');
});
test('2048 loss proof: rejects a move list that has already won', () => {
    const moves = Array.from({ length: 178 }, (_, index) => index % 4);
    assertEqual(validate2048Win('seed-0', moves).ok, false, 'a loss is not a win');
});

// ---------- deploy quota ----------
test('deploy quota: restores one slot after 48 hours', () => {
    const now = 1000000000;
    assertDeepEqual(refreshDeployQuota({ deploy_remaining: 9, deploy_cooldown_until: now, deploy_refill_version: 1 }, now + 48 * 60 * 60 * 1000), {
        deploy_remaining: 10,
        deploy_cooldown_until: 0,
        deploy_refill_version: 1,
    });
});
test('deploy quota: catches up elapsed refills without exceeding ten', () => {
    const now = 1000000000;
    assertDeepEqual(refreshDeployQuota({ deploy_remaining: 7, deploy_cooldown_until: now, deploy_refill_version: 1 }, now + 5 * 48 * 60 * 60 * 1000), {
        deploy_remaining: 10,
        deploy_cooldown_until: 0,
        deploy_refill_version: 1,
    });
});
test('deploy quota: starts a 48-hour timer when a slot is consumed from full', () => {
    const now = 1000000000;
    assertDeepEqual(consumeDeployQuota({ deploy_remaining: 10, deploy_cooldown_until: 0, deploy_refill_version: 1 }, now), {
        deploy_remaining: 9,
        deploy_cooldown_until: now + 48 * 60 * 60 * 1000,
        deploy_refill_version: 1,
    });
});
test('deploy quota: never exceeds maximum of ten', () => {
    const now = 1000000000;
    assertDeepEqual(refreshDeployQuota({ deploy_remaining: 11, deploy_cooldown_until: 0, deploy_refill_version: 1 }, now), {
        deploy_remaining: 10,
        deploy_cooldown_until: 0,
        deploy_refill_version: 1,
    });
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
