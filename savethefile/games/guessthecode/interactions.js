let submitting = false;

async function onCodeInput() {
    const inputs = [...document.querySelectorAll('.code-input')];
    inputs.forEach((input) => { input.value = input.value.slice(-1); });
    const guess = inputs.map((input) => input.value).join('');
    if (guess.length !== 3 || submitting) return;
    submitting = true;
    try {
        if (!gameTask) {
            const won = guess === correctCode.join('');
            showGuessResult({ won, exact: won ? 3 : 0, misplaced: 0 });
        } else {
            const response = await fetch(`/api/user/tasks/${encodeURIComponent(gameTask)}/game/guess`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ guess }) });
            const body = await response.text();
            let data;
            try { data = JSON.parse(body); } catch { data = {}; }
            if (!response.ok) { document.getElementById('headerLabel').textContent = data.error || 'The code could not be checked'; submitting = false; return; }
            if (typeof data.won !== 'boolean') throw new Error('The game returned an invalid result.');
            showGuessResult(data);
        }
    } catch {
        document.getElementById('headerLabel').textContent = 'The code could not be checked';
    } finally {
        submitting = false;
    }
}

function showGuessResult(result) {
    const inputs = [...document.querySelectorAll('.code-input')];
    const hintValues = inputs.map((input) => input.value || '0').join(' ');
    const hintRow = document.getElementById(`hint${Math.min(document.querySelectorAll('.hint[data-used]').length + 1, 5)}`);
    if (hintRow) {
        hintRow.querySelector('.hint-top span').textContent = hintValues;
        hintRow.dataset.used = 'true';
    }
    if (result.won) {
        document.getElementById('headerLabel').textContent = 'CONGRATULATIONS TASK ACCOMPLISHED';
        document.querySelectorAll('.code-input').forEach((input) => { input.disabled = true; });
        setTimeout(() => window.parent.postMessage({ type: 'game-won', task: result.task }, window.location.origin), 1500);
        return;
    }
    document.getElementById('headerLabel').textContent = `${result.exact || 0} CORRECT / ${result.misplaced || 0} MISPLACED`;
}

function revealAnswer() {
    revealCount += 1;
    const label = document.getElementById('answerLabel');
    if (revealCount >= 3) {
        label.textContent = "Seems that you don't understand you have to solve it";
        return;
    }
    label.textContent = `Random number: ${Math.floor(Math.random() * 10)}`;
}

function showLicense() {
    const license = document.getElementById('license');
    license.hidden = !license.hidden;
}

fetch('LICENSE').then((response) => response.text()).then((text) => { document.getElementById('license').textContent = text; });
