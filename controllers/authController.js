// controllers/authController.js — Register, Email Verification, Login, Logout, Forgot/Reset Password & Current User Controller
const UserModel = require('../models/userModel');
const AuthViews = require('../views/authViews');
const { getNavItemsForUser } = require('../utils/navigationHelper');
const { sendMail, renderBrandedEmail } = require('../services/mailService');
const captchaService = require('../services/captchaService');
const {
    signToken,
    revokeToken,
    extractToken,
    setAuthCookie,
    clearAuthCookie
} = require('../utils/tokenHelper');

function getAppBaseUrl(req) {
    if (process.env.APP_URL && process.env.APP_URL.trim()) {
        return process.env.APP_URL.trim().replace(/\/$/, '');
    }
    const host = (req && req.headers && req.headers.host) ? req.headers.host : 'localhost:3000';
    return `http://${host}`;
}

async function sendVerificationEmailForUser(user, rawToken, req) {
    const verifyUrl = `${getAppBaseUrl(req)}/verify-email?token=${encodeURIComponent(rawToken)}`;
    const subject = 'Alumni Tracking System · E-posta Adresinizi Doğrulayın';
    const text = `Merhaba ${user.name},\n\nAlumni Tracking System hesabınızı doğrulamak için aşağıdaki bağlantıya tıklayın (24 saat geçerlidir, tek kullanımlıktır):\n${verifyUrl}\n\nEğer bu kaydı siz yapmadıysanız bu e-postayı dikkate almayabilirsiniz.`;
    const html = renderBrandedEmail({
        kicker: 'Prove Your Email · E-posta Doğrulama',
        heading: `Hoş Geldiniz, ${user.name}!`,
        message: 'Hesabınız başarıyla oluşturuldu. Giriş yapabilmek için lütfen aşağıdaki butona tıklayarak e-posta adresinizi doğrulayın.\n\nBu bağlantı rastgele üretilmiştir, tek kullanımlıktır ve 24 saat boyunca geçerlidir.',
        buttonText: 'E-posta Adresimi Doğrula',
        buttonUrl: verifyUrl
    });

    return sendMail(user.email, subject, text, html);
}

async function sendPasswordResetEmailForUser(user, rawToken, req) {
    const resetUrl = `${getAppBaseUrl(req)}/reset-password?token=${encodeURIComponent(rawToken)}`;
    const subject = 'Alumni Tracking System · Şifre Sıfırlama Talebi';
    const text = `Merhaba ${user.name},\n\nŞifrenizi sıfırlamak için aşağıdaki bağlantıya tıklayın (1 saat geçerlidir, tek kullanımlıktır):\n${resetUrl}\n\nBu talebi siz oluşturmadıysanız şifreniz değişmeden güvende kalır.`;
    const html = renderBrandedEmail({
        kicker: 'Password Recovery · Şifre Sıfırlama',
        heading: 'Şifrenizi Sıfırlayın',
        message: `Merhaba ${user.name},\n\nHesabınız için şifre sıfırlama talebi aldık. Yeni şifrenizi belirlemek için aşağıdaki butona tıklayın.\n\nGüvenliğiniz için bu bağlantı tek kullanımlıktır ve 1 saat içinde geçerliliğini yitirir.`,
        buttonText: 'Yeni Şifre Belirle',
        buttonUrl: resetUrl
    });

    return sendMail(user.email, subject, text, html);
}

class AuthController {
    // ================= WEB: REGISTER =================
    static renderRegisterPage(req, res) {
        const html = AuthViews.renderRegisterPage({
            errorMessage: req.query ? req.query.error : null,
            successMessage: req.query ? req.query.success : null,
            warningMessage: req.query ? req.query.warning : null,
            resendEmail: req.query ? (req.query.resendEmail || '') : '',
            turnstileSiteKey: captchaService.getSiteKey(),
            currentUser: req.user || null
        });
        return res.status(200).send(html);
    }

