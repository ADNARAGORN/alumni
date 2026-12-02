// views/authViews.js — Register, Login, Logout, Verify Email, Forgot Password ve Reset Password Sayfaları (brand.md + DESIGN.md)
const { renderLayout, escapeHtml } = require('./layoutHelper');

class AuthViews {
    // 1. REGISTER PAGE (/register)
    static renderRegisterPage({
        errorMessage = null,
        successMessage = null,
        warningMessage = null,
        resendEmail = '',
        turnstileSiteKey = '',
        formData = {},
        currentUser = null
    } = {}) {
        const alertError = errorMessage
            ? `<div class="alert alert-danger"><strong>Hata:</strong> ${escapeHtml(errorMessage)}</div>`
            : '';

        const resendFormHtml = resendEmail
            ? `
                <form action="/resend-verification" method="POST" style="margin-top:12px; display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                    <input type="hidden" name="email" value="${escapeHtml(resendEmail)}">
                    <button type="submit" class="btn btn-gold btn-sm">Doğrulama Linkini Tekrar Gönder &rarr;</button>
                    <a href="/login" class="btn btn-outline btn-sm">Giriş Sayfası</a>
                </form>
            `
            : '';

        const alertSuccess = successMessage
            ? `
                <div class="alert alert-success">
                    <div>${escapeHtml(successMessage)}</div>
                    ${resendFormHtml || '<div style="margin-top:8px;"><a href="/login" style="text-decoration:underline; font-weight:700;">Şimdi Giriş Yap &rarr;</a></div>'}
                </div>
            `
            : '';

        const alertWarning = warningMessage
            ? `
                <div class="alert alert-danger" style="border-left:4px solid var(--color-gold); background:#FEF9EC; color:var(--color-navy);">
                    <strong>Uyarı (Dış E-posta Servisi):</strong> ${escapeHtml(warningMessage)}
                    ${resendFormHtml}
                </div>
            `
            : '';

        const selectedRole = formData.role || 'student';

        const bodyHtml = `
            <div class="focused-wrap" style="max-width:720px;">
                <div class="focused-card">
                    <span class="kicker">Kimlik &amp; Hesap Oluşturma</span>
                    <h1>Alumni Ağına Katılın</h1>
                    <p style="font-family:var(--font-editorial); font-size:18px; color:var(--color-muted); margin:0 0 24px 0;">
                        Mezun veya öğrenci hesabınızı oluşturun. Kayıt sonrasında e-posta adresinize tek kullanımlık doğrulama bağlantısı gönderilir.
                    </p>

                    ${alertError}
                    ${alertSuccess}
                    ${alertWarning}

                    <form action="/register" method="POST">
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px;">
                            <div class="form-group">
                                <label for="firstName">Ad *</label>
                                <input type="text" id="firstName" name="firstName" value="${escapeHtml(formData.firstName || '')}" placeholder="Örn: Deniz" required>
                            </div>
                            <div class="form-group">
                                <label for="lastName">Soyad *</label>
                                <input type="text" id="lastName" name="lastName" value="${escapeHtml(formData.lastName || '')}" placeholder="Örn: Karaca" required>
                            </div>
                        </div>

                        <div class="form-group">
                            <label for="email">E-posta Adresi *</label>
                            <input type="email" id="email" name="email" value="${escapeHtml(formData.email || '')}" placeholder="Örn: deniz.karaca@ogr.iu.edu.tr" required>
                        </div>

                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px;">
                            <div class="form-group">
                                <label for="password">Şifre * (En az 6 karakter)</label>
                                <input type="password" id="password" name="password" minlength="6" placeholder="••••••••" required>
                            </div>
                            <div class="form-group">
                                <label for="confirmPassword">Şifre Tekrar *</label>
                                <input type="password" id="confirmPassword" name="confirmPassword" minlength="6" placeholder="••••••••" required>
                            </div>
                        </div>

                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px;">
                            <div class="form-group">
                                <label for="role">Hesap Rolü *</label>
                                <select id="role" name="role" required>
                                    <option value="student" ${selectedRole === 'student' ? 'selected' : ''}>Öğrenci (Student)</option>
                                    <option value="alumni" ${selectedRole === 'alumni' ? 'selected' : ''}>Mezun (Alumni)</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label for="graduationYear">Mezuniyet Yılı (veya Beklenen)</label>
                                <input type="number" id="graduationYear" name="graduationYear" min="1950" max="2035" value="${escapeHtml(formData.graduationYear || '2026')}">
                            </div>
                        </div>

                        <div class="form-group">
                            <label for="department">Bölüm *</label>
                            <input type="text" id="department" name="department" value="${escapeHtml(formData.department || 'Yönetim Bilişim Sistemleri')}" required>
                        </div>

                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px;">
                            <div class="form-group">
                                <label for="company">Şirket (Opsiyonel)</label>
                                <input type="text" id="company" name="company" value="${escapeHtml(formData.company || '')}" placeholder="Örn: Trendyol">
                            </div>
                            <div class="form-group">
                                <label for="jobTitle">Unvan / Pozisyon (Opsiyonel)</label>
                                <input type="text" id="jobTitle" name="jobTitle" value="${escapeHtml(formData.jobTitle || '')}" placeholder="Örn: Software Developer">
                            </div>
                        </div>

                        ${turnstileSiteKey ? `
                        <div class="form-group" style="margin-top:16px;">
                            <label>Bot Koruması (Cloudflare Turnstile) *</label>
                            <div class="cf-turnstile" data-sitekey="${escapeHtml(turnstileSiteKey)}" data-theme="light"></div>
                            <script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
                        </div>
                        ` : ''}

                        <div class="btn-group">
                            <a href="/login" class="btn btn-outline">Giriş Sayfası</a>
                            <button type="submit" class="btn btn-primary" style="flex:1;">Hesabı Oluştur (Kayıt Ol) &rarr;</button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        return renderLayout({
            title: 'Kayıt Ol',
            activePath: '/register',
            bodyHtml,
            currentUser
        });
    }

    // 2. LOGIN PAGE (/login)
    static renderLoginPage({
        errorMessage = null,
        successMessage = null,
        email = '',
        nextPath = '',
        unverifiedEmail = '',
        currentUser = null
    } = {}) {
        const resendFromLogin = unverifiedEmail
            ? `
                <form action="/resend-verification" method="POST" style="margin-top:10px;">
                    <input type="hidden" name="email" value="${escapeHtml(unverifiedEmail)}">
                    <button type="submit" class="btn btn-gold btn-sm">Doğrulama Linkini Tekrar Gönder &rarr;</button>
                </form>
            `
            : '';

        const alertError = errorMessage
            ? `<div class="alert alert-danger"><strong>Giriş Başarısız:</strong> ${escapeHtml(errorMessage)}${resendFromLogin}</div>`
            : '';
        const alertSuccess = successMessage
            ? `<div class="alert alert-success">${escapeHtml(successMessage)}</div>`
            : '';
        const hiddenNextInput = nextPath
            ? `<input type="hidden" name="next" value="${escapeHtml(nextPath)}">`
            : '';

        const activeSessionBanner = currentUser ? `
            <div class="alert alert-success" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
                <div>
                    <strong>Oturum Açık:</strong> ${escapeHtml(currentUser.name)}
                    <span class="tag-square tag-navy" style="margin-left:6px;">${escapeHtml(currentUser.role)}</span>
                </div>
                <div class="action-row">
                    <a href="/profile" class="btn btn-primary btn-sm">Profilim &rarr;</a>
                    ${currentUser.role === 'admin' ? '<a href="/admin" class="btn btn-gold btn-sm">Admin Paneli Aç &rarr;</a>' : ''}
                    <form action="/logout" method="POST" style="display:inline;">
                        <button type="submit" class="btn btn-danger btn-sm">Çıkış Yap</button>
                    </form>
                </div>
            </div>
        ` : '';

        const bodyHtml = `
            <div class="focused-wrap" style="max-width:560px;">
                <div class="focused-card">
                    <span class="kicker">Authentication · Oturum Aç</span>
                    <h1>Hesabınıza Giriş Yapın</h1>
                    <p style="font-family:var(--font-editorial); font-size:18px; color:var(--color-muted); margin:0 0 24px 0;">
                        Kayıtlı e-posta adresiniz ve şifrenizle giriş yaparak JWT oturumunuzu başlatın.
                    </p>

                    ${activeSessionBanner}
                    ${alertError}
                    ${alertSuccess}

                    <form action="/login" method="POST">
                        ${hiddenNextInput}
                        <div class="form-group">
                            <label for="email">E-posta Adresi *</label>
                            <input type="email" id="email" name="email" value="${escapeHtml(email)}" placeholder="Örn: adnan@example.com" required>
                        </div>

                        <div class="form-group">
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                                <label for="password" style="margin-bottom:0;">Şifre *</label>
                                <a href="/forgot-password" style="font-size:12px; color:var(--color-gold-nav); font-weight:700; text-transform:uppercase; letter-spacing:0.06em;">Şifremi Unuttum?</a>
                            </div>
                            <input type="password" id="password" name="password" placeholder="••••••••" required>
                        </div>

                        <div class="btn-group">
                            <button type="submit" class="btn btn-primary btn-block">Giriş Yap &rarr;</button>
                        </div>
                    </form>

                    <div style="margin-top:24px; padding-top:20px; border-top:1px solid var(--color-border); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; font-size:13px;">
                        <span class="td-muted">Henüz hesabınız yok mu?</span>
                        <a href="/register" style="color:var(--color-gold-nav); font-weight:700; text-transform:uppercase; letter-spacing:0.06em;">Yeni Kayıt Oluştur &rarr;</a>
                    </div>

                    <div style="margin-top:20px; padding:14px 16px; background:var(--color-ivory); border:1px solid var(--color-border); font-size:12px; color:var(--color-muted);">
                        <strong style="color:var(--color-navy); display:block; margin-bottom:6px; text-transform:uppercase; letter-spacing:0.06em;">Test Hesapları (Şifre: <code>123456</code>)</strong>
                        <div>• Admin: <code>adnan@example.com</code></div>
                        <div>• Mezun (Alumni): <code>cagri@example.com</code></div>
                    </div>
                </div>
            </div>
        `;

        return renderLayout({
            title: 'Giriş Yap',
            activePath: '/login',
            bodyHtml,
            currentUser
        });
    }

    // 3. LOGOUT PAGE (/logout)
    static renderLogoutPage({ userName = null } = {}) {
        const greeting = userName
            ? `Görüşmek üzere ${escapeHtml(userName)}! Oturumunuz güvenle kapatıldı ve token iptal edildi.`
            : 'Oturumunuz güvenle kapatıldı ve tarayıcı çerezi temizlendi.';

        const bodyHtml = `
            <div class="focused-wrap" style="max-width:540px;">
                <div class="focused-card" style="text-align:center;">
                    <span class="kicker">Authentication · Çıkış Yapıldı</span>
                    <h1>Oturumunuz Sonlandırıldı</h1>
                    <p style="font-family:var(--font-editorial); font-size:18px; color:var(--color-muted); margin:0 0 28px 0;">
                        ${greeting}
                    </p>
                    <div class="btn-group" style="justify-content:center;">
                        <a href="/login" class="btn btn-primary btn-sm">Tekrar Giriş Yap</a>
                        <a href="/" class="btn btn-outline btn-sm">&larr; Ana Sayfaya Dön</a>
                    </div>
                </div>
            </div>
        `;

        return renderLayout({
            title: 'Çıkış Yapıldı',
            activePath: '/logout',
            bodyHtml,
            currentUser: null
        });
    }

    // 4. VERIFY EMAIL PAGE (/verify-email?token=...)
    static renderVerifyEmailPage({ success = false, message = '', user = null, currentUser = null } = {}) {
        const alertBox = success
            ? `<div class="alert alert-success"><strong>Doğrulama Başarılı:</strong> ${escapeHtml(message)}</div>`
            : `<div class="alert alert-danger"><strong>Doğrulama Başarısız:</strong> ${escapeHtml(message)}</div>`;

        const resendSection = !success
            ? `
                <form action="/resend-verification" method="POST" style="margin-top:20px; text-align:left; padding-top:20px; border-top:1px solid var(--color-border);">
                    <div class="form-group">
                        <label for="resend-email">Yeni doğrulama bağlantısı için e-posta adresiniz</label>
                        <input type="email" id="resend-email" name="email" placeholder="Örn: deniz.karaca@ogr.iu.edu.tr" required>
                    </div>
                    <button type="submit" class="btn btn-gold btn-block">Yeni Doğrulama Linki Gönder &rarr;</button>
                </form>
            `
            : '';

        const bodyHtml = `
            <div class="focused-wrap" style="max-width:560px;">
                <div class="focused-card" style="text-align:center;">
                    <span class="kicker">Prove Your Email · E-posta Doğrulama</span>
                    <h1>${success ? 'E-posta Adresiniz Doğrulandı' : 'Doğrulama Tamamlanamadı'}</h1>
                    ${user ? `<p class="td-muted" style="margin:0 0 18px 0;">${escapeHtml(user.name)} (${escapeHtml(user.email)})</p>` : ''}
                    ${alertBox}
                    <div class="btn-group" style="justify-content:center; margin-top:20px;">
                        <a href="/login" class="btn btn-primary btn-sm">Giriş Yap &rarr;</a>
                        <a href="/" class="btn btn-outline btn-sm">&larr; Ana Sayfa</a>
                    </div>
                    ${resendSection}
                </div>
            </div>
        `;

        return renderLayout({
            title: 'E-posta Doğrulama',
            activePath: '/verify-email',
            bodyHtml,
            currentUser
        });
    }

    // 5. FORGOT PASSWORD PAGE (/forgot-password)
    static renderForgotPasswordPage({
        errorMessage = null,
        successMessage = null,
        warningMessage = null,
        turnstileSiteKey = '',
        email = '',
        currentUser = null
    } = {}) {
        const alertError = errorMessage
            ? `<div class="alert alert-danger"><strong>Hata:</strong> ${escapeHtml(errorMessage)}</div>`
            : '';
        const alertSuccess = successMessage
            ? `<div class="alert alert-success">${escapeHtml(successMessage)}</div>`
            : '';
        const alertWarning = warningMessage
            ? `<div class="alert alert-danger" style="border-left:4px solid var(--color-gold); background:#FEF9EC; color:var(--color-navy);"><strong>E-posta Gönderilemedi:</strong> ${escapeHtml(warningMessage)}</div>`
            : '';

        const bodyHtml = `
            <div class="focused-wrap" style="max-width:560px;">
                <div class="focused-card">
                    <span class="kicker">Password Recovery · Şifre Sıfırlama</span>
                    <h1>Şifrenizi mi Unuttunuz?</h1>
                    <p style="font-family:var(--font-editorial); font-size:18px; color:var(--color-muted); margin:0 0 24px 0;">
                        Kayıtlı e-posta adresinizi girin; 1 saat geçerli, tek kullanımlık şifre sıfırlama bağlantısını gelen kutunuza gönderelim.
                    </p>

                    ${alertError}
                    ${alertSuccess}
                    ${alertWarning}

                    <form action="/forgot-password" method="POST">
                        <div class="form-group">
                            <label for="fp-email">E-posta Adresiniz *</label>
                            <input type="email" id="fp-email" name="email" value="${escapeHtml(email)}" placeholder="Örn: cagri@example.com" required>
                        </div>
                        ${turnstileSiteKey ? `
                        <div class="form-group">
                            <label>Bot Koruması (Cloudflare Turnstile) *</label>
                            <div class="cf-turnstile" data-sitekey="${escapeHtml(turnstileSiteKey)}" data-theme="light"></div>
                            <script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
                        </div>
                        ` : ''}
                        <div class="btn-group">
                            <a href="/login" class="btn btn-outline">&larr; Girişe Dön</a>
                            <button type="submit" class="btn btn-primary" style="flex:1;">Sıfırlama Linki Gönder &rarr;</button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        return renderLayout({
            title: 'Şifremi Unuttum',
            activePath: '/forgot-password',
            bodyHtml,
            currentUser
        });
    }

