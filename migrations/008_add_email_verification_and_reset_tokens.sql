-- 008_add_email_verification_and_reset_tokens.sql
-- E-posta doğrulama (24 saat, tek kullanımlık) ve şifre sıfırlama (1 saat, tek kullanımlık) kolonları.
-- Güvenlik kuralı: Veritabanında ham token değil, yalnızca SHA-256 hash değeri saklanır.

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS email_verify_token_hash VARCHAR(64),
    ADD COLUMN IF NOT EXISTS email_verify_expires_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS reset_token_hash VARCHAR(64),
    ADD COLUMN IF NOT EXISTS reset_token_expires_at TIMESTAMP;
