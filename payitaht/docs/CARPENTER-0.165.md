# Marangoz — 0.165.0 / SW186

Eski uzun ve kapalı çatı silüeti yerine açık tezgâh, sandalye, marangoz aletleri ve dik kereste rafları olan şeffaf atölye çizimi kullanılır. Ortak şehir seçicisi sayesinde bina ayrıntıları ve diğer menüler de aynı çizimi alır. Bu çalışma tek bina görünümünü yeniler; beş seviye çizimi üretildiği anlamına gelmez.

Tam ve küçük WebP sürümleri `parcel-v10/marangoz` altında. `tools/art/survey-street-art.cjs /kaynak-klasoru marangoz` paketler; kaynak adı `marangoz.png` olmalıdır. `street-ground-contacts.json` zemin temasını, `street-art.json` gerçek alfa sınırlarını içerir. Yeni dosyalar SW186 önbelleğine dahil edilir.

Arsa koordinatları, bina kimlikleri, kayıt biçimi ve ekonomi değişmedi. Tüm atölyeler tamamlanmış değildir; Mimar, Taşçı ve diğer kalan yapıların görsel incelemesi ayrı iştir.

## Doğrulama

- `pnpm check`: 456 test, TypeScript, ESLint ve CSS kontrolleri geçti.
- `node tools/v2-criteria.cjs`: tüm ölçütler geçti.
- Statik web yayını derlendi.
- Alfa konturu tüm 24 kara arsasında, iki yön ve iki çözünürlükte mevcut geometri testleriyle doğrulandı.
- `node --import tsx tools/carpenter-qa.cjs`: gerçek şehir sahnesinde 360/390/430 px yeni dokunun yüklenmesini, Marangoz ve komşu binaların ayrı dokunma hedeflerini kontrol eder. CI landmarks grubuna eklendi.
- Üç telefon genişliğinde sahne/dokunma testleri geçti. Yakın görüntü `visual-review/carpenter/marangoz-detail-390.png` üzerinden incelendi.
- `node tools/layout-qa.cjs`: normal ve %130 yazıda taşma, kesik metin, küçük hedef, çakışma ve sayfa hatası toplamı sıfır.
