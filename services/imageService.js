// services/imageService.js
// 6. Katman (Service Layer) — Görsel / Profil Fotoğrafı Yükleme Servisi (Cloudinary)
// Kural: "photo in, address out: https://res.cloudinary.com/..."
// CLOUDINARY_URL ortam değişkenini projede YALNIZCA bu dosya okur.

require('dotenv').config();
const crypto = require('crypto');

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const DEFAULT_TIMEOUT_MS = 10000;

/**
 * CLOUDINARY_URL biçimi: cloudinary://<api_key>:<api_secret>@<cloud_name>
 */
function parseCloudinaryUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return null;
    const trimmed = rawUrl.trim();
    if (!trimmed.startsWith('cloudinary://')) return null;

    try {
        const parsed = new URL(trimmed);
        const apiKey = decodeURIComponent(parsed.username || '');
        const apiSecret = decodeURIComponent(parsed.password || '');
        const cloudName = (parsed.hostname || '').trim();
        if (!apiKey || !apiSecret || !cloudName) return null;
        return { apiKey, apiSecret, cloudName };
    } catch (_) {
        return null;
    }
}

function readImageConfig() {
    const creds = parseCloudinaryUrl(process.env.CLOUDINARY_URL || '');
    const folder = (process.env.CLOUDINARY_FOLDER || 'alumni-avatars').trim();
    const timeoutMs = Number(process.env.CLOUDINARY_TIMEOUT_MS || DEFAULT_TIMEOUT_MS);

    return {
        creds,
        folder,
        timeoutMs: Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : DEFAULT_TIMEOUT_MS
    };
}

function isImageServiceConfigured() {
    return Boolean(readImageConfig().creds);
}

function getImageConfigStatus() {
    const cfg = readImageConfig();
    return {
        configured: Boolean(cfg.creds),
        provider: 'Cloudinary',
        cloudName: cfg.creds ? cfg.creds.cloudName : null,
        folder: cfg.folder
    };
}

/**
 * Cloudinary imzalı yükleme imzası (SHA-1) üretir:
 * Parametreler alfabetik sıralanıp sonuna apiSecret eklenerek SHA-1 alınır.
 */
function signUploadParams(params, apiSecret) {
    const sorted = Object.keys(params)
        .filter(k => params[k] !== undefined && params[k] !== '')
        .sort()
        .map(k => `${k}=${params[k]}`)
        .join('&');

    return crypto.createHash('sha1').update(`${sorted}${apiSecret}`).digest('hex');
}

/**
 * Fotoğrafı Cloudinary'ye yükler ve yalnızca HTTPS URL'sini (address out) döner.
 * @param {{ buffer: Buffer, mimetype: string, originalname?: string, size?: number }} photo
 * @param {{ publicIdPrefix?: string }} [options]
 */
async function upload(photo, options = {}) {
    if (!photo || !Buffer.isBuffer(photo.buffer) || photo.buffer.length === 0) {
        const err = new Error('IMAGE_VALIDATION_ERROR: Lütfen yüklenecek geçerli bir fotoğraf dosyası seçin.');
        err.statusCode = 400;
        throw err;
    }

    if (!ALLOWED_MIME_TYPES.includes(photo.mimetype)) {
        const err = new Error('IMAGE_VALIDATION_ERROR: Yalnızca JPEG, PNG, WebP veya GIF görseller yüklenebilir.');
        err.statusCode = 400;
        throw err;
    }

    if (photo.buffer.length > MAX_FILE_BYTES) {
        const err = new Error('IMAGE_VALIDATION_ERROR: Fotoğraf boyutu en fazla 5 MB olabilir.');
        err.statusCode = 400;
        throw err;
    }

    const cfg = readImageConfig();
    if (!cfg.creds) {
        const err = new Error('IMAGE_NOT_CONFIGURED: .env dosyasında geçerli bir CLOUDINARY_URL (cloudinary://API_KEY:API_SECRET@CLOUD_NAME) tanımlı değil.');
        err.code = 'IMAGE_NOT_CONFIGURED';
        err.statusCode = 503;
        throw err;
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const paramsToSign = {
        folder: cfg.folder,
        timestamp
    };
    if (options.publicIdPrefix) {
        paramsToSign.public_id = `${options.publicIdPrefix}_${timestamp}`;
    }

    const signature = signUploadParams(paramsToSign, cfg.creds.apiSecret);
    const uploadUrl = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.creds.cloudName)}/image/upload`;

    const form = new FormData();
    const blob = new Blob([photo.buffer], { type: photo.mimetype });
    form.append('file', blob, photo.originalname || 'avatar.png');
    form.append('api_key', cfg.creds.apiKey);
    form.append('timestamp', String(timestamp));
    form.append('folder', cfg.folder);
    if (paramsToSign.public_id) {
        form.append('public_id', paramsToSign.public_id);
    }
    form.append('signature', signature);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);

    try {
        const response = await fetch(uploadUrl, {
            method: 'POST',
            body: form,
            signal: controller.signal
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.secure_url) {
            const msg = (data && data.error && data.error.message) ? data.error.message : `HTTP ${response.status}`;
            const err = new Error(`CLOUDINARY_UPLOAD_FAILED: Görsel yüklenemedi (${msg}).`);
            err.statusCode = 502;
            throw err;
        }

        return {
            ok: true,
            url: data.secure_url,
            publicId: data.public_id,
            width: data.width,
            height: data.height,
            bytes: data.bytes,
            format: data.format
        };
    } catch (error) {
        if (error.name === 'AbortError') {
            const err = new Error(`CLOUDINARY_TIMEOUT: Görsel servisi ${cfg.timeoutMs}ms içinde yanıt vermedi.`);
            err.statusCode = 503;
            throw err;
        }
        throw error;
    } finally {
        clearTimeout(timer);
    }
}

module.exports = {
    upload,
    isImageServiceConfigured,
    getImageConfigStatus,
    ALLOWED_MIME_TYPES,
    MAX_FILE_BYTES
};