    static async registerWeb(req, res, next) {
        const {
            firstName, lastName, name, email, password, confirmPassword,
            role, department, graduationYear, company, jobTitle
        } = req.body || {};

        const preservedForm = { firstName, lastName, email, role, department, graduationYear, company, jobTitle };
        const turnstileSiteKey = captchaService.getSiteKey();

        try {
            // 0. Bot Koruması (Cloudflare Turnstile — "the browser shows the box, the server decides")
            if (captchaService.isCaptchaConfigured()) {
                const captchaToken = req.body ? req.body['cf-turnstile-response'] : '';
                const captchaCheck = await captchaService.verify(captchaToken, req.ip);
                if (!captchaCheck.ok) {
                    const html = AuthViews.renderRegisterPage({
                        errorMessage: captchaCheck.reason,
                        formData: preservedForm,
                        turnstileSiteKey,
                        currentUser: req.user || null
                    });
                    return res.status(400).send(html);
                }
            }

            if (confirmPassword !== undefined && password !== confirmPassword) {
                const html = AuthViews.renderRegisterPage({
                    errorMessage: 'Girilen şifreler birbiriyle uyuşmuyor.',
                    formData: preservedForm,
                    turnstileSiteKey,
                    currentUser: req.user || null
                });
                return res.status(400).send(html);
            }

            // 1. Kullanıcıyı kaydet (dış mail servisi çökse bile hesap kaybolmaz!)
            const newUser = UserModel.register({
                firstName, lastName, name, email, password,
                role, department, graduationYear, company, jobTitle
            });

            // 2. Rastgele, tek kullanımlık, 24 saatlik token üret (DB'de sadece hash saklanır)
            const rawToken = UserModel.createEmailVerificationToken(newUser.id);

            // 3. Doğrulama e-postasını gönder (5s timeout + graceful degradation)
            try {
                await sendVerificationEmailForUser(newUser, rawToken, req);
                const html = AuthViews.renderRegisterPage({
                    successMessage: `Hoş geldiniz ${newUser.name}! (${newUser.role}) hesabınız oluşturuldu. Doğrulama bağlantısı ${newUser.email} adresine gönderildi — gelen kutunuzdaki linke tıkladıktan sonra giriş yapabilirsiniz.`,
                    resendEmail: newUser.email,
                    turnstileSiteKey,
                    currentUser: req.user || null
                });
                return res.status(201).send(html);
            } catch (mailErr) {
                const html = AuthViews.renderRegisterPage({
                    warningMessage: `Hesabınız (${newUser.email}) güvenle kaydedildi ancak doğrulama bağlantısı şu an gönderilemedi (${mailErr.message}). Aşağıdaki butonla tekrar deneyebilirsiniz.`,
                    resendEmail: newUser.email,
                    turnstileSiteKey,
                    currentUser: req.user || null
                });
                return res.status(201).send(html);
            }
        } catch (error) {
            if (error.statusCode === 400 || error.statusCode === 409) {
                const cleanMessage = error.message.replace(/^(VALIDATION_ERROR|EMAIL_EXISTS):\s*/, '');
                const html = AuthViews.renderRegisterPage({
                    errorMessage: cleanMessage,
                    formData: preservedForm,
                    turnstileSiteKey,
                    currentUser: req.user || null
                });
                return res.status(error.statusCode).send(html);
            }
            return next(error);
        }
    }

    // ================= WEB: VERIFY EMAIL & RESEND =================
    static verifyEmailWeb(req, res) {
        const token = req.query ? req.query.token : '';
        try {
            const verifiedUser = UserModel.verifyEmailByToken(token);
            const html = AuthViews.renderVerifyEmailPage({
                success: true,
                message: 'E-posta adresiniz başarıyla doğrulandı! Artık hesabınızla giriş yapabilirsiniz.',
                user: verifiedUser,
                currentUser: req.user || null
            });
            return res.status(200).send(html);
        } catch (error) {
            const cleanMessage = error.message.replace(/^(INVALID_VERIFY_TOKEN|EXPIRED_VERIFY_TOKEN):\s*/, '');
            const html = AuthViews.renderVerifyEmailPage({
                success: false,
                message: cleanMessage,
                currentUser: req.user || null
            });
            return res.status(400).send(html);
        }
    }

