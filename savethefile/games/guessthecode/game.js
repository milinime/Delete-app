const taskToken = new URLSearchParams(location.search).get('task');
const inputs = [...document.querySelectorAll('.digit')];
const form = document.getElementById('guess-form');
const submitButton = document.getElementById('submit-guess');
const feedback = document.getElementById('feedback');
const status = document.getElementById('game-status');
const clues = document.getElementById('clues');
const attempts = document.getElementById('attempts');

function showFeedback(message, kind = '') {
    feedback.textContent = message;
    feedback.className = `feedback ${kind}`;
}

function addRow(container, code, exact, misplaced, className) {
    const row = document.createElement('div');
    row.className = className;
    const codeText = document.createElement('span');
    codeText.className = 'code';
    codeText.textContent = code.split('').join(' ');
    const counts = document.createElement('span');
    counts.className = 'counts';
    counts.textContent = `${exact} exact / ${misplaced} misplaced`;
    row.append(codeText, counts);
    container.appendChild(row);
}

function focusNext(index) {
    inputs[index].value = inputs[index].value.replace(/\D/g, '').slice(0, 1);
    if (inputs[index].value && inputs[index + 1]) inputs[index + 1].focus();
}

inputs.forEach((input, index) => {
    input.addEventListener('input', () => focusNext(index));
    input.addEventListener('keydown', (event) => {
        if (event.key === 'Backspace' && !input.value && inputs[index - 1]) inputs[index - 1].focus();
    });
});

async function loadConfig() {
    if (!taskToken) {
        showFeedback('This game link is missing its task token.', 'error');
        submitButton.disabled = true;
        return;
    }
    try {
        const response = await fetch(`/api/user/tasks/${encodeURIComponent(taskToken)}/game/config`, { credentials: 'same-origin', cache: 'no-store' });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'The game is unavailable.');
        document.getElementById('game-hint').textContent = data.hint ? `Host hint: "${data.hint}"` : 'The host left no hint.';
        data.clues.forEach((clue) => addRow(clues, clue.guess, clue.exact, clue.misplaced, 'clue'));
    } catch (error) {
        showFeedback(error.message, 'error');
        submitButton.disabled = true;
    }
}

form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const guess = inputs.map((input) => input.value).join('');
    if (!/^\d{3}$/.test(guess) || submitButton.disabled) return;
    submitButton.disabled = true;
    showFeedback('Checking with the server...');
    try {
        const response = await fetch(`/api/user/tasks/${encodeURIComponent(taskToken)}/game/guess`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ guess }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'The guess could not be checked.');
        addRow(attempts, guess, data.exact || 0, data.misplaced || 0, 'attempt');
        inputs.forEach((input) => { input.value = ''; });
        inputs[0].focus();
        if (data.won) {
            status.textContent = 'Complete';
            status.classList.add('success');
            showFeedback('Congratulations, task accomplished.', 'success');
            inputs.forEach((input) => { input.disabled = true; });
            submitButton.disabled = true;
            window.parent.postMessage({ type: 'game-won', task: data.task }, window.location.origin);
        } else {
            showFeedback(`${data.exact || 0} exact and ${data.misplaced || 0} misplaced.`);
            submitButton.disabled = false;
        }
    } catch (error) {
        showFeedback(error.message, 'error');
        submitButton.disabled = false;
    }
});

loadConfig();
