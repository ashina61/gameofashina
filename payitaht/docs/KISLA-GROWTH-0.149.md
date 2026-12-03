# Kışla’nın beş görünümü
- 1: Üç kemerli tek koğuş, küçük kapı ve açık talim avlusu.
- 5: Avluya bakan terakota çatılı yan depo.
- 10: Üst kat koğuşları ve sağda üstü örtülü çalışma alanı.
- 15: Kuzeybatı köşesinde tek mavi çatılı gözetleme kulesi.
- 20 ve sonrası: Mevcut, çift kuleli `parcel-v4` kışlası.
İlk dört aşama mevcut çizim referans alınarak ayrı ayrı üretildi. Aynı Osmanlı–Ege taş/ahşap/kiremit paleti, kamera açısı ve avlu yönü kullanıldı. Zemin, gölge plakası veya yollar görsele çizilmedi; avluda gerçek alfa şehir zemininin görünmesini sağlar. Tam ve küçük WebP alfa sınırları çıktı dosyalarından ölçülür; konum anketi her aşamaya özeldir. Hiçbir aşama öncekini esneterek oluşturulmaz.
`tools/art/prepare-kisla-growth.cjs` dört kaynak PNG’den WebP ve sınır verisini üretir. `lib/game/city-map/kisla-growth.test.ts` her aşamayı bütün kara arsalarında ve iki yönde denetler. `tools/kisla-growth-qa.cjs` gerçek kayıt ve inşaat kuyruğuyla görsel eşikleri, aynı arsayı ve Gelişim sayfasındaki çizimleri doğrular.