    static async resendVerificationWeb(req, res) {
        const email = req.body && req.body.email ? String(req.body.email).trim().toLowerCase() : '';
        if (!email) {
            return res.redirect('/register?error=' + encodeURIComponent('Lütfen geçerli bir e-posta adresi girin.'));
        }

        const rawUser = UserModel.findRawByEmail(email);
        if (!rawUser) {
            // User enumeration önlemi: kayıtlı olmasa da genel bilgi mesajı dön
            return res.redirect('/register?success=' + encodeURIComponent('Eğer bu e-posta sistemde doğrulanmamış olarak kayıtlıysa, yeni doğrulama bağlantısı gönderildi.'));
        }

        if (rawUser.email_verified !== false) {
            return res.redirect('/login?success=' + encodeURIComponent('Bu e-posta adresi zaten doğrulanmış. Doğrudan giriş yapabilirsiniz.'));
        }

        const rawToken = UserModel.createEmailVerificationToken(rawUser.id);
        try {
            await sendVerificationEmailForUser(UserModel.sanitize(rawUser), rawToken, req);
            return res.redirect(
                '/register?success=' + encodeURIComponent(`Yeni doğrulama bağlantısı ${rawUser.email} adresine gönderildi!`) +
                '&resendEmail=' + encodeURIComponent(rawUser.email)
            );
        } catch (mailErr) {
            return res.redirect(
                '/register?warning=' + encodeURIComponent(`Doğrulama bağlantısı tekrar gönderilemedi (${mailErr.message}). Lütfen biraz sonra yeniden deneyin.`) +
                '&resendEmail=' + encodeURIComponent(rawUser.email)
            );
        }
    }

    // ================= WEB: FORGOT & RESET PASSWORD =================
    static renderForgotPasswordPage(req, res) {
        const html = AuthViews.renderForgotPasswordPage({
            errorMessage: req.query ? req.query.error : null,
            successMessage: req.query ? req.query.success : null,
            warningMessage: req.query ? req.query.warning : null,
            turnstileSiteKey: captchaService.getSiteKey(),
            currentUser: req.user || null
        });
        return res.status(200).send(html);
    }

    static async forgotPasswordWeb(req, res) {
        const email = req.body && req.body.email ? String(req.body.email).trim().toLowerCase() : '';
        const turnstileSiteKey = captchaService.getSiteKey();

        if (captchaService.isCaptchaConfigured()) {
            const captchaToken = req.body ? req.body['cf-turnstile-response'] : '';
            const captchaCheck = await captchaService.verify(captchaToken, req.ip);
            if (!captchaCheck.ok) {
                const html = AuthViews.renderForgotPasswordPage({
                    errorMessage: captchaCheck.reason,
                    email,
                    turnstileSiteKey,
                    currentUser: req.user || null
                });
                return res.status(400).send(html);
            }
        }

        if (!email) {
            const html = AuthViews.renderForgotPasswordPage({
                errorMessage: 'Lütfen e-posta adresinizi girin.',
                turnstileSiteKey,
                currentUser: req.user || null
            });
            return res.status(400).send(html);
        }

        const resetInfo = UserModel.createPasswordResetToken(email);
        if (!resetInfo) {
            // Anti user-enumeration: kayıtlı olmayan e-postada da aynı genel başarı mesajı
            const html = AuthViews.renderForgotPasswordPage({
                successMessage: 'Eğer bu e-posta adresi sistemde kayıtlıysa, şifre sıfırlama bağlantısı gelen kutunuza gönderildi.',
                email,
                turnstileSiteKey,
                currentUser: req.user || null
            });
            return res.status(200).send(html);
        }

        try {
            await sendPasswordResetEmailForUser(resetInfo.user, resetInfo.rawToken, req);
            const html = AuthViews.renderForgotPasswordPage({
                successMessage: 'Eğer bu e-posta adresi sistemde kayıtlıysa, şifre sıfırlama bağlantısı gelen kutunuza gönderildi.',
                email,
                turnstileSiteKey,
                currentUser: req.user || null
            });
            return res.status(200).send(html);
        } catch (mailErr) {
            const html = AuthViews.renderForgotPasswordPage({
                warningMessage: `Şifre sıfırlama e-postası şu an gönderilemedi (${mailErr.message}). Lütfen tekrar deneyin.`,
                email,
                turnstileSiteKey,
                currentUser: req.user || null
            });
            return res.status(503).send(html);
        }
    }

