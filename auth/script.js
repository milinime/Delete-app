const tabs = [...document.querySelectorAll('.tab')];
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const message = document.getElementById('auth-message');
const registerSteps = [...document.querySelectorAll('.form-step')];
let email = '';
let code = '';

function showMessage(text, isError = true) { message.textContent = text; message.classList.toggle('error', isError); }
function showRegisterStep(number) { registerSteps.forEach((step) => step.classList.toggle('active', step.dataset.registerStep === String(number))); }
async function send(endpoint, body) {
    const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    return result;
}

tabs.forEach((tab) => tab.addEventListener('click', () => {
    tabs.forEach((item) => item.classList.toggle('active', item === tab));
    loginForm.hidden = tab.dataset.view !== 'login';
    registerForm.hidden = tab.dataset.view !== 'register';
    showMessage('', false);
}));
document.getElementById('send-code').addEventListener('click', async () => {
    email = document.getElementById('email').value.trim();
    try { const result = await send('/api/auth/request-code', { email }); showMessage(result.verificationCode ? `Development code: ${result.verificationCode}` : 'Code sent. Enter the code from your email.', false); showRegisterStep(2); } catch (error) { showMessage(error.message); }
});
document.getElementById('verify-code').addEventListener('click', async () => {
    code = document.getElementById('code').value.trim();
    try { await send('/api/auth/verify-code', { email, code }); showMessage('Email verified. Finish your identity.', false); showRegisterStep(3); } catch (error) { showMessage(error.message); }
});
loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    try { await send('/api/auth/login', Object.fromEntries(new FormData(loginForm))); location.href = localizedPath('/'); } catch (error) { showMessage(error.message); }
});
registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const file = document.getElementById('pfp').files[0];
    let pfpData = null;
    if (file) pfpData = await new Promise((resolve) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.readAsDataURL(file); });
    try { await send('/api/auth/register', { email, code, username: document.getElementById('username').value.trim(), password: document.getElementById('password').value, pfpData }); location.href = localizedPath('/'); } catch (error) { showMessage(error.message); }
});
