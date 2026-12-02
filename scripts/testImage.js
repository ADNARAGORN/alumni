// scripts/testImage.js — Cloudinary imageService canlı yükleme testi
const imageService = require('../services/imageService');

// Geçerli 1x1 lacivert PNG (67 byte)
const tinyNavyPng = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
    'base64'
);

(async () => {
    console.log('Cloudinary durumu:', imageService.getImageConfigStatus());
    const result = await imageService.upload(
        { buffer: tinyNavyPng, mimetype: 'image/png', originalname: 'alumni-test.png' },
        { publicIdPrefix: 'health_test' }
    );
    console.log('✅ Cloudinary yükleme başarılı!');
    console.log('   URL:', result.url);
    console.log('   Public ID:', result.publicId);
})().catch(err => {
    console.error('❌ Cloudinary yükleme hatası:', err.message);
    process.exit(1);
});