    static renderResetPasswordPage(req, res) {
        const token = req.query ? String(req.query.token || '').trim() : '';
        const validUser = UserModel.findUserByValidResetToken(token);

        if (!validUser) {
            const html = AuthViews.renderResetPasswordPage({
                token: '',
                tokenValid: false,
                errorMessage: 'Şifre sıfırlama bağlantısı geçersiz, daha önce kullanılmış veya süresi (1 saat) dolmuş.',
                currentUser: req.user || null
            });
            return res.status(400).send(html);
        }

        const html = AuthViews.renderResetPasswordPage({
            token,
            tokenValid: true,
            currentUser: req.user || null
        });
        return res.status(200).send(html);
    }

    static resetPasswordWeb(req, res, next) {
        const { token, password, confirmPassword } = req.body || {};

        if (confirmPassword !== undefined && password !== confirmPassword) {
            const html = AuthViews.renderResetPasswordPage({
                token: token || '',
                tokenValid: Boolean(UserModel.findUserByValidResetToken(token)),
                errorMessage: 'Girilen yeni şifreler birbiriyle uyuşmuyor.',
                currentUser: req.user || null
            });
            return res.status(400).send(html);
        }

        try {
            UserModel.resetPasswordByToken(token, password);
            const html = AuthViews.renderResetPasswordPage({
                token: '',
                tokenValid: false,
                successMessage: 'Şifreniz başarıyla güncellendi! Artık yeni şifrenizle giriş yapabilirsiniz.',
                currentUser: req.user || null
            });
            return res.status(200).send(html);
        } catch (error) {
            if (error.statusCode === 400) {
                const cleanMessage = error.message.replace(/^(VALIDATION_ERROR|INVALID_RESET_TOKEN|EXPIRED_RESET_TOKEN):\s*/, '');
                const html = AuthViews.renderResetPasswordPage({
                    token: token || '',
                    tokenValid: Boolean(UserModel.findUserByValidResetToken(token)),
                    errorMessage: cleanMessage,
                    currentUser: req.user || null
                });
                return res.status(400).send(html);
            }
            return next(error);
        }
    }

    // ================= WEB: LOGIN =================
    static renderLoginPage(req, res) {
        const nextPath = (req.query && typeof req.query.next === 'string' && req.query.next.startsWith('/') && !req.query.next.startsWith('//'))
            ? req.query.next
            : '';

        const html = AuthViews.renderLoginPage({
            errorMessage: req.query ? req.query.error : null,
            successMessage: req.query ? req.query.success : null,
            nextPath,
            currentUser: req.user || null
        });
        return res.status(200).send(html);
    }

    static loginWeb(req, res, next) {
        const { email, password, next: nextPath } = req.body || {};
        const safeNext = (typeof nextPath === 'string' && nextPath.startsWith('/') && !nextPath.startsWith('//'))
            ? nextPath
            : '';

        try {
            const user = UserModel.authenticate(email, password);
            const token = signToken({ id: user.id, email: user.email, role: user.role });
            setAuthCookie(res, token);

            if (safeNext) {
                return res.redirect(safeNext);
            }

            return res.redirect('/login?success=' + encodeURIComponent(`Hoş geldiniz ${user.name}! (${user.role}) olarak giriş yaptınız.`));
        } catch (error) {
            if (error.statusCode === 400 || error.statusCode === 401 || error.statusCode === 403) {
                const cleanMessage = error.message.replace(/^(VALIDATION_ERROR|INVALID_CREDENTIALS|EMAIL_NOT_VERIFIED):\s*/, '');
                const html = AuthViews.renderLoginPage({
                    errorMessage: cleanMessage,
                    email: email || '',
                    nextPath: safeNext,
                    unverifiedEmail: error.code === 'EMAIL_NOT_VERIFIED' ? (error.email || email || '') : '',
                    currentUser: null
                });
                return res.status(error.statusCode).send(html);
            }
            return next(error);
        }
    }

