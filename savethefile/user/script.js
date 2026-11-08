const token = new URLSearchParams(location.search).get('token');
const loading = document.getElementById('loading');
const taskPanel = document.getElementById('task-panel');
const expired = document.getElementById('expired');
const error = document.getElementById('error');
const openGameButton = document.getElementById('open-game');
let task;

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
        if (task.status === 'aborted') {
            document.getElementById('closed-title').textContent = t('Unable to fetch conditions.');
            document.getElementById('closed-copy').textContent = t('The ultimatum was aborted. The file has been removed from the server.');
            document.getElementById('closed-outcome').textContent = t('Aborted');
        }
        return;
    }
    taskPanel.hidden = false;
    document.getElementById('condition').textContent = task.condition;
    document.getElementById('countdown').textContent = formatDuration(task.remainingMs);
    document.getElementById('game-countdown').textContent = formatDuration(task.remainingMs);
    openGameButton.hidden = !['guessthecode', '2048'].includes(task.gameType) || task.status !== 'active';
    if (task.status === 'defused') {
        document.getElementById('result').hidden = false;
        document.getElementById('result-copy').textContent = `This read-only result link expires in ${formatDuration(task.resolutionExpiresAt - Date.now())}. The file itself is no longer available.`;
        document.getElementById('result-file').textContent = task.filename;
        document.getElementById('result-user').textContent = task.defusedBy || 'Recipient';
        document.getElementById('result-time').textContent = formatDuration(task.resolvedRemainingMs);
        document.getElementById('result-score').textContent = `+${task.resolutionScore}`;
        const downloadButton = document.getElementById('download-file');
        downloadButton.hidden = !task.downloadAvailable || !task.downloadUrl;
        downloadButton.href = task.downloadUrl || '#';
    }
}

openGameButton.addEventListener('click', () => {
    document.getElementById('game-frame-wrap').hidden = false;
    const gamePath = task.gameType === '2048' ? '/savethefile/games/2048/' : '/savethefile/games/guessthecode/';
    document.getElementById('game-frame').src = `${localizedPath(gamePath)}?task=${encodeURIComponent(token)}`;
    openGameButton.hidden = true;
});

async function loadTask() {
    if (!token) throw new Error('This task link is missing its access token.');
    const response = await fetch(`/api/user/tasks/${encodeURIComponent(token)}`);
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    loading.hidden = true;
    render(result);
}

let pollTimer;

async function poll() {
    if (!task || (task.status !== 'active' && (!task.resolutionExpiresAt || task.resolutionExpiresAt <= Date.now()))) {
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
            error.textContent = result.error || 'This task is no longer available.';
        }
    } catch (pollErr) {
        // Keep polling through transient network error
    }
}

window.addEventListener('message', async (event) => {
    const gameFrame = document.getElementById('game-frame');
    if (event.origin !== window.location.origin) return;
    if (!gameFrame || event.source !== gameFrame.contentWindow) return;
    if (!task || !['game-won', 'game-2048-won'].includes(event.data?.type)) return;
    const is2048 = event.data.type === 'game-2048-won';
    if (event.data.task) render(event.data.task);
    const endpoint = is2048 ? `/api/user/tasks/${encodeURIComponent(token)}/game/2048/complete` : `/api/user/tasks/${encodeURIComponent(token)}/defuse`;
    const options = is2048 ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ proof: event.data.proof }) } : { method: 'POST' };
    const response = await fetch(endpoint, options);
    const result = await response.json();
    if (response.ok) render(result);
    else if (!event.data.task) error.textContent = result.error || 'The game was won, but the task could not be resolved.';
});

loadTask().catch((loadError) => {
    loading.hidden = true;
    error.textContent = loadError.message || 'This task could not be opened.';
});
pollTimer = setInterval(poll, 1000);
