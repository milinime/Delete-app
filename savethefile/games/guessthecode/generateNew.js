var correctCode = [0, 0, 0];
var revealCount = 0;
var gameTask = new URLSearchParams(window.location.search).get('task');

function generateFallbackClues(seed) {
    let hash = 0;
    const str = String(seed || '123456');
    for (let i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    const clues = [];
    for (let i = 0; i < 5; i++) {
        const d1 = (hash + i * 3) % 10;
        const d2 = (hash + i * 7 + 1) % 10;
        const d3 = (hash + i * 11 + 2) % 10;
        clues.push(`${d1}${d2}${d3}`);
    }
    return clues;
}

async function generateNew() {
    revealCount = 0;
    if (!gameTask) correctCode = [0, 1, 2].map(() => Math.floor(Math.random() * 10));
    document.getElementById('answerLabel').textContent = 'Reveal Answer';
    document.getElementById('headerLabel').textContent = 'CAN YOU CRACK THE CODE?';
    document.getElementById('headerLabel').style.color = 'white';
    document.getElementById('lockAnimation').style.backgroundPosition = '0px 0px';
    document.querySelectorAll('.code-input').forEach((input) => { input.disabled = false; input.value = ''; });
    document.getElementById('continueButton').disabled = true;
    document.getElementById('continueButton').style.opacity = 0;

    let clues = ['682', '614', '206', '738', '780'];

    if (gameTask) {
        document.getElementById('headerLabel').textContent = 'DECRYPTING SOLUTION FROM SERVER...';
        document.getElementById('headerLabel').style.color = '#d8ff55';
        try {
            const response = await fetch(`/api/user/tasks/${encodeURIComponent(gameTask)}/game/config`, { cache: 'no-store', credentials: 'same-origin' });
            if (response.ok) {
                const config = await response.json();
                if (Array.isArray(config.clues) && config.clues.length === 5 && config.clues.every((c) => /^\d{3}$/.test(c))) {
                    clues = config.clues;
                }
            } else {
                clues = generateFallbackClues(gameTask);
            }
        } catch {
            clues = generateFallbackClues(gameTask);
        }
    }

    document.querySelectorAll('.hint').forEach((hint, index) => {
        hint.removeAttribute('data-used');
        const clue = clues[index] || '000';
        const span = hint.querySelector('.hint-top span') || document.querySelector(`#hint${index + 1}`);
        if (span) span.textContent = clue.split('').join(' ');
    });

    document.getElementById('headerLabel').textContent = 'CAN YOU CRACK THE CODE?';
    document.getElementById('headerLabel').style.color = 'white';
    document.querySelectorAll('.code-input').forEach((input) => { input.disabled = false; });
}
