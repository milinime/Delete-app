const form = document.getElementById('task-form');
const steps = [...document.querySelectorAll('.step')];
const fileInput = document.getElementById('file');
const fileLabel = document.getElementById('file-label');
const conditionInput = document.getElementById('condition');
const gameHintInput = document.getElementById('game-hint');
const gameAttemptsInput = document.getElementById('game-attempts');
const gameAttemptsField = document.getElementById('game-attempts-field');
const deployed = document.getElementById('deployed');
const error = document.getElementById('error');
let currentStep = 0;
let task = null;
let pollTimer;

function showStep(index) {
        document.getElementById('host-status').textContent = task.defusedBy === task.hostUsername
            ? t('You defused the text condition. The file is unlocked for the recipient.')
            : t('The file was defused by the recipient.');
    steps.forEach((step, stepIndex) => step.classList.toggle('active', stepIndex === index));
    if (index === 3) {
        const mode = document.querySelector('input[name="conditionMode"]:checked').value;
        const condition = ['game', '2048'].includes(mode) ? gameHintInput.value.trim() : conditionInput.value.trim();
        const reviewEl = document.getElementById('review');
        reviewEl.replaceChildren();
        const items = [
            [t('Title'), document.getElementById('title').value],
            [t('File'), fileInput.files[0]?.name || t('None')],
            [t('Condition'), condition],
            ...(mode === '2048' ? [['2048 retries', gameAttemptsInput.value]] : []),
            ...(mode === 'game' ? [['Code length', `${gameSlotCount} digits`], ['Server clues', `${clueCountForSlots(gameSlotCount)} clues`]] : []),
            [t('Countdown'), formatDuration(getDuration())],
        ];
        items.forEach(([label, val]) => {
            const div = document.createElement('div');
            const span = document.createElement('span');
            span.textContent = label;
            const b = document.createElement('b');
            b.textContent = val;
            div.appendChild(span);
            div.appendChild(b);
            reviewEl.appendChild(div);
        });
    }
}

function getDuration() {
    return Number(document.getElementById('hours').value || 0) * 3600 + Number(document.getElementById('minutes').value || 0) * 60;
}

function formatDuration(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    const hours = String(Math.floor(total / 3600)).padStart(2, '0');
    const minutes = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
    const remaining = String(total % 60).padStart(2, '0');
    return `${hours}:${minutes}:${remaining}`;
}

function toAbsoluteShareUrl(rawUrl) {
    if (!rawUrl) return '';
    try {
        const parsed = new URL(rawUrl, window.location.origin);
        let pathAndQuery = parsed.pathname + parsed.search + parsed.hash;
        if (!pathAndQuery.startsWith('/')) pathAndQuery = '/' + pathAndQuery;
        const localized = typeof localizedPath === 'function' ? localizedPath(pathAndQuery) : pathAndQuery;
        const cleanPath = localized.startsWith('/') ? localized : `/${localized}`;
        return `${window.location.origin}${cleanPath}`;
    } catch (_) {
        const clean = String(rawUrl).startsWith('/') ? rawUrl : `/${rawUrl}`;
        return `${window.location.origin}${clean}`;
    }
}

function renderTask(nextTask) {
    task = nextTask;
    updateCountdown();
    document.getElementById('live-condition').textContent = task.condition;
    let seenStatus = document.getElementById('live-seen-status');
    if (!seenStatus) {
        seenStatus = document.createElement('p');
        seenStatus.id = 'live-seen-status';
        seenStatus.className = 'seen-status';
        document.querySelector('.live-card')?.after(seenStatus);
    }
    seenStatus.classList.toggle('seen', Boolean(task.hasBeenSeen));
    seenStatus.textContent = task.hasBeenSeen
        ? `✅ Seen by: ${task.seenByUsername || 'User'}`
        : task.gameType
            ? '⚠ Warning: Your file has not been seen yet. Ensure your task is seen at least once or you will lose 5 points.'
            : '⚠ Warning: Your file has not been seen yet.';
    let retryRow = document.getElementById('live-retries-row');
    if (!retryRow) {
        retryRow = document.createElement('div');
        retryRow.id = 'live-retries-row';
        const label = document.createElement('span');
        label.className = 'card-label';
        label.textContent = t('Retries remaining');
        const value = document.createElement('strong');
        value.id = 'live-retries';
        retryRow.appendChild(label);
        retryRow.appendChild(value);
        document.querySelector('.live-card')?.appendChild(retryRow);
    }
    retryRow.hidden = task.gameType !== '2048';
    if (task.gameType === '2048') {
        document.getElementById('live-retries').textContent = String(task.gameAttemptsRemaining);
    }
    document.getElementById('user-link').value = toAbsoluteShareUrl(task.userUrl);
    document.getElementById('solution-card').hidden = !task.gameSolution;
    document.getElementById('solution').textContent = task.gameSolution ? task.gameSolution.split('').join(' ') : '';
    if (task.status === 'defused') {
        document.getElementById('host-status').textContent = t('The file was defused by the recipient.');
    } else if (task.status === 'expired' && task.resolutionReason === 'unseen_expired') {
        document.getElementById('host-status').textContent = t('No recipient saw this ultimatum. You lost 5 points.');
    } else if (task.status === 'expired' && task.resolutionReason === 'game_attempts_exhausted') {
        document.getElementById('host-status').textContent = t('All retries were exhausted. The file was erased.');
    } else if (task.status === 'expired') {
        document.getElementById('host-status').textContent = t('The deadline passed. The encrypted file has been erased.');
    }
    document.getElementById('abort').hidden = task.status !== 'active';
    const defuseButton = document.getElementById('defuse');
    if (defuseButton) defuseButton.hidden = Boolean(task.gameType) || task.status !== 'active';
}

