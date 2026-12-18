# Amaç ve kullanılabilirlik incelemesi — 18 Ekim 2026

## Ürün amacı

Aliskan, küçük hedeflerle günlük hayata başlamayı kolaylaştıran Türkçe ve mobil öncelikli kişisel alışkanlık uygulamasıdır. Rehberler uygulanabilir bir sonraki adımı göstermeli; gelişim gerçek kayıtlardan hesaplanmalı; kaçırılan günler önceki emeği silmemelidir. Temel değer daha fazla özellik sunmaktan önce, kullanıcının bugün ne yapacağını kolayca seçebilmesidir.

## Bulgular ve uygulanan geliştirmeler

| Bulgu | Değişiklik | Kullanıcıya etkisi |
| --- | --- | --- |
| İlk kurulumda sekiz alan etkin; başlangıç yükü fazla | Çalışma, öğle hareketi ve su ile üç alışkanlık seçili gelir. Sade başlangıç, tüm alanları seçme ve seçimi temizleme seçenekleri eklendi | Kullanıcı küçük başlayabilir; sabah ve diğer alanları kendisi seçer |
| Günlük ekran çok sayıda kart ve mesaj gösteriyor | Tek adım görünümü eklendi. Büyük tanıtım, yinelenen sıradaki-adım kartı ve öneriler bu görünümde gizlenir; yalnız sıradaki görev gösterilir | Karar yükü azalır; kalan/tüm plan her zaman erişilebilir |
| Görünüm tercihi ekran kapanınca kayboluyor | Tercih IndexedDB ayarlarına kaydedilir ve yedeğe dahil edilir | Yenileme ve sekme değiştirmeden sonra seçilen görünüm korunur |
| Kısmen yapılan çalışma yalnız grafiklerden anlaşılabiliyor | Çalışma, egzersiz, su, oyun, beslenme ve rutin kartlarında kayıt/hedef ve ilerleme çubuğu eklendi | Örneğin 2/10 dk ve kalan 8 dk doğrudan görünür |
| Elle tamamlandı işareti gerçek süreyle karıştırılabilir | Kayıt miktarı gerçek olaylardan hesaplanır; işaretlenmiş fakat hedeften az kayıtlı kartta açıklama gösterilir | Süre ve miktar uydurulmaz; geçmiş tamamlamaların hedefi korunur |
| Sigara modülü seçilmemişken de hızlı sigara kaydı görünüyor | Su ve sigara hızlı kartları ilgili aktif alışkanlığa göre gösterilir | Ana ekran kişisel seçime uyum sağlar; bütün modüller Başlat üzerinden erişilebilir |
| Boş günlük plan kullanıcıyı yönlendirmiyor | Alışkanlık seç ve nefes molası eylemleri eklendi; plan yokken yüzde yerine çizgi gösterilir | Kullanıcı bir sonraki eyleme tek dokunuşla ulaşır |
| Tekrar günü olmayan aktif alışkanlık sessizce plandan kaybolabilir | Kartlar her gün/seçili günler/pasif durumunu gösterir. Düzenlemede boş gün seçimi açıklanır ve kaydetme engellenir | Planlama hatası kaydetmeden fark edilir |
| Seçili navigasyon yalnız renkle belirtiliyor | Mobil ve masaüstünde seçili düğmeye aria-current eklendi | Yardımcı teknoloji seçili sayfayı anlayabilir |

## Veri ve uyumluluk

Yeni `settings.planView` alanı eski verilerde `remaining` varsayılanını alır. Sürüm 1 yedekleri desteklenir; yeni ayar dışında mevcut kayıtlar, tercihler ve hedefler yeniden yazılmaz. Tek adım görünümü hedefleri küçültmez veya diğer görevleri atlandı işaretlemez. Rutin ilerlemesi aynı adımın birden çok kaydını tek adım sayar; öğle ve akşam egzersizleri birbirine eklenmez. Sigara tüketimi, erteleme başarısı olarak gösterilmez.

## Doğrulama

- `npm test`: **60/60** test geçti; yeni ilerleme, hedef geçmişi ve eski yedek uyumluluğu dahil.
- `npm run build`: TypeScript ve üretim derlemesi başarılı; PWA önbelleği üretildi. Zod bağımlılığının yorum işaretleriyle ilgili Rollup uyarıları derlemeyi engellemedi.
- `npm run test:e2e`: **40/40** Chromium senaryosu geçti; eski 33 akış ve yeni 7 kullanım senaryosu.
- Yeni tarayıcı senaryoları: sade kurulum, görünümün kalıcılığı ve sonraki göreve geçiş, kısa çalışmanın ilerlemesi, elle işaretleme ve su geri alma, boş plan eylemi, tekrar günleri ve 320/390/1440 px taşma kontrolü.
- `git diff --check`: başarılı. Ayrı standart, React/ürün amacı ve TypeScript incelemelerinde düzeltme gerektiren bulgu yok.
- Yerel uygulama tarayıcıda açıldı; tek adım görünümü görsel olarak incelendi. Mobil ekran görüntüsü: `test-results/usability-focus-mobile.png`.

İlk tarayıcı denemesi 4173 portundaki başka bir yerel projeye ulaştı ve durduruldu. Playwright artık kendi sunucusunu yalnız `127.0.0.1:4187` üzerinde `--strictPort` ile başlatır; mevcut sunucuyu yeniden kullanmaz. Tam test turu bu adreste başarılıdır.

## Kalan sınırlar

Bu tur yerel geliştirmedir; canlı Vercel yayını yapılmadı. Gerçek iPhone/Safari cihaz testi, kapalı uygulama hatırlatmaları ve bulut eşitleme önceki durumdadır. Chromium boyut testleri fiziksel iPhone doğrulaması olarak sunulmaz.