    // ================= WEB: LOGOUT =================
    static logoutWeb(req, res) {
        const previousName = req.user ? req.user.name : null;
        const token = extractToken(req);
        if (token) {
            revokeToken(token);
        }
        clearAuthCookie(res);

        const html = AuthViews.renderLogoutPage({ userName: previousName });
        return res.status(200).send(html);
    }

    // ================= API: REGISTER =================
    static async registerApi(req, res, next) {
        try {
            const newUser = UserModel.register(req.body || {});
            const rawToken = UserModel.createEmailVerificationToken(newUser.id);

            let mailSent = false;
            let mailError = null;
            try {
                await sendVerificationEmailForUser(newUser, rawToken, req);
                mailSent = true;
            } catch (err) {
                mailError = err.message;
            }

            return res.status(201).json({
                message: mailSent
                    ? 'Kullanıcı kaydı oluşturuldu ve doğrulama e-postası gönderildi!'
                    : 'Kullanıcı kaydı oluşturuldu ancak doğrulama e-postası gönderilemedi. Tekrar göndermek için /api/auth/resend-verification kullanın.',
                mailSent,
                ...(mailError ? { mailError } : {}),
                user: newUser
            });
        } catch (error) {
            if (error.statusCode === 400 || error.statusCode === 409) {
                return res.status(error.statusCode).json({
                    status: error.statusCode,
                    error: error.statusCode === 409 ? 'Conflict' : 'Bad Request',
                    reason: error.message.replace(/^(VALIDATION_ERROR|EMAIL_EXISTS):\s*/, '')
                });
            }
            return next(error);
        }
    }

    // ================= API: VERIFY EMAIL & RESEND =================
    static verifyEmailApi(req, res) {
        const token = (req.query && req.query.token) || (req.body && req.body.token) || '';
        try {
            const verifiedUser = UserModel.verifyEmailByToken(token);
            return res.status(200).json({
                message: 'E-posta adresiniz başarıyla doğrulandı! Artık giriş yapabilirsiniz.',
                user: verifiedUser
            });
        } catch (error) {
            return res.status(400).json({
                status: 400,
                error: 'Bad Request',
                reason: error.message.replace(/^(INVALID_VERIFY_TOKEN|EXPIRED_VERIFY_TOKEN):\s*/, '')
            });
        }
    }

    static async resendVerificationApi(req, res) {
        const email = req.body && req.body.email ? String(req.body.email).trim().toLowerCase() : '';
        if (!email) {
            return res.status(400).json({ status: 400, error: 'Bad Request', reason: 'E-posta adresi zorunludur.' });
        }

        const rawUser = UserModel.findRawByEmail(email);
        if (!rawUser || rawUser.email_verified !== false) {
            return res.status(200).json({
                message: 'Eğer bu e-posta doğrulanmamış bir hesaba aitse yeni doğrulama bağlantısı gönderildi.'
            });
        }

        const rawToken = UserModel.createEmailVerificationToken(rawUser.id);
        try {
            await sendVerificationEmailForUser(UserModel.sanitize(rawUser), rawToken, req);
            return res.status(200).json({
                message: 'Yeni doğrulama e-postası gönderildi!',
                mailSent: true
            });
        } catch (mailErr) {
            return res.status(503).json({
                status: 503,
                error: 'Service Unavailable',
                reason: `Doğrulama e-postası gönderilemedi: ${mailErr.message}`
            });
        }
    }

