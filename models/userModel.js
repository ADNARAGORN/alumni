// models/userModel.js — Veri (RAM / Bellek İçi Liste), Auth/Rol Kuralları ve Doğrulama (ddd.md)

const crypto = require('crypto');
const { hashPassword, verifyPassword } = require('../utils/passwordHelper');

const ALLOWED_ROLES = ['admin', 'alumni', 'student'];
const SELF_REGISTER_ROLES = ['alumni', 'student'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VERIFY_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 saat
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;       // 1 saat

function hashActionToken(rawToken) {
    return crypto.createHash('sha256').update(String(rawToken || '')).digest('hex');
}

const defaultDemoHash = hashPassword('123456');

let users = [
    {
        id: 1,
        name: "Çağrı Akpınar",
        email: "cagri@example.com",
        password_hash: defaultDemoHash,
        role: "alumni",
        graduationYear: 2024,
        department: "Yönetim Bilişim Sistemleri",
        company: "Microsoft",
        jobTitle: "Software Engineer",
        skills: ["Node.js", "React"]
    },
    {
        id: 2,
        name: "Tonay Culha",
        email: "tonay@example.com",
        password_hash: defaultDemoHash,
        role: "alumni",
        graduationYear: 2023,
        department: "Yönetim Bilişim Sistemleri",
        company: "Amazon",
        jobTitle: "Data Scientist",
        skills: ["Python", "SQL"]
    },
    {
        id: 3,
        name: "Adnan Takta",
        email: "adnan@example.com",
        password_hash: defaultDemoHash,
        role: "admin",
        graduationYear: 2024,
        department: "Yönetim Bilişim Sistemleri",
        company: "Google",
        jobTitle: "Frontend Developer",
        skills: ["React", "TypeScript", "Node.js"]
    },
    {
        id: 4,
        name: "Elif Kaya",
        email: "elif@example.com",
        password_hash: defaultDemoHash,
        role: "alumni",
        graduationYear: 2024,
        department: "Yönetim Bilişim Sistemleri",
        company: "Trendyol",
        jobTitle: "Backend Developer",
        skills: ["Node.js", "Express", "PostgreSQL"]
    }
];

let nextId = 5;

class UserModel {
    // Güvenlik kuralı: password_hash ve doğrulama/sıfırlama token hash'leri API/View yanıtlarına ASLA sızdırılmaz
    static sanitize(user) {
        if (!user) return null;
        const {
            password_hash,
            email_verify_token_hash,
            email_verify_expires_at,
            reset_token_hash,
            reset_token_expires_at,
            ...safeUser
        } = user;
        return {
            ...safeUser,
            email_verified: user.email_verified !== false
        };
    }

    static validate(userData, isPartial = false) {
        if (!isPartial || (isPartial && userData.email !== undefined)) {
            if (!userData.email || typeof userData.email !== 'string' || !EMAIL_REGEX.test(userData.email.trim())) {
                return { isValid: false, error: 'Geçerli bir e-posta (email) adresi zorunludur.' };
            }
        }
        if (userData.role !== undefined && !ALLOWED_ROLES.includes(userData.role)) {
            return { isValid: false, error: `Geçersiz rol. İzin verilen roller: ${ALLOWED_ROLES.join(', ')}` };
        }
        return { isValid: true };
    }

    // CRUD: Read (All) — şifre hash'i temizlenmiş olarak döner
    static findAll() {
        return users.map(u => this.sanitize(u));
    }

    // CRUD: Read (One) - include: 'jobs' opsiyonu ile (Relationship desteği)
    static findById(id, options = {}) {
        const user = users.find(u => u.id === Number(id));
        if (!user) return null;

        const safeUser = this.sanitize(user);

        if (options.include && options.include.includes('jobs')) {
            const JobPostingModel = require('./jobPostingModel');
            return {
                ...safeUser,
                jobs: JobPostingModel.findByUserId(user.id)
            };
        }

        return safeUser;
    }

    // Dahili Auth araması (giriş doğrulamasında password_hash erişimi için)
    static findRawByEmail(email) {
        if (!email || typeof email !== 'string') return null;
        const normalized = email.trim().toLowerCase();
        return users.find(u => u.email && u.email.toLowerCase() === normalized) || null;
    }

    // AUTH: Login doğrulaması (E-posta + Şifre kontrolü — kullanıcı taramasına karşı tek tip 401 mesajı)
    static authenticate(email, password) {
        const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
        const cleanPassword = typeof password === 'string' ? password : '';

        if (!cleanEmail || !cleanPassword) {
            const err = new Error('VALIDATION_ERROR: E-posta ve şifre alanları zorunludur.');
            err.statusCode = 400;
            throw err;
        }

        const rawUser = this.findRawByEmail(cleanEmail);
        if (!rawUser || !verifyPassword(cleanPassword, rawUser.password_hash)) {
            const err = new Error('INVALID_CREDENTIALS: E-posta veya şifre hatalı.');
            err.statusCode = 401;
            throw err;
        }

        if (rawUser.email_verified === false) {
            const err = new Error('EMAIL_NOT_VERIFIED: E-posta adresiniz henüz doğrulanmamış. Lütfen gelen kutunuzdaki doğrulama bağlantısına tıklayın.');
            err.statusCode = 403;
            err.code = 'EMAIL_NOT_VERIFIED';
            err.email = rawUser.email;
            throw err;
        }

        return this.sanitize(rawUser);
    }

    // AUTH: Register (Kayıt Ol) — şifre hashleme, benzersiz e-posta (409) ve rol güvenliği
    static register(data) {
        const fullName = data.name
            ? String(data.name).trim()
            : `${String(data.firstName || '').trim()} ${String(data.lastName || '').trim()}`.trim();

        if (!fullName || fullName.length < 2) {
            const err = new Error('VALIDATION_ERROR: Ad ve soyad en az 2 karakter olmalıdır.');
            err.statusCode = 400;
            throw err;
        }

        const email = String(data.email || '').trim().toLowerCase();
        if (!EMAIL_REGEX.test(email)) {
            const err = new Error('VALIDATION_ERROR: Geçerli bir e-posta adresi giriniz.');
            err.statusCode = 400;
            throw err;
        }

        if (this.findRawByEmail(email)) {
            const err = new Error('EMAIL_EXISTS: Bu e-posta adresi ile zaten kayıtlı bir kullanıcı var.');
            err.statusCode = 409;
            throw err;
        }

        const plainPassword = String(data.password || '');
        if (plainPassword.length < 6) {
            const err = new Error('VALIDATION_ERROR: Şifre en az 6 karakter olmalıdır.');
            err.statusCode = 400;
            throw err;
        }

        // Güvenlik kuralı: Herkese açık kayıt ekranından kimse kendini 'admin' yapamaz
        const requestedRole = String(data.role || 'student').trim().toLowerCase();
        if (!SELF_REGISTER_ROLES.includes(requestedRole)) {
            const err = new Error(`VALIDATION_ERROR: Kayıt sırasında yalnızca 'student' veya 'alumni' rolü seçilebilir.`);
            err.statusCode = 400;
            throw err;
        }

        const graduationYear = data.graduationYear ? Number(data.graduationYear) : null;
        if (graduationYear !== null && (Number.isNaN(graduationYear) || graduationYear < 1950 || graduationYear > 2035)) {
            const err = new Error('VALIDATION_ERROR: Mezuniyet yılı 1950 ile 2035 arasında geçerli bir yıl olmalıdır.');
            err.statusCode = 400;
            throw err;
        }

        const newUser = {
            id: nextId++,
            name: fullName,
            email,
            password_hash: hashPassword(plainPassword),
            role: requestedRole,
            email_verified: false,
            email_verify_token_hash: null,
            email_verify_expires_at: null,
            reset_token_hash: null,
            reset_token_expires_at: null,
            graduationYear,
            department: data.department ? String(data.department).trim() : 'Yönetim Bilişim Sistemleri',
            company: data.company ? String(data.company).trim() : null,
            jobTitle: data.jobTitle ? String(data.jobTitle).trim() : null,
            skills: Array.isArray(data.skills) ? data.skills : []
        };

        users.push(newUser);
        return this.sanitize(newUser);
    }

    // AUTH: E-posta doğrulama token'ı üret (rastgele, tek kullanımlık, 24 saat — DB'de sadece SHA-256 hash saklanır)
    static createEmailVerificationToken(userId) {
        const rawUser = users.find(u => u.id === Number(userId));
        if (!rawUser) return null;

        const rawToken = crypto.randomBytes(32).toString('hex');
        rawUser.email_verify_token_hash = hashActionToken(rawToken);
        rawUser.email_verify_expires_at = Date.now() + VERIFY_TOKEN_TTL_MS;
        return rawToken;
    }

    // AUTH: E-posta doğrulama token'ını tüket (tek kullanımlık)
    static verifyEmailByToken(rawToken) {
        const cleanToken = typeof rawToken === 'string' ? rawToken.trim() : '';
        if (!cleanToken) {
            const err = new Error('INVALID_VERIFY_TOKEN: Doğrulama token\'ı eksik.');
            err.statusCode = 400;
            throw err;
        }

        const tokenHash = hashActionToken(cleanToken);
        const rawUser = users.find(u => u.email_verify_token_hash === tokenHash);
        if (!rawUser) {
            const err = new Error('INVALID_VERIFY_TOKEN: Doğrulama bağlantısı geçersiz veya daha önce kullanılmış.');
            err.statusCode = 400;
            throw err;
        }

        if (!rawUser.email_verify_expires_at || Date.now() > rawUser.email_verify_expires_at) {
            rawUser.email_verify_token_hash = null;
            rawUser.email_verify_expires_at = null;
            const err = new Error('EXPIRED_VERIFY_TOKEN: Doğrulama bağlantısının süresi dolmuş (24 saat). Lütfen yeni bağlantı isteyin.');
            err.statusCode = 400;
            throw err;
        }

        rawUser.email_verified = true;
        rawUser.email_verify_token_hash = null;
        rawUser.email_verify_expires_at = null;
        return this.sanitize(rawUser);
    }

    // AUTH: Şifre sıfırlama token'ı üret (rastgele, tek kullanımlık, 1 saat — DB'de sadece SHA-256 hash saklanır)
    static createPasswordResetToken(email) {
        const rawUser = this.findRawByEmail(email);
        if (!rawUser) return null;

        const rawToken = crypto.randomBytes(32).toString('hex');
        rawUser.reset_token_hash = hashActionToken(rawToken);
        rawUser.reset_token_expires_at = Date.now() + RESET_TOKEN_TTL_MS;
        return {
            user: this.sanitize(rawUser),
            rawToken
        };
    }

    // AUTH: Şifre sıfırlama token'ının geçerli olup olmadığını kontrol et (tüketmeden)
    static findUserByValidResetToken(rawToken) {
        const cleanToken = typeof rawToken === 'string' ? rawToken.trim() : '';
        if (!cleanToken) return null;

        const tokenHash = hashActionToken(cleanToken);
        const rawUser = users.find(u => u.reset_token_hash === tokenHash);
        if (!rawUser) return null;
        if (!rawUser.reset_token_expires_at || Date.now() > rawUser.reset_token_expires_at) {
            return null;
        }
        return this.sanitize(rawUser);
    }

    // AUTH: Token ile şifreyi sıfırla (tek kullanımlık; başarılı olunca token hash silinir)
    static resetPasswordByToken(rawToken, newPassword) {
        const cleanToken = typeof rawToken === 'string' ? rawToken.trim() : '';
        if (!cleanToken) {
            const err = new Error('INVALID_RESET_TOKEN: Şifre sıfırlama bağlantısı geçersiz.');
            err.statusCode = 400;
            throw err;
        }

        const plainPassword = String(newPassword || '');
        if (plainPassword.length < 6) {
            const err = new Error('VALIDATION_ERROR: Yeni şifre en az 6 karakter olmalıdır.');
            err.statusCode = 400;
            throw err;
        }

        const tokenHash = hashActionToken(cleanToken);
        const rawUser = users.find(u => u.reset_token_hash === tokenHash);
        if (!rawUser) {
            const err = new Error('INVALID_RESET_TOKEN: Şifre sıfırlama bağlantısı geçersiz veya daha önce kullanılmış.');
            err.statusCode = 400;
            throw err;
        }

        if (!rawUser.reset_token_expires_at || Date.now() > rawUser.reset_token_expires_at) {
            rawUser.reset_token_hash = null;
            rawUser.reset_token_expires_at = null;
            const err = new Error('EXPIRED_RESET_TOKEN: Şifre sıfırlama bağlantısının süresi dolmuş (1 saat). Lütfen yeni bağlantı isteyin.');
            err.statusCode = 400;
            throw err;
        }

        rawUser.password_hash = hashPassword(plainPassword);
        rawUser.email_verified = true;
        rawUser.reset_token_hash = null;
        rawUser.reset_token_expires_at = null;
        return this.sanitize(rawUser);
    }

    // CRUD: Create (Seed ve admin/genel oluşturma uyumluluğu)
    static create(userData) {
        const validation = this.validate(userData, false);
        if (!validation.isValid) {
            throw new Error(`VALIDATION_ERROR: ${validation.error}`);
        }

        const normalizedEmail = userData.email.trim().toLowerCase();
        const { id: _ignoredId, password, password_hash: _ignoredHash, role, ...rest } = userData;
        const safeRole = role && ALLOWED_ROLES.includes(String(role).trim().toLowerCase())
            ? String(role).trim().toLowerCase()
            : 'alumni';

        const newUser = {
            ...rest,
            id: nextId++,
            role: safeRole,
            email: normalizedEmail,
            password_hash: password ? hashPassword(password) : defaultDemoHash
        };
        users.push(newUser);
        return this.sanitize(newUser);
    }

    // CRUD: Update (PUT - tam değiştirme; id ve mevcut şifre hash'i/rolü mass-assignment'tan korunur)
    static update(id, updateData) {
        const index = users.findIndex(u => u.id === Number(id));
        if (index === -1) {
            return null;
        }

        const validation = this.validate(updateData, false);
        if (!validation.isValid) {
            throw new Error(`VALIDATION_ERROR: ${validation.error}`);
        }

        const {
            id: _ignoredId,
            password,
            password_hash: _ignoredHash,
            role,
            email_verified: _ignoredVerified,
            email_verify_token_hash: _ignoredVerifyHash,
            email_verify_expires_at: _ignoredVerifyExp,
            reset_token_hash: _ignoredResetHash,
            reset_token_expires_at: _ignoredResetExp,
            ...rest
        } = updateData;
        const requestedRole = role !== undefined ? String(role).trim().toLowerCase() : null;
        if (requestedRole !== null && !ALLOWED_ROLES.includes(requestedRole)) {
            throw new Error(`VALIDATION_ERROR: Geçersiz rol '${role}'.`);
        }

        users[index] = {
            ...rest,
            id: Number(id),
            email: rest.email ? rest.email.trim().toLowerCase() : users[index].email,
            role: requestedRole || users[index].role || 'alumni',
            email_verified: users[index].email_verified !== false,
            email_verify_token_hash: users[index].email_verify_token_hash || null,
            email_verify_expires_at: users[index].email_verify_expires_at || null,
            reset_token_hash: users[index].reset_token_hash || null,
            reset_token_expires_at: users[index].reset_token_expires_at || null,
            password_hash: password ? hashPassword(password) : users[index].password_hash
        };
        return this.sanitize(users[index]);
    }

    // CRUD: Patch (Kısmi güncelleme; id, password_hash ve geçersiz rol atamasına karşı korumalı)
    static patch(id, partialData) {
        const index = users.findIndex(u => u.id === Number(id));
        if (index === -1) {
            return null;
        }

        const validation = this.validate(partialData, true);
        if (!validation.isValid) {
            throw new Error(`VALIDATION_ERROR: ${validation.error}`);
        }

        const {
            id: _ignoredId,
            password,
            password_hash: _ignoredHash,
            role,
            email_verified: _ignoredVerified,
            email_verify_token_hash: _ignoredVerifyHash,
            email_verify_expires_at: _ignoredVerifyExp,
            reset_token_hash: _ignoredResetHash,
            reset_token_expires_at: _ignoredResetExp,
            ...rest
        } = partialData;
        const requestedRole = role !== undefined ? String(role).trim().toLowerCase() : null;
        if (requestedRole !== null && !ALLOWED_ROLES.includes(requestedRole)) {
            throw new Error(`VALIDATION_ERROR: Geçersiz rol '${role}'.`);
        }

        users[index] = {
            ...users[index],
            ...rest,
            id: Number(id),
            email: rest.email ? rest.email.trim().toLowerCase() : users[index].email,
            role: requestedRole || users[index].role,
            password_hash: password ? hashPassword(password) : users[index].password_hash
        };
        return this.sanitize(users[index]);
    }

    // ADMIN: Kullanıcının rolünü güncelle (RBAC)
    static updateRole(id, newRole) {
        const normalizedRole = String(newRole || '').trim().toLowerCase();
        if (!ALLOWED_ROLES.includes(normalizedRole)) {
            const err = new Error(`VALIDATION_ERROR: Geçersiz rol '${newRole}'. Yalnızca admin, alumni veya student atanabilir.`);
            err.statusCode = 400;
            throw err;
        }

        const index = users.findIndex(u => u.id === Number(id));
        if (index === -1) {
            return null;
        }

        users[index].role = normalizedRole;
        return this.sanitize(users[index]);
    }

    // CRUD: Delete - CASCADE kuralı ile ilişkili ilanları da temizler
    static delete(id) {
        const index = users.findIndex(u => u.id === Number(id));
        if (index === -1) {
            return null;
        }
        const [deletedUser] = users.splice(index, 1);

        const JobPostingModel = require('./jobPostingModel');
        JobPostingModel.deleteByUserId(deletedUser.id);

        return this.sanitize(deletedUser);
    }
}

module.exports = UserModel;
