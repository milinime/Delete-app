const token = new URLSearchParams(location.search).get('task');
const digitGroup = document.getElementById('digit-group');
let fields = [];
let digitCount = 3;
const form = document.getElementById('guess-form');
const submit = document.getElementById('submit');
const state = document.getElementById('state');
const hint = document.getElementById('hint');
const message = document.getElementById('message');
const clues = document.getElementById('clues');
const attemptsBlock = document.getElementById('attempts-block');
const attempts = document.getElementById('attempts');

function setMessage(text, kind = '') { message.textContent = text; message.className = `message ${kind}`; }
function addRow(container, code, exact, misplaced, isAttempt = false) {
    const row = document.createElement('div'); row.className = 'row'; if (isAttempt) row.dataset.attempt = code;
    const codeElement = document.createElement('span'); codeElement.className = 'code'; codeElement.textContent = code.split('').join(' ');
    const result = document.createElement('span'); result.className = 'result'; result.textContent = `${exact} ${t('exact')} / ${misplaced} ${t('misplaced')}`;
    row.append(codeElement, result); container.appendChild(row);
}
function setFieldValue(index) { fields[index].value = fields[index].value.replace(/\D/g, '').slice(0, 1); if (fields[index].value && fields[index + 1]) fields[index + 1].focus(); }
function renderDigitFields(count) {
    digitCount = count; digitGroup.replaceChildren(); fields = [];
    for (let index = 0; index < count; index += 1) {
        const field = document.createElement('input'); field.id = `digit-${index + 1}`; field.className = 'digit'; field.type = 'text'; field.inputMode = 'numeric'; field.maxLength = 1; field.pattern = '[0-9]'; field.autocomplete = 'off'; field.setAttribute('aria-label', `${t('Digit')} ${index + 1}`);
        field.addEventListener('input', () => setFieldValue(index));
        field.addEventListener('keydown', (event) => { if (event.key === 'Backspace' && !field.value && fields[index - 1]) fields[index - 1].focus(); });
        digitGroup.appendChild(field); fields.push(field);
    }
}

async function loadGame() {
    if (!token) throw new Error(t('This game link is missing its task token.'));
    const response = await fetch(`/api/user/tasks/${encodeURIComponent(token)}/game/config`, { credentials: 'same-origin', cache: 'no-store' });
    const data = await response.json(); if (!response.ok) throw new Error(data.error || t('This game is unavailable.'));
    hint.textContent = data.hint ? `${t('Host hint:')} "${data.hint}"` : t('The host left no hint.');
    renderDigitFields(Number(data.digitCount) || 3);
    document.getElementById('challenge-title').textContent = `${digitCount} ${t('digits. One way through.')}`;
    message.textContent = `${t('Enter')} ${digitCount} ${t('digits to submit an attempt.')}`;
    data.clues.forEach((clue) => addRow(clues, clue.guess, clue.exact, clue.misplaced)); state.textContent = t('Ready');
}

form.addEventListener('submit', async (event) => {
    event.preventDefault(); const guess = fields.map((field) => field.value).join('');
    if (!new RegExp(`^\\d{${digitCount}}$`).test(guess) || submit.disabled) { setMessage(`${t('Enter one digit in each of the')} ${digitCount} ${t('fields.')}`, 'error'); return; }
    submit.disabled = true; setMessage(t('Checking with the server...'));
    try {
        const response = await fetch(`/api/user/tasks/${encodeURIComponent(token)}/game/guess`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ guess }) });
        const data = await response.json(); if (!response.ok) throw new Error(data.error || t('The guess could not be checked.'));
        attemptsBlock.hidden = false; addRow(attempts, guess, data.exact || 0, data.misplaced || 0, true); fields.forEach((field) => { field.value = ''; });
        if (data.won) { state.textContent = t('Complete'); state.classList.add('complete'); setMessage(t('Congratulations, task accomplished.'), 'success'); fields.forEach((field) => { field.disabled = true; }); window.parent.postMessage({ type: 'game-won', task: data.task }, window.location.origin); }
        else { setMessage(`${data.exact || 0} ${t('exact and')} ${data.misplaced || 0} ${t('misplaced.')}`); submit.disabled = false; fields[0].focus(); }
    } catch (error) { setMessage(error.message, 'error'); submit.disabled = false; }
});
loadGame().catch((error) => { state.textContent = t('Unavailable'); setMessage(error.message, 'error'); submit.disabled = true; });
