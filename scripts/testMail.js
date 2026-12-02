// scripts/testMail.js — Mailtrap SMTP entegrasyonunu hızlı test etme betiği
// Kullanım: node scripts/testMail.js [alici@example.com]

const { sendMail, verifyMailConnection, renderBrandedEmail } = require('../services/mailService');

(async () => {
    const targetEmail = process.argv[2] || 'adnan@example.com';

    console.log('1) SMTP bağlantısı doğrulanıyor...');
    const check = await verifyMailConnection();
    if (!check.ok) {
        console.error('❌ SMTP bağlantısı başarısız:', check.reason);
        process.exit(1);
    }
    console.log(`✅ SMTP sunucusuna bağlanıldı (${check.host}:${check.port})`);

    console.log(`2) Test e-postası gönderiliyor -> ${targetEmail}`);
    const plainText = 'Merhaba! Mailtrap SMTP entegrasyonu başarıyla çalışıyor. Bu mesaj services/mailService.js üzerinden gönderildi.';
    const result = await sendMail(
        targetEmail,
        'Alumni Tracking System · Mailtrap Test E-postası',
        plainText,
        renderBrandedEmail({
            kicker: 'Service Layer · SMTP Testi',
            heading: 'Mailtrap Entegrasyonu Başarılı!',
            message: plainText,
            buttonText: 'Platformu Aç',
            buttonUrl: process.env.APP_URL || 'http://localhost:3000'
        })
    );

    console.log('✅ E-posta gönderildi! Message ID:', result.messageId);
    console.log('   Accepted:', result.accepted);
})();
