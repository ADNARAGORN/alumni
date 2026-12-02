// services/mailService.js
// 6. Katman (Service Layer) — E-posta Gönderim Servisi (Mailtrap Sandbox / Brevo vb. tüm SMTP sağlayıcıları)
// Kural: MAIL_* ortam değişkenlerini projede YALNIZCA bu dosya okur.
// Sağlayıcı değiştirmek (Mailtrap -> Brevo) için yalnızca .env güncellenir, 0 satır kod değişir.

require('dotenv').config();
const nodemailer = require('nodemailer');

const DEFAULT_TIMEOUT_MS = 5000;

function readMailConfig() {
    const host = (process.env.MAIL_HOST || '').trim();
    const port = Number(process.env.MAIL_PORT || 2525);
    const user = (process.env.MAIL_USER || '').trim();
    const pass = (process.env.MAIL_PASS || '').trim();
    const from = (process.env.MAIL_FROM || 'Alumni System <noreply@alumni.local>').trim();
    const timeoutMs = Number(process.env.MAIL_TIMEOUT_MS || DEFAULT_TIMEOUT_MS);

    return {
        host,
        port,
        user,
        pass,
        from,
        timeoutMs: Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : DEFAULT_TIMEOUT_MS
    };
}

function isMailConfigured() {
    const cfg = readMailConfig();
    return Boolean(cfg.host && cfg.user && cfg.pass);
}

function getMailConfigStatus() {
    const cfg = readMailConfig();
    return {
        configured: Boolean(cfg.host && cfg.user && cfg.pass),
        host: cfg.host || null,
        port: cfg.port,
        from: cfg.from
    };
}

function createTransporter(cfg) {
    return nodemailer.createTransport({
        host: cfg.host,
        port: cfg.port,
        secure: cfg.port === 465,
        auth: {
            user: cfg.user,
            pass: cfg.pass
        },
        connectionTimeout: cfg.timeoutMs,
        greetingTimeout: cfg.timeoutMs,
        socketTimeout: cfg.timeoutMs
    });
}

