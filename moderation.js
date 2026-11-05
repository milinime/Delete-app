/**
 * Offloaded Text Moderation via PurgoMalum Cloud API
 * 100% free, no API key needed.
 * Offloads all computation to remote API, preserving 0.1 CPU on Render.
 */

async function isCleanText(input) {
    if (!input || typeof input !== 'string') return true;
    const text = input.trim();
    if (!text) return true;

    try {
        const url = `https://www.purgomalum.com/service/containsprofanity?text=${encodeURIComponent(text)}`;
        const res = await fetch(url, { signal: AbortSignal.timeout(3500) });
        if (!res.ok) return true;
        const result = (await res.text()).trim().toLowerCase();
        return result !== 'true';
    } catch (err) {
        // Fail-safe: if remote API is down or times out, don't crash the server
        console.warn('PurgoMalum moderation API warning:', err.message);
        return true;
    }
}

module.exports = {
    isCleanText,
};
