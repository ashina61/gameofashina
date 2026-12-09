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
