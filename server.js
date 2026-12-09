require('dotenv').config();
const express = require('express');
const path = require('path');

// Swagger Kütüphaneleri (7. Adım)
const swaggerUi = require('swagger-ui-express');
const swaggerDocument = require('./swagger.json');

const loggerMiddleware = require('./middleware/loggerMiddleware');
const attachUserMiddleware = require('./middleware/attachUserMiddleware');
const requireAuth = require('./middleware/authMiddleware');
const { requireRole } = require('./middleware/roleMiddleware');
const notFoundGuardian = require('./middleware/notFoundMiddleware');
const errorGuardian = require('./middleware/errorMiddleware');

const app = express();
const port = Number(process.env.PORT) || 3000;

// Reverse proxy (Coolify / Traefik / Render / Nginx) arkasında doğru IP ve HTTPS algılaması
app.set('trust proxy', 1);

// 1. SIRADAKİ MIDDLEWARE: Her isteği terminale logla (Logger)
app.use(loggerMiddleware);

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 2. SIRADAKİ MIDDLEWARE: Token/Cookie varsa kullanıcı bilgisini req.user'a ekle
app.use(attachUserMiddleware);



const DatabaseConnection = require('./config/db');
const { verifyMailConnection } = require('./services/mailService');
const { getCaptchaConfigStatus } = require('./services/captchaService');
const { getImageConfigStatus } = require('./services/imageService');

// 2. Hafta - Ana Sayfa
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Konteyner Liveness Kontrolü (Coolify / Docker healthcheck için hafif 200 OK)
app.get('/api/live', (req, res) => {
    return res.status(200).json({
        status: 'ok',
        uptime: Math.round(process.uptime()),
        timestamp: new Date().toISOString()
    });
});

// 1. ADIM & 7. KUTU: Health Check (Veritabanı + Mail/SMTP canlı kontrolü — mail erişilemezse 503)
app.get('/api/health', async (req, res) => {
    const mailCheck = await verifyMailConnection();
    const isHealthy = Boolean(mailCheck.ok);
    const statusCode = isHealthy ? 200 : 503;

    return res.status(statusCode).json({
        status: isHealthy ? 'healthy' : 'degraded',
        message: isHealthy
            ? 'Server and mail service are healthy and running!'
            : 'Server is running, but the external mail service check failed (503).',
        timestamp: new Date().toISOString(),
        database: DatabaseConnection.getStatus(),
        services: {
            mail: mailCheck,
            captcha: getCaptchaConfigStatus(),
            image: getImageConfigStatus()
        }
    });
});

// MVC Rotaları (Routes Katmanı)
const apiUserRoutes = require('./routes/apiUserRoutes');
const userRoutes = require('./routes/userRoutes');
const apiAnnouncementRoutes = require('./routes/apiAnnouncementRoutes');
const announcementRoutes = require('./routes/announcementRoutes');
const apiJobRoutes = require('./routes/apiJobRoutes');
const apiApplicationRoutes = require('./routes/apiApplicationRoutes');
const jobWebRoutes = require('./routes/jobWebRoutes');
const authRoutes = require('./routes/authRoutes');
const apiAuthRoutes = require('./routes/apiAuthRoutes');
const adminRoutes = require('./routes/adminRoutes');
const apiAdminRoutes = require('./routes/apiAdminRoutes');
const profileRoutes = require('./routes/profileRoutes');

// Rotaları Express'e bağlama
app.use('/api/auth', apiAuthRoutes);
app.use('/api/admin', apiAdminRoutes);
app.use('/admin', adminRoutes);
app.use('/', profileRoutes); // /profile, /my-applications, /my-jobs, /api/profile
app.use('/', authRoutes); // /register, /login, /logout
app.use('/api/users', apiUserRoutes);
app.use('/users', userRoutes);
app.use('/api/announcements', apiAnnouncementRoutes);
app.use('/announcements', announcementRoutes);
app.use('/api/jobs', apiJobRoutes);
app.use('/api/applications', apiApplicationRoutes);
app.use('/', jobWebRoutes); // /jobs ve /applications web arayüzleri

// 7. ADIM: Swagger API Dokümantasyonu (Yalnızca Admin rolü erişebilir)
app.use('/api/swagger', requireAuth, requireRole('admin'), swaggerUi.serve, swaggerUi.setup(swaggerDocument));

// /swagger adresine girilirse otomatik olarak /api/swagger'a yönlendir (Yalnızca Admin)
app.get('/swagger', requireAuth, requireRole('admin'), (req, res) => {
    res.redirect('/api/swagger');
});

// 2. Hafta Diğer API'ler
app.get('/hello', (req, res) => res.send("Hello, World!"));
app.get('/hello/:name', (req, res) => {
    const name = req.params.name;
    res.send(`Hello, ${name.charAt(0).toUpperCase() + name.slice(1)}!`);
});
app.get('/sum/:number1/:number2', (req, res) => {
    const num1 = parseFloat(req.params.number1);
    const num2 = parseFloat(req.params.number2);
    res.send(`Sonuç: ${num1 + num2}`);
});
app.get('/about', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'about.html'));
});

// Generic 404 Sayfası
app.get('/404', (req, res) => {
    res.status(404).sendFile(path.join(__dirname, 'public', '404.html'));
});

// 404 Guardian Middleware: Tanımlanmayan tüm rotaları yakalar (web isteklerini /404'e yönlendirir)
app.use(notFoundGuardian);

// 5xx Guardian Middleware: Tüm beklenmeyen sunucu hatalarını en sonda yakalar
app.use(errorGuardian);

if (require.main === module) {
    app.listen(port, '0.0.0.0', async () => {
        const publicUrl = process.env.APP_URL || `http://localhost:${port}`;
        console.log(`Sunucu çalışıyor: ${publicUrl} (0.0.0.0:${port})`);
        console.log(`Swagger dokümantasyonu için (Admin): ${publicUrl}/api/swagger`);
        
        // Veritabanı bağlantısını başlat ve arayüzleri tohumla
        await DatabaseConnection.connect();
    });
}

module.exports = app;