function withTimeout(promise, timeoutMs, label) {
    let timer;
    const timeoutPromise = new Promise((_, reject) => {
        timer = setTimeout(() => {
            const err = new Error(`MAIL_TIMEOUT: ${label} ${timeoutMs}ms içinde yanıt vermedi.`);
            err.code = 'ETIMEDOUT';
            reject(err);
        }, timeoutMs);
    });

    return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

/**
 * E-posta gönderir.
 * İki kullanım biçimini destekler:
 *   1) sendMail(to, subject, text, html)
 *   2) sendMail({ to, subject, text, html })
 */
async function sendMail(toOrOptions, subject, text, html) {
    const payload = (typeof toOrOptions === 'object' && toOrOptions !== null)
        ? toOrOptions
        : { to: toOrOptions, subject, text, html };

    if (!payload.to || !payload.subject) {
        const err = new Error('MAIL_VALIDATION_ERROR: Alıcı (to) ve konu (subject) zorunludur.');
        err.statusCode = 400;
        throw err;
    }

    const cfg = readMailConfig();
    if (!cfg.host || !cfg.user || !cfg.pass) {
        const err = new Error('MAIL_NOT_CONFIGURED: .env dosyasında MAIL_HOST, MAIL_USER veya MAIL_PASS eksik.');
        err.code = 'MAIL_NOT_CONFIGURED';
        err.statusCode = 503;
        throw err;
    }

    const transporter = createTransporter(cfg);

    const info = await withTimeout(
        transporter.sendMail({
            from: payload.from || cfg.from,
            to: payload.to,
            subject: payload.subject,
            text: payload.text || '',
            html: payload.html || undefined
        }),
        cfg.timeoutMs,
        `SMTP sunucusu (${cfg.host}:${cfg.port})`
    );

    return {
        ok: true,
        messageId: info.messageId,
        accepted: info.accepted || [],
        rejected: info.rejected || [],
        host: cfg.host
    };
}

/**
 * SMTP sunucusuna bağlantı testi (Health Check ve teşhis için)
 */
async function verifyMailConnection() {
    const cfg = readMailConfig();
    if (!cfg.host || !cfg.user || !cfg.pass) {
        return {
            ok: false,
            configured: false,
            host: cfg.host || null,
            port: cfg.port,
            reason: 'MAIL_HOST, MAIL_USER veya MAIL_PASS yapılandırılmamış.'
        };
    }

    const transporter = createTransporter(cfg);
    try {
        await withTimeout(transporter.verify(), cfg.timeoutMs, `SMTP doğrulama (${cfg.host}:${cfg.port})`);
        return {
            ok: true,
            configured: true,
            host: cfg.host,
            port: cfg.port
        };
    } catch (error) {
        return {
            ok: false,
            configured: true,
            host: cfg.host,
            port: cfg.port,
            reason: error.message
        };
    }
}

function escapeEmailHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/**
 * brand.md + DESIGN.md uyumlu kurumsal HTML e-posta şablonu
 * Renkler: Oxford Navy (#0B1F3A), Heritage Gold (#C8922B), Warm Ivory (#FAF8F4), Border (#E6E0D5), 0px WIRED buton
 */
function renderBrandedEmail({
    kicker = 'Alumni Tracking System',
    heading = 'Bildirim',
    message = '',
    bodyHtml = '',
    buttonText = '',
    buttonUrl = '',
    footerNote = 'İstanbul Üniversitesi Yönetim Bilişim Sistemleri · Alumni Tracking System'
} = {}) {
    const safeBody = bodyHtml || `<p style="margin:0 0 16px 0; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; font-size:15px; line-height:1.65; color:#334155; white-space:pre-line;">${escapeEmailHtml(message)}</p>`;

    const ctaBlock = (buttonText && buttonUrl)
        ? `
            <div style="margin:24px 0 8px 0;">
                <a href="${escapeEmailHtml(buttonUrl)}" style="display:inline-block; background:#0B1F3A; color:#FFFFFF; text-decoration:none; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; font-size:12px; font-weight:700; letter-spacing:0.09em; text-transform:uppercase; padding:13px 24px; border:1px solid #0B1F3A; border-radius:0px;">
                    ${escapeEmailHtml(buttonText)} &rarr;
                </a>
            </div>
        `
        : '';

    return `<!DOCTYPE html>
<html lang="tr">
<head><meta charset="UTF-8"></head>
<body style="margin:0; padding:32px 16px; background:#FAF8F4; color:#0B1F3A;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px; margin:0 auto; background:#FFFFFF; border:1px solid #E6E0D5;">
        <tr>
            <td style="background:#0B1F3A; padding:22px 28px; border-bottom:3px solid #C8922B;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                    <tr>
                        <td style="font-family:Georgia, 'Times New Roman', serif; font-size:20px; font-weight:700; color:#FFFFFF; letter-spacing:-0.01em;">
                            <span style="display:inline-block; width:26px; height:26px; line-height:26px; text-align:center; background:#C8922B; color:#0B1F3A; font-size:14px; font-weight:700; margin-right:10px;">A</span>Alumni
                        </td>
                        <td align="right" style="font-family:Consolas, Monaco, monospace; font-size:11px; letter-spacing:0.1em; text-transform:uppercase; color:#E8C67A;">
                            YBS MEZUN AĞI
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
        <tr>
            <td style="padding:32px 28px;">
                <p style="margin:0 0 10px 0; font-family:Consolas, Monaco, monospace; font-size:11px; font-weight:600; letter-spacing:0.12em; text-transform:uppercase; color:#A67518;">
                    ${escapeEmailHtml(kicker)}
                </p>
                <h1 style="margin:0 0 18px 0; font-family:Georgia, 'Times New Roman', serif; font-size:26px; font-weight:600; line-height:1.2; color:#0B1F3A;">
                    ${escapeEmailHtml(heading)}
                </h1>
                ${safeBody}
                ${ctaBlock}
            </td>
        </tr>
        <tr>
            <td style="padding:18px 28px; background:#FAF8F4; border-top:1px solid #E6E0D5; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; font-size:12px; color:#64748B;">
                ${escapeEmailHtml(footerNote)}
            </td>
        </tr>
    </table>
</body>
</html>`;
}

module.exports = {
    sendMail,
    verifyMailConnection,
    isMailConfigured,
    getMailConfigStatus,
    renderBrandedEmail
};