    // ================= API: FORGOT & RESET PASSWORD =================
    static async forgotPasswordApi(req, res) {
        const email = req.body && req.body.email ? String(req.body.email).trim().toLowerCase() : '';
        if (!email) {
            return res.status(400).json({ status: 400, error: 'Bad Request', reason: 'E-posta adresi zorunludur.' });
        }

        const resetInfo = UserModel.createPasswordResetToken(email);
        if (!resetInfo) {
            return res.status(200).json({
                message: 'Eğer bu e-posta adresi sistemde kayıtlıysa şifre sıfırlama bağlantısı gönderildi.'
            });
        }

        try {
            await sendPasswordResetEmailForUser(resetInfo.user, resetInfo.rawToken, req);
            return res.status(200).json({
                message: 'Eğer bu e-posta adresi sistemde kayıtlıysa şifre sıfırlama bağlantısı gönderildi.',
                mailSent: true
            });
        } catch (mailErr) {
            return res.status(503).json({
                status: 503,
                error: 'Service Unavailable',
                reason: `Şifre sıfırlama e-postası gönderilemedi: ${mailErr.message}`
            });
        }
    }

    static resetPasswordApi(req, res) {
        const { token, password, confirmPassword } = req.body || {};
        if (confirmPassword !== undefined && password !== confirmPassword) {
            return res.status(400).json({ status: 400, error: 'Bad Request', reason: 'Girilen yeni şifreler uyuşmuyor.' });
        }

        try {
            const updatedUser = UserModel.resetPasswordByToken(token, password);
            return res.status(200).json({
                message: 'Şifreniz başarıyla sıfırlandı! Artık yeni şifrenizle giriş yapabilirsiniz.',
                user: updatedUser
            });
        } catch (error) {
            return res.status(400).json({
                status: 400,
                error: 'Bad Request',
                reason: error.message.replace(/^(VALIDATION_ERROR|INVALID_RESET_TOKEN|EXPIRED_RESET_TOKEN):\s*/, '')
            });
        }
    }

    // ================= API: LOGIN =================
    static loginApi(req, res, next) {
        try {
            const { email, password } = req.body || {};
            const user = UserModel.authenticate(email, password);
            const token = signToken({ id: user.id, email: user.email, role: user.role });
            setAuthCookie(res, token);

            return res.status(200).json({
                message: 'Giriş başarılı!',
                token,
                user
            });
        } catch (error) {
            if (error.statusCode === 400 || error.statusCode === 401 || error.statusCode === 403) {
                const labelMap = { 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden' };
                return res.status(error.statusCode).json({
                    status: error.statusCode,
                    error: labelMap[error.statusCode],
                    ...(error.code ? { code: error.code } : {}),
                    reason: error.message.replace(/^(VALIDATION_ERROR|INVALID_CREDENTIALS|EMAIL_NOT_VERIFIED):\s*/, '')
                });
            }
            return next(error);
        }
    }

    // ================= API: LOGOUT =================
    static logoutApi(req, res) {
        const token = extractToken(req);
        if (token) {
            revokeToken(token);
        }
        clearAuthCookie(res);

        return res.status(200).json({
            message: 'Başarıyla çıkış yapıldı ve oturum token\'ı iptal edildi.'
        });
    }

    // ================= API: CURRENT USER (/api/auth/me) =================
    static getCurrentUserApi(req, res) {
        if (!req.user) {
            return res.status(401).json({
                status: 401,
                error: 'Unauthorized',
                reason: req.authError || 'Bu endpoint için geçerli bir oturum (Bearer Token veya Cookie) gereklidir.'
            });
        }

        return res.status(200).json({
            authenticated: true,
            user: req.user,
            navItems: getNavItemsForUser(req.user)
        });
    }

    // ================= API: ROLE-BASED NAVIGATION (/api/auth/navigation) =================
    static getNavigationApi(req, res) {
        const user = req.user || null;
        return res.status(200).json({
            authenticated: Boolean(user),
            role: user ? user.role : 'guest',
            user,
            navItems: getNavItemsForUser(user)
        });
    }

    // ================= API: CAPTCHA VERIFY (/api/auth/verify-captcha) =================
    static async verifyCaptchaApi(req, res) {
        const token = req.body && (req.body.token || req.body['cf-turnstile-response']);
        const result = await captchaService.verify(token, req.ip);
        return res.status(result.ok ? 200 : 400).json(result);
    }
}

module.exports = AuthController;
