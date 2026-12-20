const dashboard = document.getElementById('dashboard');
const authWall = document.getElementById('auth-wall');
const taskList = document.getElementById('task-list');
const emptyState = document.getElementById('empty-state');
const dashboardError = document.getElementById('dashboard-error');
let dashboardData;
let currentView = 'awaiting';
function formatTime(milliseconds) { const total = Math.max(0, Math.floor(milliseconds / 1000)); return `${String(Math.floor(total / 3600)).padStart(2, '0')}:${String(Math.floor((total % 3600) / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`; }
function currentTasks() { return dashboardData?.[currentView] || []; }
function updateCounts() { document.getElementById('awaiting-count').textContent = dashboardData.awaiting.length; document.getElementById('hosted-count').textContent = dashboardData.hosted.length; }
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
function taskSignature(tasks) { return tasks.map((task) => `${task.id}:${task.status}:${task.title}:${task.filename}:${task.hostUsername || ''}:${task.gameAttemptsRemaining ?? ''}`).join('|'); }
function createTaskCard(task) {
    const article = document.createElement('article');
    article.className = 'task-card';
    article.dataset.taskId = String(task.id);
    const icon = document.createElement('div');
    icon.className = 'task-icon';
    icon.textContent = currentView === 'awaiting' ? '↓' : '↑';
    article.appendChild(icon);
    const copy = document.createElement('div');
    copy.className = 'task-copy';
    const p = document.createElement('p');
    p.textContent = task.title;
    const senderName = task.hostUsername || (currentView === 'hosted' ? t('You') : null);
    if (senderName) {
        const senderSpan = document.createElement('span');
        senderSpan.className = 'task-sender';
        senderSpan.style.cssText = 'color:var(--acid);font-size:11px;margin-left:8px;font-family:"DM Mono",monospace;text-transform:none;font-weight:600;letter-spacing:normal;';
        senderSpan.textContent = currentView === 'hosted' ? `• ${t('Sent by you')}` : `• ${t('Sent by')} ${senderName}`;
        p.appendChild(senderSpan);
    }
    copy.appendChild(p);
    const strong = document.createElement('strong');
    strong.textContent = task.filename;
    copy.appendChild(strong);
    const small = document.createElement('small');
    small.textContent = task.condition || t('Condition hidden');
    copy.appendChild(small);
    if (task.gameType === '2048') {
        const retries = document.createElement('small');
        retries.className = 'task-retries';
        retries.textContent = `${t('Retries remaining')}: ${task.gameAttemptsRemaining}`;
        copy.appendChild(retries);
    }
    article.appendChild(copy);
    const time = document.createElement('div');
    time.className = 'task-time';
    const statusSpan = document.createElement('span');
    statusSpan.textContent = task.status;
    time.appendChild(statusSpan);
    const clockB = document.createElement('b');
    if (task.status === 'active') {
        clockB.dataset.expiresAt = String(task.expiresAt);
        clockB.textContent = formatTime(task.remainingMs);
    } else if (task.status === 'defused') {
        clockB.textContent = formatTime(task.resolvedRemainingMs ?? task.remainingMs ?? 0);
    } else {
        clockB.textContent = '00:00:00';
    }
    time.appendChild(clockB);
    article.appendChild(time);
    if (currentView === 'hosted' && task.status === 'active') {
        const abortBtn = document.createElement('button');
        abortBtn.className = 'abort-task';
        abortBtn.dataset.token = task.hostToken;
        abortBtn.textContent = t('Abort');
        article.appendChild(abortBtn);
    }
    if (['expired', 'defused', 'aborted'].includes(task.status)) {
        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'delete-task';
        deleteBtn.dataset.taskId = String(task.id);
        deleteBtn.textContent = t('Delete');
        article.appendChild(deleteBtn);
    }
    return article;
}
function render() { const tasks = currentTasks(); updateCounts(); document.getElementById('view-label').textContent = t(currentView === 'awaiting' ? 'awaiting files' : 'deployed files'); document.getElementById('page-title').textContent = t(currentView === 'awaiting' ? 'Keep an eye on the clock.' : 'Everything you set in motion.'); taskList.replaceChildren(...tasks.map(createTaskCard)); emptyState.hidden = tasks.length > 0; taskList.hidden = tasks.length === 0; }
function tickClocks() { taskList.querySelectorAll('[data-expires-at]').forEach((clock) => { clock.textContent = formatTime(Number(clock.dataset.expiresAt) - Date.now()); }); }
function openTaskDetails(task) {
    document.getElementById('task-modal').dataset.taskId = String(task.id);
    document.getElementById('modal-title').textContent = task.title;
    document.getElementById('modal-file').textContent = task.filename;
    document.getElementById('modal-status').textContent = task.status;
    const modalHost = document.getElementById('modal-host');
    if (modalHost) modalHost.textContent = task.hostUsername || (currentView === 'hosted' ? t('You') : t('Unknown'));
    document.getElementById('modal-condition').textContent = task.condition;
    document.getElementById('modal-solution-row').hidden = !task.gameSolution;
    document.getElementById('modal-solution').textContent = task.gameSolution ? task.gameSolution.split('').join(' ') : '';

    let retryRow = document.getElementById('modal-retries-row');
    if (!retryRow) {
        const modalDetails = document.querySelector('.modal-details');
        retryRow = document.createElement('span');
        retryRow.id = 'modal-retries-row';
        retryRow.hidden = true;
        const label = document.createTextNode('Retries remaining ');
        const value = document.createElement('b');
        value.id = 'modal-retries';
        retryRow.appendChild(label);
        retryRow.appendChild(value);
        modalDetails?.appendChild(retryRow);
    }
    retryRow.hidden = task.gameType !== '2048';
    if (task.gameType === '2048') {
        document.getElementById('modal-retries').textContent = String(task.gameAttemptsRemaining);
    }

    let seenRow = document.getElementById('modal-seen-row');
    if (!seenRow) {
        seenRow = document.createElement('span');
        seenRow.id = 'modal-seen-row';
        seenRow.setAttribute('role', 'status');
        document.querySelector('.modal-details')?.appendChild(seenRow);
    }
    seenRow.hidden = currentView !== 'hosted' || !task.hostToken;
    seenRow.className = task.hasBeenSeen ? 'seen-status seen' : 'seen-status';
    seenRow.textContent = task.hasBeenSeen
        ? `✅ Seen by: ${task.seenByUsername || 'User'}`
        : task.gameType
            ? '⚠ Warning: Your file has not been seen yet. Ensure your task is seen at least once or you will lose 5 points.'
            : '⚠ Warning: Your file has not been seen yet.';

    // Complete absolute HTTPS share URL
    const fullShareUrl = toAbsoluteShareUrl(task.userUrl);
    document.getElementById('modal-link').value = fullShareUrl;
    document.getElementById('open-task-link').href = fullShareUrl;

    const removeFileBtn = document.getElementById('modal-remove-file-btn');
    const abortBtn = document.getElementById('modal-abort-btn');
    const defuseTextBtn = document.getElementById('modal-defuse-text-btn');

    if (defuseTextBtn) {
        defuseTextBtn.hidden = !(currentView === 'hosted' && task.status === 'active' && !task.gameType && task.hostToken);
        defuseTextBtn.onclick = async () => {
            if (!confirm('Defuse this text condition and unlock the file for the recipient?')) return;
            defuseTextBtn.disabled = true;
            const response = await fetch(`/api/host/tasks/${encodeURIComponent(task.hostToken)}/defuse`, { method: 'POST' });
            const result = await response.json().catch(() => ({}));
            if (!response.ok) {
                defuseTextBtn.disabled = false;
                alert(result.error || 'The file could not be defused.');
                return;
            }
            closeTaskDetails();
            await loadDashboard();
        };
    }

    if (removeFileBtn) {
        const isHostedDefused = currentView === 'hosted' && task.status === 'defused' && task.hostToken;
        removeFileBtn.hidden = !isHostedDefused;
        removeFileBtn.onclick = async () => {
            if (!confirm('Warning: this permanently removes the defused file from the server and sets its availability timer to 00:00:00. Continue?')) return;
            removeFileBtn.disabled = true;
            const response = await fetch(`/api/tasks/${task.id}/remove-file`, { method: 'POST' });
            if (!response.ok) {
                removeFileBtn.disabled = false;
                const result = await response.json().catch(() => ({}));
                alert(result.error || 'The file could not be removed from the server.');
                return;
            }
            closeTaskDetails();
            await loadDashboard();
        };
    }
    if (abortBtn) {
        abortBtn.hidden = !(currentView === 'hosted' && task.status === 'active');
        abortBtn.onclick = async () => {
            if (!confirm('Abort this challenge? The file will be removed and you will lose 15 points.')) return;
            abortBtn.disabled = true;
            const res = await fetch(`/api/host/tasks/${task.hostToken}/abort`, { method: 'POST' });
            if (!res.ok) {
                abortBtn.disabled = false;
                const errData = await res.json().catch(() => ({}));
                alert(errData.error || 'The challenge could not be aborted.');
                return;
            }
            closeTaskDetails();
            await loadDashboard();
        };
    }
    document.getElementById('task-modal').hidden = false;
}
function closeTaskDetails() { document.getElementById('task-modal').hidden = true; }
async function loadDashboard() {
    let response;
    try {
        response = await fetch('/api/dashboard', { cache: 'no-store' });
    } catch {
        dashboardError.hidden = false;
        dashboardError.textContent = t('Your account could not be reached. Please try again shortly.');
        return;
    }
    if (!response.ok) {
        if (response.status !== 401) {
            dashboardError.hidden = false;
            dashboardError.textContent = t('Your account could not be loaded. Please try again shortly.');
            return;
        }
        dashboardError.hidden = true;
        authWall.hidden = false;
        const launchBtn = document.querySelector('.top-actions .button.launch');
        if (launchBtn) {
            launchBtn.style.opacity = '0.35';
            launchBtn.style.pointerEvents = 'none';
            launchBtn.style.cursor = 'not-allowed';
            launchBtn.setAttribute('title', 'Log in to deploy a file');
        }
        document.querySelectorAll('.rail .nav-item:not(.tool-link)').forEach((btn) => {
            btn.style.opacity = '0.45';
            btn.style.cursor = 'not-allowed';
        });
        const profileBtn = document.getElementById('profile');
        if (profileBtn) {
            document.getElementById('username').textContent = t('Not logged in');
            profileBtn.onclick = (e) => {
                e.stopPropagation();
                location.href = localizedPath('/auth/');
            };
        }
        return;
    }
    dashboardError.hidden = true;
    authWall.hidden = true;
    const launchBtn = document.querySelector('.top-actions .button.launch');
    if (launchBtn) {
        launchBtn.style.opacity = '1';
        launchBtn.style.pointerEvents = 'auto';
        launchBtn.style.cursor = 'pointer';
        launchBtn.removeAttribute('title');
    }
    document.querySelectorAll('.rail .nav-item:not(.tool-link)').forEach((btn) => {
        btn.style.opacity = '1';
        btn.style.cursor = 'pointer';
    });
    const nextData = await response.json();
    const shouldRender = !dashboardData || taskSignature(dashboardData[currentView] || []) !== taskSignature(nextData[currentView] || []);
    dashboardData = nextData;
    const taskModal = document.getElementById('task-modal');
    if (!taskModal.hidden && taskModal.dataset.taskId) {
        const modalTask = [...nextData.hosted, ...nextData.awaiting].find((item) => String(item.id) === taskModal.dataset.taskId);
        if (modalTask) {
            const seenRow = document.getElementById('modal-seen-row');
            if (seenRow) {
                seenRow.className = modalTask.hasBeenSeen ? 'seen-status seen' : 'seen-status';
                seenRow.textContent = modalTask.hasBeenSeen
                    ? `✅ Seen by: ${modalTask.seenByUsername || 'User'}`
                    : modalTask.gameType
                        ? '⚠ Warning: Your file has not been seen yet. Ensure your task is seen at least once or you will lose 5 points.'
                        : '⚠ Warning: Your file has not been seen yet.';
            }
        }
    }
    dashboard.hidden = false;
    document.getElementById('username').textContent = dashboardData.user.username;
    document.getElementById('score').textContent = dashboardData.stats.score;
    document.getElementById('dst-count').textContent = dashboardData.stats.dstRemaining;
    document.getElementById('deploy-count').textContent = dashboardData.stats.deployRemaining;
    updateDeployStatus();
    document.getElementById('defusal-count').textContent = dashboardData.stats.defusalCleared;
    document.getElementById('failed-count').textContent = dashboardData.stats.defusalFailed;
    if (dashboardData.user.pfpData) document.getElementById('avatar').style.backgroundImage = `url(${dashboardData.user.pfpData})`;
    if (shouldRender) render();
    else {
        updateCounts();
        currentTasks().forEach((task) => {
            const card = taskList.querySelector(`[data-task-id="${task.id}"]`);
            if (card) {
                const clock = card.querySelector('.task-time b');
                const statusSpan = card.querySelector('.task-time span');
                if (statusSpan) statusSpan.textContent = task.status;
                if (clock) {
                    if (task.status === 'active') {
                        clock.dataset.expiresAt = task.expiresAt;
                    } else {
                        delete clock.dataset.expiresAt;
                        clock.textContent = task.status === 'defused' ? formatTime(task.resolvedRemainingMs ?? task.remainingMs ?? 0) : '00:00:00';
                    }
                }
            }
        });
    }
}
function updateDeployStatus() {
    if (!dashboardData) return;
    const status = document.getElementById('deploy-status');
    if (!status || status.hidden) return;
    const remaining = Number(dashboardData.stats.deployRemaining);
    const statusTitle = document.getElementById('deploy-status-title');
    const countdown = document.getElementById('deploy-countdown');
    const statusCopy = document.getElementById('deploy-status-copy');
    if (remaining >= 10) {
        statusTitle.textContent = t('Completely full');
        countdown.textContent = '10 / 10';
        statusCopy.textContent = t('Try setting a task. Your allowance is full.');
    } else {
        statusTitle.textContent = t('Next free deploy in');
        countdown.textContent = formatTime(Number(dashboardData.stats.deployCooldownUntil) - Date.now());
        statusCopy.textContent = `${remaining} / 10 ${t('deploys available. One slot refills every 48 hours.')}`;
    }
}
document.querySelectorAll('.nav-item').forEach((item) => item.addEventListener('click', () => { currentView = item.dataset.view; document.querySelectorAll('.nav-item').forEach((nav) => nav.classList.toggle('active', nav === item)); render(); }));
document.getElementById('deploy-toggle').addEventListener('click', (event) => {
    const status = document.getElementById('deploy-status');
    status.hidden = !status.hidden;
    event.currentTarget.setAttribute('aria-expanded', String(!status.hidden));
    updateDeployStatus();
});
document.addEventListener('click', (event) => {
    const wrapper = document.querySelector('.deploy-stat-wrap');
    const status = document.getElementById('deploy-status');
    const toggle = document.getElementById('deploy-toggle');
    if (!status.hidden && !wrapper.contains(event.target)) {
        status.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
    }
});
document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const status = document.getElementById('deploy-status');
    if (!status.hidden) {
        status.hidden = true;
        document.getElementById('deploy-toggle').setAttribute('aria-expanded', 'false');
    }
});
document.getElementById('profile').addEventListener('click', () => { document.getElementById('profile-menu').hidden = !document.getElementById('profile-menu').hidden; });
document.getElementById('logout').addEventListener('click', async () => { if (confirm(t('Log out of Save The File?'))) { await fetch('/api/auth/logout', { method: 'POST' }); location.href = localizedPath('/auth/'); } });
taskList.addEventListener('click', async (event) => { const deleteButton = event.target.closest('.delete-task'); if (deleteButton) { if (!confirm('Delete this resolved task from your list?')) return; const response = await fetch(`/api/tasks/${deleteButton.dataset.taskId}`, { method: 'DELETE' }); if (!response.ok) { alert((await response.json()).error || 'The task could not be deleted.'); return; } await loadDashboard(); return; } const abortButton = event.target.closest('.abort-task'); if (abortButton) { if (!confirm('Abort this challenge? The file will be removed and you will lose 15 points.')) return; abortButton.disabled = true; const response = await fetch(`/api/host/tasks/${abortButton.dataset.token}/abort`, { method: 'POST' }); if (!response.ok) { abortButton.disabled = false; alert((await response.json()).error || 'The challenge could not be aborted.'); return; } await loadDashboard(); return; } const card = event.target.closest('.task-card'); if (card) { const task = currentTasks().find((item) => String(item.id) === card.dataset.taskId); if (task) openTaskDetails(task); } });
document.getElementById('close-task-modal').addEventListener('click', closeTaskDetails);
document.getElementById('task-modal').addEventListener('click', (event) => { if (event.target.id === 'task-modal') closeTaskDetails(); });
document.getElementById('copy-task-link').addEventListener('click', async () => { await navigator.clipboard.writeText(document.getElementById('modal-link').value); document.getElementById('copy-task-link').textContent = t('Copied'); });

