const tabs = [...document.querySelectorAll('.tab')];
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const message = document.getElementById('auth-message');
const registerSteps = [...document.querySelectorAll('.form-step')];
const changeEmailLink = document.getElementById('change-email');

let regEmail = '';
let regCode = '';
let regCooldownInterval = null;

function showMessage(text, isError = true) {
    message.textContent = text;
    message.classList.toggle('error', isError);
}

function showRegisterStep(number) {
    registerSteps.forEach((step) => step.classList.toggle('active', step.dataset.registerStep === String(number)));
}

function switchTab(viewName) {
    tabs.forEach((tab) => tab.classList.toggle('active', tab.dataset.view === viewName));
    loginForm.hidden = viewName !== 'login';
    registerForm.hidden = viewName !== 'register';
    showMessage('', false);
}

function redirectAfterAuth() {
    const returnTo = new URLSearchParams(location.search).get('returnTo');
    if (returnTo?.startsWith('/') && !returnTo.startsWith('//')) {
        location.href = returnTo;
        return;
    }
    location.href = typeof localizedPath === 'function' ? localizedPath('/') : '/';
}

tabs.forEach((tab) => {
    tab.addEventListener('click', () => switchTab(tab.dataset.view));
});

async function send(endpoint, body) {
    const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || t('Request failed.'));
    return result;
}

function startCooldown(buttonId, timerSpanId, seconds) {
    const button = document.getElementById(buttonId);
    if (!button) return;
    clearInterval(regCooldownInterval);
    button.disabled = true;
    button.textContent = t('Resend code in') + ' ';
    const span = document.createElement('span');
    span.id = timerSpanId;
    span.textContent = String(seconds);
    button.appendChild(span);
    button.appendChild(document.createTextNode('s'));
    let remaining = seconds;
    regCooldownInterval = setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
            clearInterval(regCooldownInterval);
            button.disabled = false;
            button.textContent = t('Resend code');
        } else {
            span.textContent = String(remaining);
        }
    }, 1000);
}

// Login
loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submitBtn = loginForm.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    showMessage(t('Signing in...'), false);
    try {
        const payload = Object.fromEntries(new FormData(loginForm));
        await send('/api/auth/login', payload);
        redirectAfterAuth();
    } catch (error) {
        showMessage(error.message);
        submitBtn.disabled = false;
    }
});

// Register flow: send verification code
async function handleRegisterSendCode() {
    const emailInput = document.getElementById('email');
    const email = emailInput.value.trim();
    if (!email) return showMessage(t('Enter your email address.'));
    if (!/^\S+@\S+\.\S+$/.test(email)) return showMessage(t('Enter a valid email address.'));
    regEmail = email;
    const hpField = document.getElementById('hp-register');
    showMessage(t('Sending verification code...'), false);
    try {
        const result = await send('/api/auth/request-code', { email, hp_field: hpField ? hpField.value : '' });
        regCode = '';
        document.getElementById('code').value = '';
        showMessage(result.verificationCode
            ? `${t('Verification code (email delivery off):')} ${result.verificationCode}`
            : (result.message || t('Verification code sent. Check your inbox.')), false);
        showRegisterStep(2);
        startCooldown('resend-code', 'reg-cooldown', Number(result.cooldownSeconds) || 60);
        document.getElementById('code').focus();
    } catch (error) {
        showMessage(error.message);
    }
}

document.getElementById('send-code').addEventListener('click', handleRegisterSendCode);
document.getElementById('resend-code').addEventListener('click', handleRegisterSendCode);

changeEmailLink.addEventListener('click', (event) => {
    event.preventDefault();
    clearInterval(regCooldownInterval);
    regEmail = '';
    regCode = '';
    showRegisterStep(1);
    showMessage('', false);
    document.getElementById('email').focus();
});

// Register flow: verify code
document.getElementById('verify-code').addEventListener('click', async () => {
    const codeInput = document.getElementById('code');
    const code = codeInput.value.trim();
    if (!regEmail) {
        showRegisterStep(1);
        return showMessage(t('Enter your email address first.'));
    }
    if (!/^\d{6}$/.test(code)) return showMessage(t('Enter the 6-digit verification code.'));
    const verifyButton = document.getElementById('verify-code');
    verifyButton.disabled = true;
    showMessage(t('Verifying code...'), false);
    try {
        await send('/api/auth/verify-code', { email: regEmail, code });
        regCode = code;
        showMessage(t('Email verified. Complete your identity.'), false);
        showRegisterStep(3);
        document.getElementById('username').focus();
    } catch (error) {
        showMessage(error.message);
    } finally {
        verifyButton.disabled = false;
    }
});

document.getElementById('code').addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
        event.preventDefault();
        document.getElementById('verify-code').click();
    }
});

// Register flow: final submit
registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submitBtn = registerForm.querySelector('button[type="submit"]');
    submitBtn.disabled = true;

    if (!regEmail || !/^\d{6}$/.test(regCode)) {
        showMessage(t('Verify your email address before creating an account.'));
        showRegisterStep(regEmail ? 2 : 1);
        submitBtn.disabled = false;
        return;
    }

    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    const file = document.getElementById('pfp').files[0];

    let pfpData = null;
    if (file) {
        pfpData = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.readAsDataURL(file);
        });
    }

    showMessage(t('Creating your account...'), false);
    try {
        await send('/api/auth/register', { email: regEmail, code: regCode, username, password, pfpData });
        showMessage(t('Account created successfully! Entering console...'), false);
        redirectAfterAuth();
    } catch (error) {
        showMessage(error.message);
        submitBtn.disabled = false;
    }
});
