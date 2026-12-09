# 🎓 Alumni Tracking System (Mezun Takip Sistemi)

## 📖 Proje Hakkında

Bu proje, **Web Programlama** dersi kapsamında geliştirilen, üniversite mezunları ile mevcut öğrencileri bir araya getiren kapsamlı bir **Mezun Takip Sistemi** platformudur. 

Temel amacımız; mezunların kariyer yolculuklarını takip etmek, öğrenciler için mentörlük fırsatları yaratmak ve kurumsal iletişim ağını güçlü, sürdürülebilir bir sistem (RESTful API destekli) üzerinde inşa etmektir. Modüler bir yapıda tasarlanmış olup geliştirilmeye açıktır.

### 🌍 Canlı Yayın & CI/CD Pipeline (DigitalOcean + Coolify)
* **Canlı Adres (HTTPS / SSL):** [https://alumni.134.122.48.173.sslip.io](https://alumni.134.122.48.173.sslip.io)
* **Altyapı:** DigitalOcean Droplet (Ubuntu + Docker) üzerinde **Coolify** ile konteyner (`Dockerfile`) yayını.
* **Otomatik CI/CD Pipeline:** Coolify GitHub App & Webhook entegrasyonu sayesinde `main` dalına yapılan her `git push` işlemi otomatik olarak yeni Docker imajını derler ve sıfır manuel müdahaleyle canlı ortamı günceller.
* **Liveness & Health Probes:** Konteyner canlılığı için `/api/live` (`200 OK`), dış servis (Mailtrap SMTP) sağlık denetimi için `/api/health` (`200 OK` / `503 Service Unavailable`).

---

## 🚀 Öne Çıkan Özellikler

* **👤 Profil ve Kariyer Takibi:** Mezunların çalıştığı şirketler, departmanlar, yetkinlikleri ve iletişim bilgileri.
* **🔍 Gelişmiş Filtreleme:** Mezuniyet yılına, bölüme veya mevcut sektöre göre detaylı arama sistemi.
* **🤝 Mentörlük Ağı:** Mevcut öğrenciler ile tecrübeli mezunlar arasında iletişim ve buluşma altyapısı.
* **💼 İş & Staj İlanları:** Sadece platform üyelerine özel kariyer fırsatlarının paylaşıldığı ilan panosu ve başvuru sistemi.
* **📊 Yönetim Paneli:** Sistem istatistiklerinin (istihdam oranları vb.) görüntülendiği admin arayüzü.

---

## 🛠️ Kullanılan Teknolojiler

*(Projenin ilerleyen aşamalarına göre güncellenecektir)*

* **Backend & API:** Node.js, Express.js
* **Veritabanı:** PostgreSQL / MySQL *(Başlangıç aşamasında In-Memory / JSON kullanılabilir)*
* **Frontend:** React / Next.js, HTML5, CSS3
* **Dokümantasyon & Test:** Swagger UI (OpenAPI 3.0)

---

## 🏛️ Mimari Yapı: 6 Katmanlı MVC + Service Layer

Bu proje, sorumlulukların net biçimde ayrıştırılması (*Separation of Concerns*) ve 3. parti servislere gevşek bağlılık (*Loose Coupling*) sağlamak amacıyla **6 katmanlı mimari** üzerine kurulmuştur: **`Route` · `Middleware` · `Controller` · `Model` · `View` · `Service Layer`**.

### 📐 6 Katman ve Sorumluluk Dağılımı

```mermaid
graph TD
    Client(["İstemci / Tarayıcı / Postman"]) -->|HTTP İstekleri| Routes["1. Routes: Which door?"]
    Routes --> Middleware["2. Middleware: May it come in?"]
    Middleware --> Controller["3. Controller: What was asked, what do we answer?"]
    Controller -->|Veri & Validasyon| Model["4. Model: What is in the table?"]
    Model --> Controller
    Controller -->|HTML / JSON Çıktı| View["5. View: What does the person see?"]
    View -->|HTTP Yanıtı| Client
    Controller -->|Dış İşlemler| Services["6. Service Layer: Our own small functions"]
    Env[".env Secrets (Only Services Read)"] --> Services
    Services -->|SMTP / HTTPS| External(["External Software: Mailtrap / Brevo · Turnstile · Cloudinary · Telegram"])
```

| # | Katman | Klasör | Temel Sorusu | Sorumluluğu |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **Routes** | `routes/` | *"Which door?"* | Gelen HTTP isteklerini (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`) doğru controller'a yönlendirir; iş mantığı barındırmaz. |
| **2** | **Middleware** | `middleware/` | *"May it come in?"* | Loglama, JWT/Cookie oturum okuma, `401` kimlik doğrulama, `403` rol/sahiplik kontrolü ve `404`/`5xx` korumasını yürütür. |
| **3** | **Controller** | `controllers/` | *"What was asked, what do we answer?"* | İsteği okur, Model ve Service katmanlarını koordine eder, uygun HTTP durum kodu ve View çıktısını döner. |
| **4** | **Model** | `models/` | *"What is in the table?"* | Veri yapısını, ilişkileri ve iş/doğrulama kurallarını tek merkezde (*One Rule, One Place*) tutar. |
| **5** | **View** | `views/` & `public/` | *"What does the person see?"* | Aynı veri için iki yüz (*Two Faces*) sunar: API istemcileri için JSON, son kullanıcılar için HTML arayüz. |
| **6** | **Service Layer** | `services/` | *"How do we talk to external software?"* | E-posta, CAPTCHA, dosya/görsel yükleme ve bildirim gibi dış servislerle yalnızca kendi küçük fonksiyonlarımız üzerinden konuşur. |

---

## 🌐 Dış Servisler & Entegrasyonlar (Service Layer)

> *"Leaving it to the experts: A service is our own small function that talks to someone else's software."*

E-posta gönderimi, bot doğrulaması, görsel barındırma ve anlık bildirim gibi uzmanlık gerektiren işler doğrudan controller içine gömülmez; **`services/`** katmanı üzerinden harici sağlayıcılara devredilir.

| Servis Dosyası & Fonksiyonu | Sağlayıcı (External Software) | Protokol / Akış | Durum & Görevi |
| :--- | :--- | :--- | :--- |
| **`services/mailService.js`** (`sendMail`, `verifyMailConnection`, `renderBrandedEmail`) | **Mailtrap Sandbox** *(test)* · **Brevo** *(gerçek kutu)* | `SMTP` (port `2525`, 5s timeout) | ✅ **Aktif:** Kayıt e-posta doğrulama, şifre sıfırlama ve Admin Panel mail testi (`brand.md` HTML şablonuyla). |
| **`services/captchaService.js`** (`verify`, `getSiteKey`) | **Cloudflare Turnstile** | `HTTPS` (`siteverify`, 5s timeout) | ✅ **Aktif:** `/register` ve `/forgot-password` formlarında tıklamalı bot koruması (tarayıcı kutuyu gösterir, sunucu doğrular). |
| **`services/imageService.js`** (`upload`) | **Cloudinary** | `HTTPS` (SHA-1 imzalı REST API) | ✅ **Aktif:** `/profile` üzerinden profil fotoğrafı yükleme (`photo in → https://res.cloudinary.com/... out`, maks 5 MB). |
| **`services/notifyService.js`** *(Opsiyonel / Gelecek)* | **Telegram Bot API** | `HTTPS` (`api.telegram.org`) | 📋 **Planlı:** Yeni ilan/duyuru için ücretsiz anlık bildirim entegrasyon noktası. |

### 🧭 Service Layer Tasarım Kuralları
* **🔐 `.env` Gizlilik Kuralı:** `MAIL_HOST`, `MAIL_USER`, `MAIL_PASS`, `APP_URL`, `TURNSTILE_SECRET_KEY`, `CLOUDINARY_URL`, `TELEGRAM_BOT_TOKEN` anahtarlarını **yalnızca `services/` katmanı okur**. `.env` asla GitHub'a gönderilmez; `.example.env` dosyasında yalnızca anahtar isimleri yer alır.
* **🔄 Sağlayıcı Değiştirme (*Change the Company, Not the Code*):** Aynı protokolü kullanan başka bir sağlayıcıya geçişte (ör. `MAIL_HOST=sandbox.smtp.mailtrap.io` → `MAIL_HOST=smtp-relay.brevo.com`) **0 satır kod** değiştirilir; yalnızca `.env` güncellenir.
* **✉️ E-posta Doğrulama Güvenliği (*Prove Your Email*):** `sign up → sendMail → inbox → /verify-email?token=... → log in` akışında üretilen doğrulama token'ı rastgele, tek kullanımlık ve 24 saat geçerlidir; veritabanında ham token yerine yalnızca **hash'i** saklanır.
* **🧯 Dış Servis Kesintisi (*When the Outside Is Down*):** Dış servis (ör. SMTP) 5 saniye içinde yanıt vermezse ana işlem bozulmaz (kullanıcı kaydı yine tamamlanır), ekranda *"doğrulama linki gönderilemedi"* uyarısı ve **"Linki Tekrar Gönder"** seçeneği sunulur. Ayrıca `/api/health` uç noktası mail servisi erişilemezse **`503 Service Unavailable`** döner.

### ⚖️ Architectural Comparison: `ApiUserController` vs `UserController`

| Feature | `ApiUserController` (API / Machine Interface) | `UserController` (Web / Human Interface) |
| :--- | :--- | :--- |
| **Target Audience** | **Machines & Clients** (Postman, mobile apps, SPA frontend) | **End Users & Humans** (Standard web browser navigation) |
| **Response Format** | Raw **JSON** (`res.status().json(...)`) | Rendered **HTML** UI & Tables (`res.send(html)`) |
| **Visual Styling** | None (pure key-value data structures) | Responsive layouts, CSS styling, cards, and tables |
| **HTTP Status Codes** | Strict REST semantics (`200 OK`, `201 Created`, `400 Bad Request`, `404 Not Found`) | Primarily `200 OK` for rendered views, redirects for actions |
| **Error Handling** | JSON error payloads (`{ "error": "email required" }`) | Human-readable HTML alerts, error pages, or view banners |
| **Route Prefix** | `/api/users` | `/users` |

---

## 🛡️ Middleware Pipeline ve Hata Yönetimi

İstekler sunucuya ulaştığında sırasıyla aşağıdaki katmanlardan (Middleware Pipeline) geçer:

```mermaid
flowchart LR
    Req([HTTP İsteği]) --> Logger[1. Logger Middleware]
    Logger --> Parsers[2. Static / JSON & URL Parsers]
    Parsers --> Attach[3. AttachUser JWT/Cookie]
    Attach --> Guards[4. Auth 401 & Role/Owner 403 Guards]
    Guards --> Routes[5. MVC Rotaları & Controller]
    Routes -->|Eşleşme Yoksa| Guardian404[6. 404 Guardian]
    Guardian404 -->|Tarayıcı HTML| Redirect404["/404 Sayfası (public/404.html)"]
    Guardian404 -->|API / Postman| Json404["404 JSON + reason"]
    Routes -->|Hata Fırlatılırsa| Guardian5xx[7. 5xx Error Guardian]
    Guardian5xx -->|Stack Trace| FileLog["logs/error.logs & Terminal"]
    Guardian5xx -->|Güvenli Yanıt| SafeRes["4xx / 5xx JSON veya HTML + reason"]
```

* **📊 Logger Middleware (`middleware/loggerMiddleware.js`):** Sunucuya gelen her isteği `SAAT METOT ROTA DURUM SÜRE` formatında terminale (`10:20:30 POST /api/users 201 18ms`) yazar. Durum kodu `400` ve üzeri (`4xx` / `5xx`) olan tüm hatalı istekleri ek olarak kalıcı log dosyasına işler.
* **🚧 404 Guardian Middleware (`middleware/notFoundMiddleware.js`):** Tanımsız rotaları, eksik `:id` parametrelerini, tekil/çoğul yazım hatalarını veya yanlış HTTP metotlarını yakalar:
  * **API / Postman:** Gerçek sebebi açıklayan `reason` alanı içeren standart `404` JSON yanıtı döner.
  * **Web Tarayıcısı:** Geçersiz sayfa isteklerini otomatik olarak genel 404 sayfasına (`/404` ➔ `public/404.html`) yönlendirir.
* **🚨 5xx Guardian Middleware (`middleware/errorMiddleware.js`):** Express'in 4 parametreli `(err, req, res, next)` merkezi hata yakalayıcısıdır. Beklenmeyen tüm `500`, `502`, `503`, `504`, `509` sunucu hatalarını ve bozuk JSON (`SyntaxError` ➔ `400`) isteklerini tek noktada yakalar; `err.stack` detayını **istemciye sızdırmadan** yalnızca sunucu konsoluna ve log dosyasına yazar.
* **📝 Kalıcı Hata Logları (`logs/error.logs` & `middleware/fileLogger.js`):** Tüm `4xx` ve `5xx` hataları zaman damgası, gerekçe ve stack trace ile birlikte kalıcı olarak `logs/error.logs` dosyasına kaydedilir.
* **🌐 Genel 404 Sayfası (`public/404.html` & `GET /404`):** Geçersiz adreslerde kullanıcıyı *"Ooops! This page can't be found!"* uyarısıyla karşılayan, hatanın sebebini ve ana sayfa/modül yönlendirme butonlarını sunan özel 404 ekranıdır.

---

## 🔐 Authentication & Authorization (Kimlik Doğrulama & Yetkilendirme)

Sistem, **Authentication (Kimsin? → `401 Unauthorized`)** ve **Authorization / RBAC (Yetkin var mı? → `403 Forbidden`)** katmanlarını birbirinden net biçimde ayıran bir güvenlik mimarisiyle çalışır.

### 🔑 Kimlik Doğrulama (JWT + `HttpOnly` Cookie + `scrypt`)
* **Parola Güvenliği (`utils/passwordHelper.js`):** Şifreler asla düz metin saklanmaz; her kullanıcı için rastgele tuz (*salt*) ile `crypto.scryptSync` kullanılarak tek yönlü hash (`password_hash`) üretilir ve `crypto.timingSafeEqual` ile doğrulanır. API yanıtlarında `password_hash` alanı daima temizlenir.
* **İmzalı Token (`utils/tokenHelper.js`):** Başarılı girişte `.env` içindeki `JWT_SECRET` anahtarıyla imzalanmış **HS256 JWT** üretilir (`JWT_EXPIRES_IN=2h`).
  * **API İstemcileri (Postman / Swagger):** `Authorization: Bearer <token>` başlığı ile kullanılır.
  * **Web Tarayıcı:** Aynı token XSS saldırılarına karşı **`HttpOnly; SameSite=Lax`** (`alumni_token`) çerezi olarak yazılır.
* **Güvenli Çıkış & Token İptali (`/logout`, `/api/auth/logout`):** Çıkış yapıldığında tarayıcı çerezi `Max-Age=0` ile silinir ve ilgili JWT kara listeye (*revocation list*) alınır; eski token ile tekrar istek atılırsa **`401 Unauthorized`** döner.
* **User Enumeration Koruması:** Yanlış e-posta veya yanlış şifre durumlarının ikisinde de aynı `401` hata mesajı (`E-posta veya şifre hatalı.`) dönülür.

### 🛡️ Auth & Role Middleware Katmanları
1. **`middleware/attachUserMiddleware.js`:** Gelen Bearer Token veya çerezi doğrular ve kullanıcı bilgisini token'dan ezbere almak yerine anlık olarak `UserModel` üzerinden yükler (`req.user`). Böylece bir kullanıcının rolü admin tarafından düşürüldüğünde eski token anında yetkisini kaybeder.
2. **`middleware/authMiddleware.js` (`requireAuth`):** Korumalı rotalarda geçerli oturum zorunlu kılar. Giriş yapmamış istekleri API'de **`401 Unauthorized`** JSON ile reddeder, tarayıcıda güvenli `next` parametresiyle `/login` sayfasına yönlendirir.
3. **`middleware/roleMiddleware.js` (`requireRole`, `requireOwnerOrAdmin`):** Rol tabanlı erişim (**RBAC**) ve kaynak sahipliği kontrolü yapar. Yetkisiz erişimlerde API'de **`403 Forbidden`** JSON, tarayıcıda özel tasarımlı **HTTP 403** ekranı döner. Normal kullanıcıların kendi profilini güncellerken rol yükseltme (`role: "admin"`) veya ID ezme (*mass-assignment*) girişimleri engellenir.

### 👥 Roller, Dinamik Navigasyon ve Kullanıcıya Özel Sayfalar

Üst menü öğeleri [navigationHelper.js](./utils/navigationHelper.js) tek kaynağından (`GET /api/auth/navigation` + `public/js/dynamic-nav.js` ve SSR `layoutHelper.js`) oturumdaki kullanıcının rolüne göre dinamik olarak üretilir:

| Rol | Dinamik Menü Öğeleri | Temel Yetkiler |
| :--- | :--- | :--- |
| **Misafir (`guest`)** | `Mezunlar` · `İş İlanları` · `Duyurular` · `Hakkımızda` | Sadece herkese açık sayfaları ve listeleri görüntüler. |
| **`student` (Öğrenci)** *(Kayıt varsayılanı)* | `Mezunlar` · `İş İlanları` · `Başvurularım` · `Duyurular` · `Profilim` | Kendi profilini (`/profile`) ve kendi başvurularını (`/my-applications`) yönetir, ilanlara başvurur. İş ilanı açamaz (`/my-jobs` → `403`) ve admin alanına giremez. |
| **`alumni` (Mezun)** | `Mezunlar` · `İş İlanları` · `İlanlarım` · `Başvurularım` · `Duyurular` · `Profilim` | Kendi iş/staj ilanlarını (`/my-jobs`) açar/siler, kendi ilanlarına gelen başvuruları inceler, ilanlara başvurur ve kendi profilini yönetir. |
| **`admin` (Yönetici)** | `Mezunlar` · `İş İlanları` · `Başvurular` · `Duyurular` · `Profilim` · `Admin Panel` · `Swagger UI` | `/admin` panelinden kullanıcı ekleme/silme, rol atama (`student`/`alumni`/`admin`), tüm ilan/duyuru/başvuru durumlarını yönetme yetkisine sahiptir. |

### 🧪 Hazır Test Hesapları (Geliştirme Ortamı)
> Tüm demo hesapların başlangıç şifresi: **`123456`**
* **Admin:** `adnan@example.com` (`role: admin`) → `/admin` yönetim paneline tam erişim
* **Mezun:** `cagri@example.com` (`role: alumni`) → `/my-jobs`, `/my-applications`, `/profile` (`/admin` → `403`)
* **Öğrenci:** `/register` sayfasından yeni hesap açıldığında varsayılan rol **`student`** atanır (`/my-jobs` ve `/admin` → `403`).

### 🔗 Auth, Profil & Admin Endpointleri

| HTTP Metodu | Endpoint | Erişim | Açıklama |
| :--- | :--- | :--- | :--- |
| **`GET/POST`** | `/register` · `/api/auth/register` | Public | Yeni kullanıcı kaydı (Turnstile bot korumalı + 24 saatlik doğrulama e-postası gönderir) |
| **`GET/POST`** | `/verify-email` · `/resend-verification` | Public | E-posta doğrulama (SHA-256 hash'li tek kullanımlık token) ve linki tekrar gönderme |
| **`GET/POST`** | `/forgot-password` · `/reset-password` | Public | Şifre sıfırlama e-postası (Turnstile korumalı) ve 1 saatlik tek kullanımlık token ile yeni şifre |
| **`GET/POST`** | `/login` · `/api/auth/login` | Public | Kimlik doğrulama (`email_verified` kontrolü + JWT ve `HttpOnly` cookie üretimi) |
| **`GET/POST`** | `/logout` · `/api/auth/logout` | Public | Çerezi temizler ve aktif JWT'yi kara listeye alır |
| **`GET`** | `/api/auth/me` | Auth (`401`) | Aktif oturumdaki kullanıcı bilgisini döner |
| **`GET`** | `/api/auth/navigation` | Public | Oturumdaki role göre dinamik menü öğelerini döner |
| **`POST`** | `/api/auth/verify-captcha` | Public | Cloudflare Turnstile token sunucu doğrulaması |
| **`GET/POST`** | `/profile` · `POST /profile/avatar` · `POST /api/profile/avatar` | Auth (`401`) | Kullanıcıya özel profil, kişisel istatistik ve Cloudinary profil fotoğrafı yükleme |
| **`GET/POST`** | `/my-applications` | Auth (`401`) | Yalnızca giriş yapan kullanıcının kendi iş başvuruları |
| **`GET/POST`** | `/my-jobs` | `alumni`, `admin` (`403`) | Yalnızca kullanıcının kendi yayınladığı iş ilanları |
| **`GET/POST`** | `/admin/*` (`POST /admin/test-mail`, `/admin/test-mail/verify`) | Yalnızca `admin` (`403`) | Admin yönetim paneli (kullanıcı, rol, ilan, başvuru, duyuru + canlı Mailtrap/SMTP testi) |
| **`GET/PATCH/POST`** | `/api/admin/overview`, `/api/admin/users/:id/role`, `/api/admin/applications/:id/status`, `/api/admin/test-mail` | Yalnızca `admin` (`403`) | Admin JSON yönetim ve mail test API'leri |

---

## ⚙️ Kurulum ve Çalıştırma

Projeyi yerel ortamınızda (localhost) çalıştırmak için aşağıdaki adımları izleyin:

### 1. Repoyu Klonlayın
```bash
git clone https://github.com/ADNARAGORN/alumni.git
cd alumni
```

### 2. Bağımlılıkları Yükleyin
Proje klasöründe terminali açıp gerekli paketleri kurun:
```bash
npm install
```

### 3. Ortam Değişkenlerini (ENV) Ayarlayın
Örnek yapılandırma dosyasını kopyalayın ve veritabanı bilgilerinizi girin:
```bash
cp .example.env .env
```

### 4. (Opsiyonel) Veritabanını Tohumlayın ve Sunucuyu Başlatın
```bash
npm run seed
npm start
```
Sunucu varsayılan olarak `http://localhost:3000` adresinde çalışacaktır.

---

## 📚 API Dokümantasyonu (Swagger UI)

Projede yer alan tüm RESTful API servisleri **Swagger UI (OpenAPI)** standartlarına uygun olarak dokümante edilmiştir. Swagger arayüzü sayesinde, kodlara bakmanıza gerek kalmadan tüm endpoint'leri tarayıcınız üzerinden görsel olarak inceleyebilir ve interaktif şekilde test edebilirsiniz.

Projeyi çalıştırdıktan sonra **Admin hesabıyla giriş yaparak** (`adnan@example.com`) dokümantasyona ulaşabilirsiniz *(normal kullanıcılar ve misafirler `401`/`403` alır)*:
👉 **`http://localhost:3000/api/swagger`**

---

## 🔌 Temel API Endpointleri

Geliştirilmekte olan sisteme ait temel RESTful servisler aşağıdaki tabloda listelenmiştir:

| HTTP Metodu | Endpoint | Açıklama | Başarılı Durum |
| :--- | :--- | :--- | :--- |
| **`GET`** | `/api/health` | Sunucu, veritabanı ve canlı SMTP/mail sağlık kontrolü (mail erişilemezse `503`) | `200 OK` / `503` |
| **`GET`** | `/api/users` | Sistemdeki tüm kullanıcıları listeler | `200 OK` |
| **`POST`** | `/api/users` | Yeni bir kullanıcı / mezun kaydeder | `201 Created` |
| **`GET`** | `/api/users/:id` | ID'si verilen kullanıcının detaylarını getirir | `200 OK` |
| **`PUT`** | `/api/users/:id` | Kullanıcı bilgilerini tamamen günceller | `200 OK` |
| **`PATCH`**| `/api/users/:id` | Kullanıcı bilgilerini kısmi olarak günceller | `200 OK` |
| **`DELETE`**| `/api/users/:id` | İlgili kullanıcıyı sistemden siler | `204 No Content` / `200 OK` |
| **`GET`** | `/api/users/:id/jobs` | Belirli bir kullanıcının açtığı iş ilanlarını getirir | `200 OK` |
| **`POST`** | `/api/users/:id/jobs` | Belirli bir kullanıcı adına yeni iş ilanı oluşturur | `201 Created` |
| **`GET`** | `/api/users/:id/applications` | Kullanıcının yaptığı iş başvurularını listeler | `200 OK` |
| **`GET`** | `/api/jobs` | Sistemdeki tüm iş ilanlarını listeler | `200 OK` |
| **`GET`** | `/api/jobs/:id` | Tekil iş ilanı detayını getirir | `200 OK` |
| **`GET`** | `/api/jobs/:id/applications` | Belirli bir ilana gelen başvuruları listeler | `200 OK` |
| **`POST`** | `/api/jobs/:id/applications` | İlana başvuru yapar (Mükerrer ise `409 Conflict`) | `201 Created` |
| **`GET`** | `/api/applications` | Tüm başvuruları listeler | `200 OK` |
| **`DELETE`**| `/api/applications/:id` | Başvuruyu geri çeker / siler | `200 OK` |
| **`GET`** | `/api/announcements` | Tüm duyuruları listeler | `200 OK` |
| **`POST`** | `/api/announcements` | Yeni duyuru oluşturur | `201 Created` |
| **`GET`** | `/api/announcements/:id` | ID'si verilen duyuruyu getirir | `200 OK` |
| **`PUT`** | `/api/announcements/:id` | Duyuruyu tamamen günceller | `200 OK` |
| **`PATCH`**| `/api/announcements/:id` | Duyuruyu kısmi olarak günceller | `200 OK` |
| **`DELETE`**| `/api/announcements/:id` | İlgili duyuruyu siler | `200 OK` |

### 🖥️ Web Kullanıcı Arayüzleri (HTML Views)
* **Ana Sayfa:** `http://localhost:3000/`
* **Kayıt Ol / E-posta Doğrulama / Giriş / Şifre Sıfırlama:** `http://localhost:3000/register`, `http://localhost:3000/verify-email`, `http://localhost:3000/login`, `http://localhost:3000/forgot-password`, `http://localhost:3000/logout`
* **Kullanıcıya Özel Sayfalar:** `http://localhost:3000/profile` *(Cloudinary avatar yükleme dahil)*, `http://localhost:3000/my-applications`, `http://localhost:3000/my-jobs`
* **Admin Paneli (`admin`):** `http://localhost:3000/admin` *(Canlı Mailtrap/SMTP testi dahil)*
* **Swagger Dokümantasyonu (`admin`):** `http://localhost:3000/api/swagger`
* **Kullanıcı Yönetimi:** `http://localhost:3000/users`
* **İş İlanları:** `http://localhost:3000/jobs`
* **İş Başvuruları:** `http://localhost:3000/applications`
* **Duyuru Yönetimi:** `http://localhost:3000/announcements`
* **Genel 404 Sayfası:** `http://localhost:3000/404` *(Geçersiz web adresleri otomatik buraya yönlendirilir)*
* **Swagger Dokümantasyonu:** `http://localhost:3000/api/swagger`

---

## 📐 Veri Tasarımı Dokümantasyonu (Data Design Documentation)
> Detaylı veri sözlüğü, alan kısıtları, model doğrulama kuralları ve kalıcı veritabanı geçiş planı için lütfen [Data Design Documentation (ddd.md)](./ddd.md) dosyasını inceleyin.

---

## 🎨 Marka ve Tasarım Rehberi (Brand Kit)
> Renk paleti (Oxford Navy & Heritage Gold), tipografi sistemi (`Playfair Display` + `Plus Jakarta Sans`), bileşen standartları ve CSS değişkenleri için lütfen [Brand Kit & Design System (brand.md)](./brand.md) dosyasını inceleyin.

---

## 🧩 Arayüz Tasarım Spesifikasyonu (`DESIGN.md`)
> [`VoltAgent/awesome-design-md`](https://github.com/VoltAgent/awesome-design-md) standardında (**Claude** tipografi, **WIRED** keskin köşeli butonlar, **Notion** veri tabloları, **Tesla & Apple** kategori kartları harmanıyla) hazırlanmış 9 bölümlü UI spesifikasyonu için lütfen [DESIGN.md](./DESIGN.md) dosyasını inceleyin.

---

## 🗄️ Veritabanı Şeması Taslağı

```mermaid
erDiagram
    USERS ||--o{ ALUMNI_PROFILES : sahip_olur
    USERS {
        int id PK
        string email
        string password_hash
        string rol "ADMIN, ALUMNI, STUDENT"
    }

    ALUMNI_PROFILES {
        int id PK
        int user_id FK
        string ad
        string soyad
        string mezuniyet_yili
        string bolum
        string mevcut_sirket
        string linkedin_url
    }
```

---

## 🌐 Live Demo (Canlı Uygulama)

Uygulama **DigitalOcean + Coolify (Docker & GitHub Webhook CI/CD)** altyapısı üzerinde 7/24 **HTTPS (SSL)** ile canlı yayındadır:

👉 **Live URL:** **[https://alumni.134.122.48.173.sslip.io](https://alumni.134.122.48.173.sslip.io)**

* **Sağlık Kontrolü (Health Check):** [https://alumni.134.122.48.173.sslip.io/api/health](https://alumni.134.122.48.173.sslip.io/api/health)
* **Giriş Sayfası:** [https://alumni.134.122.48.173.sslip.io/login](https://alumni.134.122.48.173.sslip.io/login)
* **Kayıt Ol:** [https://alumni.134.122.48.173.sslip.io/register](https://alumni.134.122.48.173.sslip.io/register)

---

*Bu proje Web Programlama dersi kapsamında geliştirilmektedir.*
