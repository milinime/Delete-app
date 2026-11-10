const tabs = [...document.querySelectorAll('.tab')];
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const verifyForm = document.getElementById('verify-form');
const message = document.getElementById('auth-message');
const registerSteps = [...document.querySelectorAll('.form-step')];
const switchToVerify = document.getElementById('switch-to-verify');

let regEmail = '';
let regCode = '';
let regCooldownInterval = null;

let vEmail = '';
let vCooldownInterval = null;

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
    verifyForm.hidden = viewName !== 'verify';
    showMessage('', false);
}

function startCooldown(buttonId, timerSpanId, seconds, onComplete) {
    const btn = document.getElementById(buttonId);
    const span = document.getElementById(timerSpanId);
    if (!btn || !span) return null;
    btn.disabled = true;
    let remaining = seconds;
    span.textContent = remaining;
    const interval = setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
            clearInterval(interval);
            btn.disabled = false;
            btn.textContent = 'Resend code';
            if (onComplete) onComplete();
        } else {
            span.textContent = remaining;
        }
    }, 1000);
    return interval;
}

async function send(endpoint, body) {
    const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Request failed.');
    return result;
}

tabs.forEach((tab) => {
    tab.addEventListener('click', () => switchTab(tab.dataset.view));
});

if (switchToVerify) {
    switchToVerify.addEventListener('click', (e) => {
        e.preventDefault();
        switchTab('verify');
    });
}

// Register Flow: Request Code
async function handleRegisterSendCode() {
    regEmail = document.getElementById('email').value.trim();
    const hp = document.getElementById('hp-register').value;
    if (!regEmail) return showMessage('Enter your email address.');
    showMessage('Sending real-time verification code...', false);
    try {
        const result = await send('/api/auth/request-code', { email: regEmail, hp_field: hp });
        showMessage(result.verificationCode
            ? `Development code: ${result.verificationCode}`
            : (result.message || 'Verification code sent. Check your inbox.'), false);
        showRegisterStep(2);
        clearInterval(regCooldownInterval);
        document.getElementById('resend-code').innerHTML = 'Resend code in <span id="reg-cooldown">60</span>s';
        regCooldownInterval = startCooldown('resend-code', 'reg-cooldown', 60);
    } catch (error) {
        showMessage(error.message);
    }
}

document.getElementById('send-code').addEventListener('click', handleRegisterSendCode);
document.getElementById('resend-code').addEventListener('click', handleRegisterSendCode);

// Register Flow: Verify Code
document.getElementById('verify-code').addEventListener('click', async () => {
    regCode = document.getElementById('code').value.trim();
    if (!regCode) return showMessage('Enter the 6-digit verification code.');
    showMessage('Verifying code...', false);
    try {
        await send('/api/auth/verify-code', { email: regEmail, code: regCode });
        showMessage('Email verified. Complete your identity.', false);
        showRegisterStep(3);
    } catch (error) {
        showMessage(error.message);
    }
});

// Register Flow: Final Submit
registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const file = document.getElementById('pfp').files[0];
    let pfpData = null;
    if (file) {
        pfpData = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.readAsDataURL(file);
        });
    }
    showMessage('Creating your account...', false);
    try {
        await send('/api/auth/register', {
            email: regEmail,
            code: regCode,
            username: document.getElementById('username').value.trim(),
            password: document.getElementById('password').value,
            pfpData,
        });
        location.href = typeof localizedPath === 'function' ? localizedPath('/') : '/';
    } catch (error) {
        showMessage(error.message);
    }
});

// Login Flow: Standard Password Login
loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    showMessage('Signing in...', false);
    try {
        await send('/api/auth/login', Object.fromEntries(new FormData(loginForm)));
        location.href = typeof localizedPath === 'function' ? localizedPath('/') : '/';
    } catch (error) {
        showMessage(error.message);
    }
});