function updateCountdown() {
    if (!task) return;
    const remainingMs = task.status === 'active' ? Math.max(0, task.expiresAt - Date.now()) : task.remainingMs;
    document.getElementById('countdown').textContent = formatDuration(remainingMs / 1000);
}

const titleInput = document.getElementById('title');
const step1Continue = document.getElementById('step1-continue');
const titleWarning = document.getElementById('title-warning');

function validateStep1() {
    const titleVal = titleInput.value.trim();
    const hasTitle = titleVal.length > 0;
    const file = fileInput.files[0];
    const hasFile = !!file;

    if (!hasTitle) {
        step1Continue.disabled = true;
        step1Continue.style.opacity = '0.45';
        step1Continue.style.cursor = 'not-allowed';
        if (titleWarning) {
            titleWarning.hidden = false;
            titleWarning.textContent = t('You must set a name to continue');
        }
    } else {
        if (titleWarning) titleWarning.hidden = true;
        if (!hasFile) {
            step1Continue.disabled = true;
            step1Continue.style.opacity = '0.45';
            step1Continue.style.cursor = 'not-allowed';
        } else {
            step1Continue.disabled = false;
            step1Continue.style.opacity = '1';
            step1Continue.style.cursor = 'pointer';
        }
    }
}

titleInput.addEventListener('input', validateStep1);

fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    if (file && file.size > 20 * 1024 * 1024) {
        alert(t('File exceeds the maximum allowed size of 20 MB.'));
        fileInput.value = '';
        fileLabel.textContent = t('Drop a file here or browse');
        validateStep1();
        return;
    }
    fileLabel.textContent = file?.name || 'Drop a file here or browse';
    validateStep1();
});

document.querySelectorAll('input[name="conditionMode"]').forEach((input) => input.addEventListener('change', () => {
    conditionInput.disabled = input.value !== 'custom' || !input.checked;
    gameHintInput.disabled = !['game', '2048'].includes(input.value) || !input.checked;
    gameHintInput.required = ['game', '2048'].includes(input.value) && input.checked;
    gameAttemptsInput.disabled = input.value !== '2048' || !input.checked;
    gameAttemptsInput.required = input.value === '2048' && input.checked;
    gameAttemptsField.hidden = input.value !== '2048' || !input.checked;
    document.getElementById('game-code-fields').hidden = input.value !== 'game' || !input.checked;
    document.querySelectorAll('.game-code-fields input').forEach((digitInput) => { digitInput.required = input.value === 'game' && input.checked; });
    document.querySelectorAll('.choice').forEach((choice) => choice.classList.toggle('selected', choice.querySelector('input').checked));
    gameCodeSettings.hidden = input.value !== 'game' || !input.checked;
}));
gameAttemptsInput.disabled = true;
gameAttemptsInput.required = false;
gameAttemptsField.hidden = true;

document.querySelectorAll('.game-code-fields input').forEach((digitInput, index, inputs) => digitInput.addEventListener('input', () => {
    digitInput.value = digitInput.value.replace(/\D/g, '').slice(0, 1);
    if (digitInput.value && inputs[index + 1]) inputs[index + 1].focus();
}));