function createSettings() {
    const profileMenu = document.getElementById('profile-menu');
    const settingsButton = document.createElement('button');
    settingsButton.id = 'open-settings';
    settingsButton.type = 'button';
    settingsButton.textContent = t('Settings');
    profileMenu.insertBefore(settingsButton, document.getElementById('logout'));
    const modal = document.createElement('div');
    modal.id = 'settings-modal';
    modal.className = 'task-modal';
    modal.hidden = true;
    modal.innerHTML = `<div class="task-modal-card settings-card" role="dialog" aria-modal="true"><button id="close-settings" class="modal-close" type="button" aria-label="Close">×</button><p class="eyebrow">${t('Settings')}</p><h2>${t('Feedback')}</h2><section class="feedback-section"><p class="settings-label">${t('Send feedback')}</p><form id="feedback-form"><label>${t('Name')}<input id="feedback-name" maxlength="120" required></label><label>${t('Email')}<input id="feedback-email" type="email" readonly></label><label>${t('Your feedback')}<textarea id="feedback-text" maxlength="5000" required></textarea></label><button class="button" type="submit">${t('Save feedback')}</button><p id="feedback-status" class="hint" role="status"></p></form></section></div>`;
    document.body.appendChild(modal);
    const close = () => { modal.hidden = true; };
    settingsButton.addEventListener('click', () => {
        document.getElementById('profile-menu').hidden = true;
        modal.hidden = false;
        document.getElementById('feedback-name').value = dashboardData?.user?.username || '';
        document.getElementById('feedback-email').value = dashboardData?.user?.email || '';
    });
    document.getElementById('close-settings').addEventListener('click', close);
    modal.addEventListener('click', (event) => { if (event.target === modal) close(); });
    document.getElementById('feedback-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        const status = document.getElementById('feedback-status');
        const response = await fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: document.getElementById('feedback-name').value, feedback: document.getElementById('feedback-text').value }) });
        status.textContent = response.ok ? t('Thanks for your feedback we will consider it !') : ((await response.json().catch(() => ({}))).error || t('Feedback could not be saved'));
        if (response.ok) document.getElementById('feedback-text').value = '';
    });
}
createSettings();

