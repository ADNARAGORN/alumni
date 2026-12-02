// services/captchaService.js
// 6. Katman (Service Layer) — Bot Koruması (Cloudflare Turnstile)
// Kural: "the browser shows the box, the server decides"
// TURNSTILE_* ortam değişkenlerini projede YALNIZCA bu dosya okur.

require('dotenv').config();

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const DEFAULT_TIMEOUT_MS = 5000;

function readCaptchaConfig() {
    const siteKey = (process.env.TURNSTILE_SITE_KEY || '').trim();
    const secretKey = (process.env.TURNSTILE_SECRET_KEY || '').trim();
    const timeoutMs = Number(process.env.CAPTCHA_TIMEOUT_MS || DEFAULT_TIMEOUT_MS);

    return {
        siteKey,
        secretKey,
        timeoutMs: Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : DEFAULT_TIMEOUT_MS
    };
}

function getSiteKey() {
    return readCaptchaConfig().siteKey;
}

function isCaptchaConfigured() {
    const cfg = readCaptchaConfig();
    return Boolean(cfg.siteKey && cfg.secretKey);
}

function getCaptchaConfigStatus() {
    const cfg = readCaptchaConfig();
    return {
        configured: Boolean(cfg.siteKey && cfg.secretKey),
        provider: 'Cloudflare Turnstile',
        usingTestKey: cfg.siteKey.startsWith('1x0000') || cfg.siteKey.startsWith('2x0000') || cfg.siteKey.startsWith('3x0000')
    };
}

/**
 * Cloudflare Turnstile token doğrulaması (Server-side karar)
 * @param {string} token - Tarayıcı formundan gelen 'cf-turnstile-response' değeri
 * @param {string} [remoteIp] - İsteği atan istemci IP adresi (opsiyonel)
 */
async function verify(token, remoteIp = '') {
    const cfg = readCaptchaConfig();

    if (!cfg.secretKey) {
        return {
            ok: false,
            configured: false,
            reason: 'Bot doğrulama servisi (TURNSTILE_SECRET_KEY) sunucuda yapılandırılmamış.'
        };
    }

    const cleanToken = typeof token === 'string' ? token.trim() : '';
    if (!cleanToken) {
        return {
            ok: false,
            configured: true,
            reason: 'Lütfen bot doğrulamasını (Cloudflare Turnstile) tamamlayın.'
        };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);

    try {
        const formData = new URLSearchParams();
        formData.set('secret', cfg.secretKey);
        formData.set('response', cleanToken);
        if (remoteIp) formData.set('remoteip', remoteIp);

        const response = await fetch(VERIFY_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: formData.toString(),
            signal: controller.signal
        });

        if (!response.ok) {
            return {
                ok: false,
                configured: true,
                reason: `Bot doğrulama servisi beklenmeyen yanıt döndü (HTTP ${response.status}).`
            };
        }

        const data = await response.json();
        if (data && data.success === true) {
            return {
                ok: true,
                configured: true,
                hostname: data.hostname || null,
                challengeTs: data.challenge_ts || null
            };
        }

        return {
            ok: false,
            configured: true,
            errorCodes: (data && data['error-codes']) || [],
            reason: 'Bot doğrulaması başarısız oldu veya süresi doldu. Lütfen kutuyu yeniden doğrulayın.'
        };
    } catch (error) {
        const isTimeout = error && error.name === 'AbortError';
        return {
            ok: false,
            configured: true,
            timeout: isTimeout,
            reason: isTimeout
                ? `Bot doğrulama servisi ${cfg.timeoutMs}ms içinde yanıt vermedi.`
                : `Bot doğrulama servisine ulaşılamadı (${error.message}).`
        };
    } finally {
        clearTimeout(timer);
    }
}

module.exports = {
    verify,
    getSiteKey,
    isCaptchaConfigured,
    getCaptchaConfigStatus
};