document.querySelectorAll('.next').forEach((button) => button.addEventListener('click', () => {
    if (currentStep === 0) {
        if (!titleInput.value.trim()) { document.getElementById('title-warning').textContent = 'You need to fill: Challenge title'; return; }
        if (!fileInput.files[0]) { document.getElementById('title-warning').textContent = 'You need to fill: File to protect'; return; }
    }
    if (currentStep === 1) {
        const mode = document.querySelector('input[name="conditionMode"]:checked').value;
        const warning = document.getElementById('condition-warning');
        if (mode === 'custom' && !conditionInput.value.trim()) { warning.textContent = 'You need to fill: Write a condition'; warning.hidden = false; return; }
        if (['game', '2048'].includes(mode) && !gameHintInput.value.trim()) { warning.textContent = 'You need to fill: Hint for the recipient'; warning.hidden = false; return; }
        if (mode === '2048' && (!gameAttemptsInput.value || Number(gameAttemptsInput.value) < 1)) { warning.textContent = 'You need to fill: 2048 retries'; warning.hidden = false; return; }
        if (mode === 'game') {
            const slots = [...gameCodeFields.querySelectorAll('input')];
            const missing = slots.findIndex((input) => !/^\d$/.test(input.value));
            if (missing >= 0) { warning.textContent = `You need to fill: Secret digit ${missing + 1}`; warning.hidden = false; slots[missing].focus(); return; }
        }
        warning.hidden = true;
    }
    if (currentStep === 2) {
        const warning = document.getElementById('countdown-warning');
        if (getDuration() < 60) { warning.textContent = 'You need to fill: Countdown (at least 1 minute)'; warning.hidden = false; return; }
        warning.hidden = true;
    }
    showStep(currentStep + 1);
}));

document.querySelectorAll('.back').forEach((button) => button.addEventListener('click', () => showStep(currentStep - 1)));

form.addEventListener('submit', (event) => {
    event.preventDefault();
    error.textContent = '';
    const file = fileInput.files[0];
    if (file && file.size > 20 * 1024 * 1024) {
        error.textContent = t('File exceeds the maximum allowed size of 20 MB.');
        return;
    }
    const data = new FormData(form);
    data.set('durationSeconds', getDuration());

    const progressContainer = document.getElementById('upload-progress-container');
    const progressStatus = document.getElementById('upload-progress-status');
    const progressBytes = document.getElementById('upload-progress-bytes');
    const progressBar = document.getElementById('upload-progress-bar');
    const deployBtn = document.getElementById('deploy-btn');

    if (progressContainer) progressContainer.hidden = false;
    if (deployBtn) {
        deployBtn.disabled = true;
        deployBtn.style.opacity = '0.5';
    }

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/host/tasks');

    xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && progressBar) {
            const percent = Math.min(100, Math.round((e.loaded / e.total) * 100));
            const loadedMb = (e.loaded / (1024 * 1024)).toFixed(1);
            const totalMb = (e.total / (1024 * 1024)).toFixed(1);
            progressBar.style.width = `${percent}%`;
            if (progressStatus) progressStatus.textContent = `${t('Uploading:')} ${percent}%`;
            if (progressBytes) progressBytes.textContent = `${loadedMb} / ${totalMb} MB`;
            if (percent === 100 && progressStatus) {
                progressStatus.textContent = t('Uploaded: 100% (Securing file...)');
            }
        }
    };

    xhr.onload = () => {
        if (deployBtn) {
            deployBtn.disabled = false;
            deployBtn.style.opacity = '1';
        }
        let result;
        try { result = JSON.parse(xhr.responseText); } catch { result = {}; }
        if (xhr.status >= 200 && xhr.status < 300) {
            form.hidden = true;
            document.querySelector('.intro').hidden = true;
            deployed.hidden = false;
            renderTask(result);
            setInterval(updateCountdown, 1000);
            pollTimer = setInterval(async () => {
                try {
                    const update = await fetch(`/api/host/tasks/${task.hostToken}`);
                    if (update.ok) {
                        const next = await update.json();
                        renderTask(next);
                        if (next.status !== 'active') clearInterval(pollTimer);
                    } else if (update.status === 404) {
                        clearInterval(pollTimer);
                        document.getElementById('host-status').textContent = t('This task is no longer available.');
                    }
                } catch (pollErr) {
                    // Keep polling through transient network error
                }
            }, 1000);
        } else {
            if (progressContainer) progressContainer.hidden = true;
            error.textContent = result.error || t('Could not deploy the file.');
        }
    };

    xhr.onerror = () => {
        if (deployBtn) {
            deployBtn.disabled = false;
            deployBtn.style.opacity = '1';
        }
        if (progressContainer) progressContainer.hidden = true;
        error.textContent = t('Network error while uploading.');
    };

    xhr.send(data);
});