// Guest Onboarding Showcase Carousel Controller
let currentSlideIndex = 0;
const slides = document.querySelectorAll('.carousel-slide');
const dots = document.querySelectorAll('.carousel-dots .dot');
const prevBtn = document.getElementById('carousel-prev');
const nextBtn = document.getElementById('carousel-next');

function showSlide(index) {
    if (!slides.length) return;
    currentSlideIndex = (index + slides.length) % slides.length;
    slides.forEach((slide, idx) => {
        slide.classList.toggle('active', idx === currentSlideIndex);
    });
    dots.forEach((dot, idx) => {
        dot.classList.toggle('active', idx === currentSlideIndex);
    });
}

if (prevBtn && nextBtn) {
    prevBtn.addEventListener('click', () => showSlide(currentSlideIndex - 1));
    nextBtn.addEventListener('click', () => showSlide(currentSlideIndex + 1));
    dots.forEach((dot) => {
        dot.addEventListener('click', () => {
            const idx = Number(dot.dataset.index);
            if (!isNaN(idx)) showSlide(idx);
        });
    });

    // Keyboard arrow keys navigation
    window.addEventListener('keydown', (e) => {
        if (!authWall.hidden) {
            if (e.key === 'ArrowLeft') showSlide(currentSlideIndex - 1);
            if (e.key === 'ArrowRight') showSlide(currentSlideIndex + 1);
        }
    });

    // Mobile touch swipe
    let touchStartX = 0;
    const track = document.getElementById('carousel-track');
    if (track) {
        track.addEventListener('touchstart', (e) => {
            touchStartX = e.changedTouches[0].screenX;
        }, { passive: true });
        track.addEventListener('touchend', (e) => {
            const touchEndX = e.changedTouches[0].screenX;
            if (touchStartX - touchEndX > 45) showSlide(currentSlideIndex + 1);
            if (touchEndX - touchStartX > 45) showSlide(currentSlideIndex - 1);
        }, { passive: true });
    }
}

// Start Trial Protocol Action
const startTrialBtn = document.getElementById('start-trial-btn');
if (startTrialBtn) {
    startTrialBtn.addEventListener('click', async () => {
        startTrialBtn.disabled = true;
        startTrialBtn.textContent = t('Initiating protocol...');
        try {
            const res = await fetch('/api/trial/start', { method: 'POST' });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || t('Could not start trial.'));
            location.replace(`/trial/?token=${encodeURIComponent(data.token)}`);
        } catch (err) {
            alert(err.message || t('Trial protocol unavailable. Please try again.'));
            startTrialBtn.disabled = false;
            startTrialBtn.textContent = t('Take the Trial Challenge ⚡');
        }
    });
}

loadDashboard(); setInterval(tickClocks, 250); setInterval(updateDeployStatus, 1000); setInterval(loadDashboard, 5000);
