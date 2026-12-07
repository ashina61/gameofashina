# Kışla’nın beş görünümü
- 1: Üç kemerli tek koğuş, küçük kapı ve açık talim avlusu.
- 5: Avluya bakan terakota çatılı yan depo.
- 10: Üst kat koğuşları ve sağda üstü örtülü çalışma alanı.
- 15: Kuzeybatı köşesinde tek mavi çatılı gözetleme kulesi.
- 20 ve sonrası: Mevcut, çift kuleli `parcel-v4` kışlası.
İlk dört aşama mevcut çizim referans alınarak ayrı ayrı üretildi. Aynı Osmanlı–Ege taş/ahşap/kiremit paleti, kamera açısı ve avlu yönü kullanıldı. Zemin, gölge plakası veya yollar görsele çizilmedi; avluda gerçek alfa şehir zemininin görünmesini sağlar. Tam ve küçük WebP alfa sınırları çıktı dosyalarından ölçülür; konum anketi her aşamaya özeldir. Hiçbir aşama öncekini esneterek oluşturulmaz.
`tools/art/prepare-kisla-growth.cjs` dört kaynak PNG’den WebP ve sınır verisini üretir. `lib/game/city-map/kisla-growth.test.ts` her aşamayı bütün kara arsalarında ve iki yönde denetler. `tools/kisla-growth-qa.cjs` gerçek kayıt ve inşaat kuyruğuyla görsel eşikleri, aynı arsayı ve Gelişim sayfasındaki çizimleri doğrular.

## 0.182 · 15. seviyede avlu ve koğuş genişliği

Aynı arsa ve telefon dokusunda 10 → 15 geçişi eski çizimde
192 → 178 dünya pikseliydi. Yeni çizimle 192 → 195 olur. İlk
gözetleme kulesi, mevcut taş/ahşap/kiremit malzemeleri, giriş kapısı
ve açık talim avlusu korunur. İkinci kule yalnız 20. seviyede gelir.
Oyun kuralları, kayıt ve arsa kimlikleri değişmez.

Kaynak: mevcut 10/15/20 çizimleriyle yerleşik ImageGen; PNG SHA-256:
`f5d1ef3d41626eeaf1e475df587350706d3bf1bfda575a0b407776e217645b1f`. Tek aşamayı hazırlamak için
`node tools/art/prepare-kisla-growth.cjs <kaynak> 15`.
Yeni regresyon kontrolü 15. aşamanın daha dar olmamasını bütün kara
arsalarında iki ayna yönü ve iki çözünürlükte sınar. Mobil CI gerçek
inşaat bitişi, arsaya dokunma ve beş aşamalı gelişim galerisini de denetler.
