const tabs = [...document.querySelectorAll('.tab')];
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const message = document.getElementById('auth-message');

function showMessage(text, isError = true) {
    message.textContent = text;
    message.classList.toggle('error', isError);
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
    if (!response.ok) throw new Error(result.error || 'Request failed.');
    return result;
}

// Login
loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submitBtn = loginForm.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    showMessage('Signing in...', false);
    try {
        const payload = Object.fromEntries(new FormData(loginForm));
        await send('/api/auth/login', payload);
        redirectAfterAuth();
    } catch (error) {
        showMessage(error.message);
        submitBtn.disabled = false;
    }
});

// Register
registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submitBtn = registerForm.querySelector('button[type="submit"]');
    submitBtn.disabled = true;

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

    showMessage('Creating your account...', false);
    try {
        await send('/api/auth/register', { username, password, pfpData });
        showMessage('Account created successfully! Entering console...', false);
        redirectAfterAuth();
    } catch (error) {
        showMessage(error.message);
        submitBtn.disabled = false;
    }
});