    // 6. RESET PASSWORD PAGE (/reset-password?token=...)
    static renderResetPasswordPage({
        token = '',
        tokenValid = true,
        errorMessage = null,
        successMessage = null,
        currentUser = null
    } = {}) {
        const alertError = errorMessage
            ? `<div class="alert alert-danger"><strong>Hata:</strong> ${escapeHtml(errorMessage)}</div>`
            : '';
        const alertSuccess = successMessage
            ? `<div class="alert alert-success">${escapeHtml(successMessage)} <a href="/login" style="text-decoration:underline; font-weight:700; margin-left:6px;">Şimdi Giriş Yap &rarr;</a></div>`
            : '';

        const formHtml = (tokenValid && !successMessage)
            ? `
                <form action="/reset-password" method="POST">
                    <input type="hidden" name="token" value="${escapeHtml(token)}">
                    <div class="form-group">
                        <label for="rp-password">Yeni Şifre * (En az 6 karakter)</label>
                        <input type="password" id="rp-password" name="password" minlength="6" placeholder="••••••••" required>
                    </div>
                    <div class="form-group">
                        <label for="rp-confirm">Yeni Şifre Tekrar *</label>
                        <input type="password" id="rp-confirm" name="confirmPassword" minlength="6" placeholder="••••••••" required>
                    </div>
                    <button type="submit" class="btn btn-primary btn-block">Yeni Şifremi Kaydet &rarr;</button>
                </form>
            `
            : `
                <div class="btn-group" style="margin-top:20px;">
                    <a href="/login" class="btn btn-primary btn-sm">Giriş Sayfası &rarr;</a>
                    <a href="/forgot-password" class="btn btn-outline btn-sm">Yeni Sıfırlama Linki İste</a>
                </div>
            `;

        const bodyHtml = `
            <div class="focused-wrap" style="max-width:560px;">
                <div class="focused-card">
                    <span class="kicker">Password Recovery · Yeni Şifre</span>
                    <h1>Yeni Şifrenizi Belirleyin</h1>
                    <p style="font-family:var(--font-editorial); font-size:18px; color:var(--color-muted); margin:0 0 24px 0;">
                        Güvenliğiniz için en az 6 karakterli yeni bir şifre belirleyin. Bu bağlantı tek kullanımlıktır.
                    </p>

                    ${alertError}
                    ${alertSuccess}
                    ${formHtml}
                </div>
            </div>
        `;

        return renderLayout({
            title: 'Şifre Sıfırla',
            activePath: '/reset-password',
            bodyHtml,
            currentUser
        });
    }
}

module.exports = AuthViews;