fetch('/api/profile').then((r) => {
    if (!r.ok) {
        const intro = document.querySelector('.intro');
        if (intro) {
            const warning = document.createElement('div');
            warning.className = 'auth-banner-warning';
            warning.style.cssText = 'background:#2d1b17;border:1px solid #ff6b57;padding:14px;margin-top:16px;border-radius:8px;display:flex;justify-content:space-between;align-items:center;';
            warning.innerHTML = `<span style="color:#ffb0a2;font-size:13px;font-family:'DM Mono',monospace;">${t('You are not connected to an account. Please log in to deploy a file.')}</span><a href="${localizedPath('/auth/')}" class="button" style="padding:8px 14px;font-size:12px;">${t('Log in')}</a>`;
            intro.appendChild(warning);
        }
        document.querySelectorAll('button:not(.back):not([href]), input, textarea').forEach((el) => {
            el.disabled = true;
            el.style.opacity = '0.5';
            el.style.cursor = 'not-allowed';
        });
    }
});
document.getElementById('copy-link').addEventListener('click', async () => {
    await navigator.clipboard.writeText(document.getElementById('user-link').value);
    document.getElementById('copy-link').textContent = t('Link copied');
});
document.getElementById('abort').addEventListener('click', async () => {
    if (!task || !confirm(t('Abort this challenge? The file will be removed and 15 points will be deducted.'))) return;
    const response = await fetch(`/api/host/tasks/${task.hostToken}/abort`, { method: 'POST' });
    const result = await response.json();
    if (response.ok) renderTask(result);
    else alert(result.error || t('The challenge could not be aborted.'));
});
document.getElementById('defuse')?.addEventListener('click', async () => {
    if (!task || task.gameType || task.status !== 'active') return;
    if (!confirm(t('Defuse this text-condition task and unlock the file for the recipient?'))) return;
    const button = document.getElementById('defuse');
    button.disabled = true;
    try {
        const response = await fetch(`/api/host/tasks/${encodeURIComponent(task.hostToken)}/defuse`, { method: 'POST' });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'The file could not be defused.');
        renderTask(result);
    } catch (requestError) {
        alert(requestError.message);
        button.disabled = false;
    }
});
let gameSlotCount = 3;
const gameCodeSettings = document.getElementById('game-code-settings');
const gameCodeFields = document.getElementById('game-code-fields');
const gameSlotCountLabel = document.getElementById('game-slot-count');
const gameDigitCountInput = document.getElementById('game-digit-count');
const gameCluePreview = document.getElementById('game-clue-preview');
function clueCountForSlots(count) { return count >= 7 ? 7 : count >= 5 ? 6 : 5; }
function renderGameCodeSlots() {
    const existing = [...gameCodeFields.querySelectorAll('input')].map((input) => input.value);
    gameCodeFields.replaceChildren();
    for (let index = 0; index < gameSlotCount; index += 1) {
        const label = document.createElement('label');
        label.textContent = `Secret digit ${index + 1}`;
        const input = document.createElement('input');
        input.name = `gameDigit${index + 1}`; input.type = 'text'; input.inputMode = 'numeric'; input.maxLength = 1; input.pattern = '[0-9]'; input.required = true;
        input.value = existing[index] || ''; input.className = 'game-digit-slot slot-entering';
        input.addEventListener('input', () => { input.value = input.value.replace(/\D/g, '').slice(0, 1); const inputs = [...gameCodeFields.querySelectorAll('input')]; const position = inputs.indexOf(input); if (input.value && inputs[position + 1]) inputs[position + 1].focus(); });
        input.addEventListener('keydown', (event) => { if (event.key === 'Backspace' && !input.value) { const inputs = [...gameCodeFields.querySelectorAll('input')]; const position = inputs.indexOf(input); if (inputs[position - 1]) inputs[position - 1].focus(); } });
        label.appendChild(input); gameCodeFields.appendChild(label);
    }
    gameSlotCountLabel.textContent = String(gameSlotCount); gameDigitCountInput.value = String(gameSlotCount); gameCluePreview.textContent = `${clueCountForSlots(gameSlotCount)} clues`;
}
renderGameCodeSlots();
document.querySelector('input[name="conditionMode"]:checked')?.dispatchEvent(new Event('change', { bubbles: true }));
document.getElementById('add-game-slot').addEventListener('click', () => { if (gameSlotCount < 8) { gameSlotCount += 1; renderGameCodeSlots(); } });
document.getElementById('remove-game-slot').addEventListener('click', () => { if (gameSlotCount <= 3) return; const slots = [...gameCodeFields.querySelectorAll('.game-digit-slot')]; if (slots.length) slots[slots.length - 1].classList.add('slot-removing'); setTimeout(() => { gameSlotCount -= 1; renderGameCodeSlots(); }, 180); });
