const token = new URLSearchParams(location.search).get('token');
const loading = document.getElementById('trial-loading');
const purgedPanel = document.getElementById('trial-purged');
const panel = document.getElementById('trial-panel');
const winCard = document.getElementById('win-card');
const failCard = document.getElementById('fail-card');
const countdownEl = document.getElementById('trial-countdown');
const hintEl = document.getElementById('trial-hint');
const guessStatus = document.getElementById('guess-status');
const cluesList = document.getElementById('clues-list');
const attemptsContainer = document.getElementById('attempts-container');
const attemptsList = document.getElementById('attempts-list');
const submitBtn = document.getElementById('submit-guess');
const form = document.getElementById('guess-form');
const digits = [...document.querySelectorAll('.digit')];

let trialData = null;
let timerInterval = null;

// ── Web Audio ─────────────────────────────────────────────────────────────────
let audioCtx = null;
let heartbeatId = null;
let heartbeatFiring = false;

function getAudioCtx() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    return audioCtx;
}

function playTone({ freq = 440, type = 'sine', gainPeak = 0.25, durationSec = 0.08, startDelay = 0 } = {}) {
    try {
        const ctx = getAudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime + startDelay);
        gain.gain.setValueAtTime(0, ctx.currentTime + startDelay);
        gain.gain.linearRampToValueAtTime(gainPeak, ctx.currentTime + startDelay + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startDelay + durationSec);
        osc.start(ctx.currentTime + startDelay);
        osc.stop(ctx.currentTime + startDelay + durationSec + 0.01);
    } catch (_) { /* silently ignore if AudioContext unavailable */ }
}

function playDigitClick() {
    playTone({ freq: 620, type: 'sine', gainPeak: 0.15, durationSec: 0.055 });
}

function playDefusalChime() {
    // C5 → E5 → G5 ascending arpeggio
    playTone({ freq: 523.25, type: 'sine', gainPeak: 0.3, durationSec: 0.25, startDelay: 0 });
    playTone({ freq: 659.25, type: 'sine', gainPeak: 0.3, durationSec: 0.25, startDelay: 0.22 });
    playTone({ freq: 783.99, type: 'sine', gainPeak: 0.35, durationSec: 0.45, startDelay: 0.44 });
}

function playFailBuzz() {
    try {
        const ctx = getAudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.35);
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.42);
    } catch (_) {}
}

function startHeartbeat(remainingMs) {
    stopHeartbeat();
    if (remainingMs > 60000 || heartbeatFiring) return;
    heartbeatFiring = true;
    function beat() {
        const remaining = trialData ? Math.max(0, trialData.expiresAt - Date.now()) : 0;
        if (remaining <= 0) { stopHeartbeat(); return; }
        playTone({ freq: 80, type: 'sine', gainPeak: 0.2, durationSec: 0.12 });
        const interval = remaining < 20000 ? 500 : 1000;
        heartbeatId = setTimeout(beat, interval);
    }
    beat();
}

function stopHeartbeat() {
    clearTimeout(heartbeatId);
    heartbeatFiring = false;
}
// ── End Web Audio ─────────────────────────────────────────────────────────────

// Prevent back navigation to the onboarding carousel
history.pushState(null, document.title, location.href);
window.addEventListener('popstate', () => {
    history.pushState(null, document.title, location.href);
});

function formatDuration(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const mins = String(Math.floor(total / 60)).padStart(2, '0');
    const secs = String(total % 60).padStart(2, '0');
    return `${mins}:${secs}`;
}

function addClueRow(container, code, exact, misplaced) {
    const row = document.createElement('div');
    row.className = 'row';
    const codeSpan = document.createElement('span');
    codeSpan.className = 'code';
    codeSpan.textContent = code.split('').join(' ');
    const resultSpan = document.createElement('span');
    resultSpan.className = 'result';
    resultSpan.textContent = `${exact} ${t('exact')} / ${misplaced} ${t('misplaced')}`;
    row.append(codeSpan, resultSpan);
    container.appendChild(row);
}

digits.forEach((input, index) => {
    input.addEventListener('input', () => {
        input.value = input.value.replace(/\D/g, '').slice(0, 1);
        if (input.value) {
            playDigitClick();
            if (digits[index + 1]) digits[index + 1].focus();
        }
    });
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !input.value && digits[index - 1]) {
            digits[index - 1].focus();
        }
    });
});