// Dedicated Real-Time Verification Flow
async function handleDirectSendCode() {
    vEmail = document.getElementById('verify-email').value.trim();
    const hp = document.getElementById('hp-verify').value;
    if (!vEmail) return showMessage('Enter your email address.');
    showMessage('Requesting real-time verification code...', false);
    try {
        const result = await send('/api/auth/request-code', { email: vEmail, hp_field: hp });
        showMessage(result.verificationCode
            ? `Development code: ${result.verificationCode}`
            : (result.message || 'Verification code sent. Check your mailbox.'), false);
        document.getElementById('v-step-1').hidden = true;
        document.getElementById('v-step-2').hidden = false;
        clearInterval(vCooldownInterval);
        document.getElementById('v-resend-btn').innerHTML = 'Resend in <span id="v-cooldown">60</span>s';
        vCooldownInterval = startCooldown('v-resend-btn', 'v-cooldown', 60);
    } catch (error) {
        showMessage(error.message);
    }
}

document.getElementById('v-send-code').addEventListener('click', handleDirectSendCode);
document.getElementById('v-resend-btn').addEventListener('click', handleDirectSendCode);

document.getElementById('v-confirm-btn').addEventListener('click', async () => {
    const code = document.getElementById('verify-code-input').value.trim();
    if (!code) return showMessage('Enter the 6-digit code from your email.');
    showMessage('Verifying code...', false);
    try {
        const result = await send('/api/auth/verify-code', {
            email: vEmail,
            code,
            loginDirect: true,
        });
        if (result.loggedIn) {
            showMessage('Verification complete. Entering console...', false);
            location.href = typeof localizedPath === 'function' ? localizedPath('/') : '/';
        } else if (result.isExistingUser) {
            showMessage('Code verified. Redirecting...', false);
            location.href = typeof localizedPath === 'function' ? localizedPath('/') : '/';
        } else {
            showMessage('Email confirmed! Complete your identity setup.', false);
            regEmail = vEmail;
            regCode = code;
            switchTab('register');
            showRegisterStep(3);
        }
    } catch (error) {
        showMessage(error.message);
    }
});
// Login Flow: Standard Password Login
loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    showMessage('Signing in...', false);
    try {
        await send('/api/auth/login', Object.fromEntries(new FormData(loginForm)));
        location.href = typeof localizedPath === 'function' ? localizedPath('/') : '/';
    } catch (error) {
        showMessage(error.message);
    }
});

// Dedicated Real-Time Verification Flow
async function handleDirectSendCode() {
    vEmail = document.getElementById('verify-email').value.trim();
    const hp = document.getElementById('hp-verify').value;
    if (!vEmail) return showMessage('Enter your email address.');
    showMessage('Requesting real-time verification code...', false);
    try {
        const result = await send('/api/auth/request-code', { email: vEmail, hp_field: hp });
        showMessage(result.verificationCode
            ? `Development code: ${result.verificationCode}`
            : (result.message || 'Verification code sent. Check your mailbox.'), false);
        document.getElementById('v-step-1').hidden = true;
        document.getElementById('v-step-2').hidden = false;
        clearInterval(vCooldownInterval);
        document.getElementById('v-resend-btn').innerHTML = 'Resend in <span id="v-cooldown">60</span>s';
        vCooldownInterval = startCooldown('v-resend-btn', 'v-cooldown', 60);
    } catch (error) {
        showMessage(error.message);
    }
}

document.getElementById('v-send-code').addEventListener('click', handleDirectSendCode);
document.getElementById('v-resend-btn').addEventListener('click', handleDirectSendCode);

document.getElementById('v-confirm-btn').addEventListener('click', async () => {
    const code = document.getElementById('verify-code-input').value.trim();
    if (!code) return showMessage('Enter the 6-digit code from your email.');
    showMessage('Verifying code...', false);
    try {
        const result = await send('/api/auth/verify-code', {
            email: vEmail,
            code,
            loginDirect: true,
        });
        if (result.loggedIn) {
            showMessage('Verification complete. Entering console...', false);
            location.href = typeof localizedPath === 'function' ? localizedPath('/') : '/';
        } else if (result.isExistingUser) {
            showMessage('Code verified. Redirecting...', false);
            location.href = typeof localizedPath === 'function' ? localizedPath('/') : '/';
        } else {
            showMessage('Email confirmed! Complete your identity setup.', false);
            regEmail = vEmail;
            regCode = code;
            switchTab('register');
            showRegisterStep(3);
        }
    } catch (error) {
        showMessage(error.message);
    }
});
