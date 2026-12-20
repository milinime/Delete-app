const token = new URLSearchParams(location.search).get('token');
const loading = document.getElementById('loading');
const taskPanel = document.getElementById('task-panel');
const expired = document.getElementById('expired');
const error = document.getElementById('error');
const openGameButton = document.getElementById('open-game');
const defuseTextButton = document.getElementById('defuse-text');
const loginLink = document.getElementById('login-link');
const gameAlert = document.getElementById('game-alert');
const gameFrameWrap = document.getElementById('game-frame-wrap');
const gameFrame = document.getElementById('game-frame');
const fullscreenGameButton = document.getElementById('fullscreen-game');
let task;
let isAuthenticated = false;
let authChecked = false;

function formatDuration(milliseconds) {
    const total = Math.max(0, Math.floor(milliseconds / 1000));
    return `${String(Math.floor(total / 3600)).padStart(2, '0')}:${String(Math.floor((total % 3600) / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function render(nextTask) {
    task = nextTask;
    if (['expired', 'aborted'].includes(task.status)) {
        taskPanel.hidden = true;
        expired.hidden = false;
        document.getElementById('expired-file').textContent = task.filename;
        document.getElementById('expired-score').textContent = `${task.resolutionScore > 0 ? '+' : ''}${task.resolutionScore}`;
        document.getElementById('expired-score-row').hidden = !task.gameType;
        if (task.status === 'aborted') {
            document.getElementById('closed-title').textContent = t('Unable to fetch conditions.');
            document.getElementById('closed-copy').textContent = t('The challenge was aborted. The file has been removed from the server.');
            document.getElementById('closed-outcome').textContent = t('Aborted');
        }
        if (task.resolutionReason === 'game_attempts_exhausted') {
            document.getElementById('closed-title').textContent = t('No retries left.');
            document.getElementById('closed-copy').textContent = t('The game was not completed in time. The file has been destroyed and the countdown expired.');
            document.getElementById('closed-outcome').textContent = t('Game failed');
        }
        return;
    }
    taskPanel.hidden = false;
    const senderPill = document.getElementById('sender-pill');
    if (senderPill) senderPill.textContent = task.hostUsername ? `• ${t('Sent by')} ${task.hostUsername}` : '';
    document.getElementById('condition').textContent = task.condition;
    updateClocks();
    if (task.gameType === '2048' && task.status === 'active') {
        gameAlert.hidden = false;
        gameAlert.textContent = `Alert : You have ${task.gameAttemptsRemaining} retries to solve this game otherwise no matter the time countdown you lose the file Make it count !`;
    } else {
        gameAlert.hidden = true;
    }
    updateAccountActions();
    if (task.status === 'defused') {
        document.getElementById('result').hidden = false;
        document.getElementById('result-file').textContent = task.filename;
        document.getElementById('result-user').textContent = task.defusedBy || t('Recipient');
        document.getElementById('result-time').textContent = formatDuration(task.resolvedRemainingMs);
        document.getElementById('result-score').textContent = `+${task.resolutionScore}`;
        document.getElementById('result-score').parentElement.hidden = !task.gameType;
        const downloadButton = document.getElementById('download-file');
        downloadButton.hidden = !task.downloadAvailable || !task.downloadUrl;
        downloadButton.href = task.downloadUrl || '#';
    }
}

function updateClocks() {
    if (!task) return;
    const remainingMs = task.status === 'active' ? Math.max(0, task.expiresAt - Date.now()) : task.remainingMs;
    document.getElementById('countdown').textContent = formatDuration(remainingMs);
    document.getElementById('game-countdown').textContent = formatDuration(remainingMs);
    if (task.status === 'defused') {
        document.getElementById('result-copy').textContent = `${t('This read-only result link expires in')} ${formatDuration(task.resolutionExpiresAt - Date.now())}${t('. The file itself is no longer available.')}`;
    }
}

function updateAccountActions() {
    const isGame = ['guessthecode', '2048'].includes(task.gameType);
    const isAvailable = task.status === 'active' || (task.status === 'defused' && task.downloadAvailable);
    openGameButton.hidden = !isGame || task.status !== 'active';
    openGameButton.disabled = !authChecked || !isAuthenticated;
    defuseTextButton.hidden = Boolean(task.gameType) || task.status !== 'active';
    defuseTextButton.disabled = !authChecked || !isAuthenticated;
    loginLink.hidden = !authChecked || isAuthenticated || !isAvailable;
    loginLink.href = `${localizedPath('/auth/')}?returnTo=${encodeURIComponent(location.pathname + location.search)}`;
}

openGameButton.addEventListener('click', () => {
    gameFrameWrap.hidden = false;
    gameFrameWrap.classList.remove('game-closing');
    requestAnimationFrame(() => gameFrameWrap.classList.add('game-opening'));
    const gamePath = task.gameType === '2048' ? '/savethefile/games/2048/' : '/savethefile/games/guessthecode/';
    const seedQuery = task.gameType === '2048' && task.gameSeed ? `&seed=${encodeURIComponent(task.gameSeed)}` : '';
    gameFrame.src = `${localizedPath(gamePath)}?task=${encodeURIComponent(token)}${seedQuery}`;
    openGameButton.hidden = true;
});

defuseTextButton.addEventListener('click', async () => {
    if (!task || task.gameType || task.status !== 'active' || !isAuthenticated) return;
    defuseTextButton.disabled = true;
    try {
        const response = await fetch(`/api/user/tasks/${encodeURIComponent(token)}/defuse`, { method: 'POST' });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'The file could not be defused.');
        render(result);
    } catch (requestError) {
        error.textContent = requestError.message;
        defuseTextButton.disabled = false;
    }
});

fullscreenGameButton.addEventListener('click', async () => {
    const target = gameFrameWrap;
    if (document.fullscreenElement) return document.exitFullscreen();
    if (target.requestFullscreen) await target.requestFullscreen();
});

function closeGameWithAnimation() {
    gameFrameWrap.classList.remove('game-opening');
    gameFrameWrap.classList.add('game-closing');
}

async function loadTask() {
    if (!token) throw new Error(t('This task link is missing its access token.'));
    const response = await fetch(`/api/user/tasks/${encodeURIComponent(token)}`);
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    loading.hidden = true;
    render(result);
}

let pollTimer;

async function poll() {
    if (!task) return;
    if (task.status !== 'active' && (!task.resolutionExpiresAt || task.resolutionExpiresAt <= Date.now())) {
        if (pollTimer) clearInterval(pollTimer);
        return;
    }
    try {
        const response = await fetch(`/api/user/tasks/${encodeURIComponent(token)}`);
        if (response.ok) {
            render(await response.json());
        } else if (response.status === 404 || response.status === 410) {
            if (pollTimer) clearInterval(pollTimer);
            const result = await response.json().catch(() => ({}));
            error.textContent = result.error || t('This task is no longer available.');
        }
    } catch (pollErr) {
        // Keep polling through transient network error
    }
}

window.addEventListener('message', async (event) => {
    if (event.origin !== window.location.origin) return;
    if (!gameFrame || event.source !== gameFrame.contentWindow) return;
    if (!task || !['game-won', 'game-2048-won', 'game-2048-failed'].includes(event.data?.type)) return;
    if (event.data.type === 'game-2048-failed') {
        const response = await fetch(`/api/user/tasks/${encodeURIComponent(token)}/game/2048/fail`, { method: 'POST' });
        const result = await response.json();
        if (!response.ok) return;
        task.gameAttemptsRemaining = result.attemptsRemaining;
        gameFrame.contentWindow.postMessage({ type: 'game-2048-attempts', remaining: result.attemptsRemaining }, window.location.origin);
        if (result.exhausted) {
            gameFrame.contentWindow.postMessage({ type: 'game-2048-exhausted' }, window.location.origin);
            closeGameWithAnimation();
            setTimeout(() => render(result.task), 650);
        } else {
            gameAlert.hidden = false;
            gameAlert.textContent = `${t('Alert : You have')} ${result.attemptsRemaining} ${t('retries to solve this game otherwise no matter the time countdown you lose the file Make it count !')}`;
        }
        return;
    }
    const is2048 = event.data.type === 'game-2048-won';
    const endpoint = is2048 ? `/api/user/tasks/${encodeURIComponent(token)}/game/2048/complete` : `/api/user/tasks/${encodeURIComponent(token)}/defuse`;
    const options = is2048 ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ proof: event.data.proof }) } : { method: 'POST' };
    const response = await fetch(endpoint, options);
    const result = await response.json();
    if (response.ok) render(result);
    else if (!event.data.task) error.textContent = result.error || t('The game was won, but the task could not be resolved.');
});

fetch('/api/profile').then((response) => {
    isAuthenticated = response.ok;
}).catch(() => {
    isAuthenticated = false;
}).finally(() => {
    authChecked = true;
    if (task) updateAccountActions();
});

loadTask().then(() => {
    pollTimer = setInterval(poll, 1000);
    setInterval(updateClocks, 1000);
}).catch((loadError) => {
    loading.hidden = true;
    error.textContent = loadError.message || t('This task could not be opened.');
});