async function initTrial() {
    if (!token) {
        location.replace('/');
        return;
    }

    try {
        const res = await fetch(`/api/trial/${encodeURIComponent(token)}`, { cache: 'no-store' });
        if (res.status === 404) {
            loading.hidden = true;
            purgedPanel.hidden = false;
            return;
        }
        trialData = await res.json();
        if (!res.ok) throw new Error(trialData.error || t('Failed to open trial.'));

        if (trialData.status === 'defused') {
            loading.hidden = true;
            showWinState();
            return;
        }

        if (trialData.status === 'expired' || trialData.remainingMs <= 0) {
            loading.hidden = true;
            showFailState();
            return;
        }

        // Active State
        loading.hidden = true;
        panel.hidden = false;
        hintEl.textContent = trialData.hint;

        // Load clues
        const configRes = await fetch(`/api/trial/${encodeURIComponent(token)}/config`, { cache: 'no-store' });
        if (configRes.ok) {
            const configData = await configRes.json();
            cluesList.innerHTML = '';
            configData.clues.forEach((clue) => addClueRow(cluesList, clue.guess, clue.exact, clue.misplaced));
            if (configData.attempts && configData.attempts.length > 0) {
                attemptsContainer.hidden = false;
                configData.attempts.forEach((att) => addClueRow(attemptsList, att.guess, att.exact, att.misplaced));
            }
        }

        // Start Clock
        updateTimer();
        timerInterval = setInterval(updateTimer, 500);
        // Prime AudioContext on first user gesture (browser autoplay policy)
        document.addEventListener('click', () => { try { getAudioCtx(); } catch (_) {} }, { once: true });
        digits[0].focus();
    } catch (err) {
        loading.hidden = true;
        purgedPanel.hidden = false;
    }
}

function updateTimer() {
    if (!trialData) return;
    const remaining = Math.max(0, trialData.expiresAt - Date.now());
    countdownEl.textContent = formatDuration(remaining);
    // Start escalating heartbeat in the last minute
    if (remaining > 0 && remaining <= 60000) startHeartbeat(remaining);
    if (remaining <= 0) {
        clearInterval(timerInterval);
        showFailState();
    }
}

function showWinState() {
    clearInterval(timerInterval);
    stopHeartbeat();
    playDefusalChime();
    panel.hidden = true;
    winCard.hidden = false;
    const downloadBtn = document.getElementById('download-reward-btn');
    const viewBtn = document.getElementById('view-reward-btn');
    const rewardUrl = `/api/trial/${encodeURIComponent(token)}/reward`;
    if (downloadBtn) downloadBtn.href = `${rewardUrl}?download=1`;
    if (viewBtn) viewBtn.href = rewardUrl;
}

function showFailState() {
    clearInterval(timerInterval);
    stopHeartbeat();
    playFailBuzz();
    panel.hidden = true;
    failCard.hidden = false;
}

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const guess = digits.map((d) => d.value).join('');
    if (!/^\d{3}$/.test(guess) || submitBtn.disabled) {
        guessStatus.textContent = t('Please enter three digits before submitting.');
        guessStatus.className = 'message error';
        return;
    }

    submitBtn.disabled = true;
    guessStatus.textContent = t('Checking code against Main Server...');
    guessStatus.className = 'message';

    try {
        const res = await fetch(`/api/trial/${encodeURIComponent(token)}/guess`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ guess }),
        });
        const result = await res.json();

        if (res.status === 404) {
            clearInterval(timerInterval);
            panel.hidden = true;
            purgedPanel.hidden = false;
            return;
        }

        if (res.status === 409) {
            showFailState();
            return;
        }

        if (!res.ok) throw new Error(result.error || t('Failed to check code.'));

        if (result.won) {
            showWinState();
        } else {
            attemptsContainer.hidden = false;
            addClueRow(attemptsList, guess, result.exact, result.misplaced);
            guessStatus.textContent = `${t('Attempt')} ${guess}: ${result.exact} ${t('exact')}, ${result.misplaced} ${t('misplaced')}. ${t('Keep going!')}`;
            guessStatus.className = 'message error';
            digits.forEach((d) => { d.value = ''; });
            submitBtn.disabled = false;
            digits[0].focus();
        }
    } catch (err) {
        guessStatus.textContent = err.message;
        guessStatus.className = 'message error';
        submitBtn.disabled = false;
    }
});

initTrial();
