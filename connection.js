(() => {
    // =========================================================================
    // MAIN URL PROVIDERS CONFIGURATION (Render & Railway Failover)
    // Paste your two main backend URLs below.
    // If contacting Render fails or takes > 3s, it automatically switches
    // to Railway after 3 seconds, and vice-versa.
    // =========================================================================
    const PROVIDER_CONFIG = {
        primary: "",   // <-- [1] PASTE RENDER URL HERE (e.g. "https://xxx.onrender.com")
        secondary: "", // <-- [2] PASTE RAILWAY URL HERE (e.g. "https://xxx.up.railway.app")
        timeoutMs: 3000, // 3 seconds timeout before switching
    };

    window.STF_PROVIDERS = PROVIDER_CONFIG;

    let activeProviderIndex = 0;
    const providerList = [PROVIDER_CONFIG.primary, PROVIDER_CONFIG.secondary].map(u => String(u || '').replace(/\/+$/, ''));

    async function fetchWithFailover(input, init = {}) {
        const urlStr = typeof input === 'string' ? input : (input?.url || '');
        const isApi = urlStr.startsWith('/api/') || urlStr.includes('/api/');
        if (!isApi) {
            return nativeFetch(input, init);
        }

        const pathOnly = urlStr.startsWith('http') ? new URL(urlStr).pathname + new URL(urlStr).search : urlStr;
        const validProviders = providerList.filter(Boolean);

        if (validProviders.length === 0) {
            // No custom remote providers configured; use relative/current origin with 3s timeout
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), PROVIDER_CONFIG.timeoutMs);
            try {
                const res = await nativeFetch(pathOnly, { ...init, signal: init.signal || controller.signal });
                clearTimeout(timer);
                return res;
            } catch (err) {
                clearTimeout(timer);
                throw err;
            }
        }

        const primaryIdx = activeProviderIndex % validProviders.length;
        const secondaryIdx = (activeProviderIndex + 1) % validProviders.length;

        const attempt = async (baseUrl) => {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), PROVIDER_CONFIG.timeoutMs);
            try {
                const targetUrl = `${baseUrl}${pathOnly.startsWith('/') ? pathOnly : '/' + pathOnly}`;
                const res = await nativeFetch(targetUrl, {
                    ...init,
                    signal: init.signal || controller.signal,
                    credentials: init.credentials || 'include',
                });
                clearTimeout(timer);
                if ([502, 503, 504].includes(res.status)) {
                    throw new Error(`Server returned ${res.status}`);
                }
                return res;
            } catch (err) {
                clearTimeout(timer);
                throw err;
            }
        };

        try {
            return await attempt(validProviders[primaryIdx]);
        } catch (err1) {
            console.warn(`[STF Failover] Provider (${validProviders[primaryIdx]}) failed or timed out after 3s. Switching to (${validProviders[secondaryIdx]})...`);
            activeProviderIndex = secondaryIdx;
            try {
                return await attempt(validProviders[secondaryIdx]);
            } catch (err2) {
                console.error(`[STF Failover] Both providers failed.`);
                throw err2;
            }
        }
    }

    // Intercept native fetch so all existing pages automatically benefit from dual-provider failover
    const nativeFetch = window.fetch.bind(window);
    window.fetch = fetchWithFailover;
    window.fetchWithFailover = fetchWithFailover;

    // Mask / Protect scripts from being casually tampered with in browser console
    try {
        Object.defineProperty(window, '__STF_SECURE__', {
            value: true,
            writable: false,
            configurable: false,
        });
    } catch (_) {}

    const speedCheckIntervalMs = 30000;
    const translate = (value) => typeof window.t === 'function' ? window.t(value) : value;
    const banner = document.createElement('div');
    banner.className = 'connection-banner';
    banner.innerHTML = `<span class="connection-icon">×</span><span class="connection-message">${translate('Connection to server lost. Try reloading the page.')}</span>`;
    document.body.appendChild(banner);
    const ping = document.createElement('div');
    ping.className = 'connection-ping unknown';
    ping.textContent = `${translate('Speed of receiving')}: ... / ${translate('Speed of transmission')}: ...`;
    ping.setAttribute('aria-label', translate('Network speed'));
    document.body.appendChild(ping);
    let online = true;
    let recoveryTimer;
    let checking = false;

    function formatSpeed(bps) {
        if (!bps || !isFinite(bps) || bps <= 0) return '0 Kb/s';
        if (bps >= 1e9) return `${(bps / 1e9).toFixed(1)} Gb/s`;
        if (bps >= 1e6) return `${(bps / 1e6).toFixed(1)} Mb/s`;
        return `${Math.max(1, Math.round(bps / 1e3))} Kb/s`;
    }

    async function checkConnection() {
        if (checking) return;
        checking = true;
        try {
            const rxStart = performance.now();
            const rxRes = await fetch('/api/speed/rx', { cache: 'no-store' });
            if (!rxRes.ok) throw new Error('offline');
            const rxBuf = await rxRes.arrayBuffer();
            const rxDuration = Math.max(0.001, (performance.now() - rxStart) / 1000);
            const rxBps = (rxBuf.byteLength * 8) / rxDuration;

            const txPayload = new Uint8Array(8 * 1024);
            const txStart = performance.now();
            const txRes = await fetch('/api/speed/tx', { method: 'POST', body: txPayload, cache: 'no-store' });
            if (!txRes.ok) throw new Error('offline');
            const txDuration = Math.max(0.001, (performance.now() - txStart) / 1000);
            const txBps = (txPayload.byteLength * 8) / txDuration;

            const rxText = formatSpeed(rxBps);
            const txText = formatSpeed(txBps);
            ping.className = 'connection-ping good';
            ping.textContent = `${translate('Speed of receiving')}: ${rxText} / ${translate('Speed of transmission')}: ${txText}`;
            ping.setAttribute('aria-label', `${translate('Speed of receiving')} ${rxText}, ${translate('Speed of transmission')} ${txText}`);

            if (!online) {
                banner.classList.remove('offline');
                banner.classList.add('recovered');
                banner.querySelector('.connection-icon').textContent = '✓';
                banner.querySelector('.connection-message').textContent = translate('Back online');
                clearTimeout(recoveryTimer);
                recoveryTimer = setTimeout(() => banner.classList.remove('recovered'), 3000);
            }
            online = true;
        } catch {
            online = false;
            ping.className = 'connection-ping unknown';
            ping.textContent = `${translate('Speed of receiving')}: 0 Kb/s / ${translate('Speed of transmission')}: 0 Kb/s`;
            ping.setAttribute('aria-label', translate('Connection offline'));
            banner.classList.remove('recovered');
            banner.classList.add('offline');
            banner.querySelector('.connection-icon').textContent = '×';
            banner.querySelector('.connection-message').textContent = translate('Connection to server lost. Try reloading the page.');
        } finally {
            checking = false;
        }
    }
    checkConnection();
    setInterval(checkConnection, speedCheckIntervalMs);
})();
