-- 009_add_avatar_url_to_users.sql
-- Cloudinary (imageService) üzerinden yüklenen profil fotoğraflarının CDN URL adresi.
-- Fotoğrafın kendisi değil, yalnızca https://res.cloudinary.com/... adresi saklanır.

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS avatar_url VARCHAR(500);
