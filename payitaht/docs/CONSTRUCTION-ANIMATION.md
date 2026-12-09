# 2.12 · Şantiye göstergesi (ilk dilim)

Şantiye aynı parsel, iskele ve mevcut parşömen göstergesini kullanır.
Süreye gerçek tamamlanma yüzdesi ve altında ince bir dolum çizgisi eklendi.
Yeni işte çizgi sıfırdan başlar. Sıradaki iş görünmez; mevcut iş bitince
gösterge ve iskele kaybolur, bir sonraki iş kendi süresiyle başlar. Bitmesi
gereken işi bitirme sorumluluğu hâlâ motora aittir; bu çizim inşaatı ilerletmez.

Çekiç simgesi kısa kalkış-vuruş hareketi yapar. Az hareket veya hafif modda
çekiç sabit kalır; süre ve yüzde güncellenmeye devam eder. Dolum geometrisi
yalnız yüzde değiştiğinde çizilir; metin değişmedikçe tekrar oluşturulmaz.
Yeni görsel dosya, alfa katmanı, ses, parçacık ve dokunma alanı yoktur.
Gece, deniz ve yükleme 2.12'nin sonraki dilimleridir.

Yerel görsel kontrol `node tools/construction-reopen-qa.cjs` ile derlenmiş
oyuna karşı çalışır; gerçek kuyrukta iki ayrı yükseltme, kayıt dönüşünde
süre/ilerleme, az hareket, hafif mod ve maliyetin tek sefer alınmasını sınar.

## Aynı paketteki şehir ışığı

Yerel saat korunur. 05.00–07.00 arasında şafak, 17.30–21.00 arasında
sıcak akşamdan mavi saate geçiş kesintisiz hesaplanır. Gece örtüsü %30'u
geçmez; binaların üstündeki kandil ışığı, gece yoğunluğuna göre artar.
Az Hareket ve Hafif Mod, bulut hareketini ve kandil titreşimini durdurur;
ışık bilgisi kalır. Gece ve gündüz tercihi kapatılınca gece örtüsü ve
kandiller kalkar. Yeni resim, kayıt alanı veya ağ isteği eklenmez.

Sabit saat köşeleri: `node --import tsx --test lib/game/sky.test.ts`.
Derlenmiş oyunda 360/390/430 px, gerçek tercihler ve gündüz/gece görünümü:
`SKY_CYCLE_QA_URL=http://127.0.0.1:4173/gameofashina/ node tools/sky-cycle-qa.cjs`.

## Liman hareketi

Süs gemileri, şehirdeki boş filoyu göstermeye devam eder. Ayrı sefer
animasyonu gerçek nakliye emriyle kaynaktan başlar. Yük gemisi hedef limana
ilk varışta görünür; ambar doluysa boşaltmayı beklerken tekrar tekrar gelmez.
Ortak ticaret filosu için oyunun kayıtlarında ayrı bir eve dönüş rotası
yoktur; bu rota canlandırılmaz. Askerî gemi yalnızca mevcut bir seferde
limandan çıkar ve kayıtlı, sağ kalan bir filo şehre döndüğünde görünür.
Korsan adacığına ait bir sefer ana limandan gösterilmez; adacık rotası
bu değişiklikte eklenmemiştir. Ekran geçişi ve yeniden açılış eski yelken
animasyonunu oynamaz. Az Hareket ve Hafif Mod, oyundaki gerçek seferi değil
yalnızca kozmetik gemi hareketini durdurur.

Motor: `node --import tsx --test lib/game/harbour-cues.test.ts`.
Derlenmiş oyunda: `node tools/harbour-cues-qa.cjs` (360, 390, 430 px).


## Şehir açılışı ve yük hesabı

Şehir kartı, motor başlangıcı, ana görsellerin yüklenmesi ve ilk harita
çizimini ayrı tanımlar. Hazır durumu Phaser ilk kareyi verdiğinde gelir;
yüzde gösterilmez. Arazi veya Divanhane görseli eksikse bozuk harita yerine
yeniden deneme görünür. Düğme yalnız şehir tuvalini kurar; aynı sayfada
ve aynı kayıtla kalınır. Az Hareket veya cihazın azaltılmış hareket ayarı
kartın parlamasını durdurur; kart için yeni varlık indirilmez.

Nakliye emrinden önce gösterilen tahmini yükleme ve deniz yolculuğu,
oyunun aynı varış hesabından gelir; yük, teslim ve dolu ambar davranışı
değişmez. Eski seferlerde olmayan bir yükleme aşaması ya da hareket yüzdesi
gösterilmez. Ambar doluyken mevcut bekleme mesajı korunur.

Yerel: `node tools/city-boot-qa.cjs`, `node tools/cargo-qa.cjs` ve
`node tools/offline-qa.cjs`. Şehir açılışı senaryosu CI'da kayıt dönüşüyle,
yük hesabı da nakliye senaryolarıyla birlikte koşar.
