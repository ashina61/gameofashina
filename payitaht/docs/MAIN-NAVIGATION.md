# Faz 3.01: Ana menü

Şehir, Ada, Harita, İttifak ve Görevler aynı alt çubuğu paylaşır.
Tek bir seçili konum belirtilir. Aynı ana bölüme yeniden dokunmak
açık haritayı ya da seçili adayı sıfırlamaz. Doğrudan Ada'ya geçmek
kendi şehrinin adasını açar; Harita üzerinden içeri girip dönen
oyuncu ise önceki harita yakınlaşmasını, konumunu ve seçimini korur.
Bir ana bölüme geçmek, arkada açık arsa, taşıma, bina ve küçük
panel durumlarını temizler; oyun kaydına işlem yazmaz.

İttifak sayfası baştan görülebilir. Elçilik yokken düğme işlevsiz
bırakılmaz: kilit açıklaması ekranda ve ekran okuyucuda görünür,
sayfada Elçilik adımı gösterilir. Elçilik önizlemesinden geri
dönüş aynı İttifak sayfasına gelir. Kurmak için Elçilik 1; hazır
bir ittifaka katılmak için Elçilik 3 ve ortalama 5 ilişki gerekir.
Bu kurallar ve ittifak kayıtları değiştirilmedi.

Doğrulama: `node tools/main-navigation-qa.cjs` 360/390/430 px,
normal ve %200 yazı; dokunma alanı, görünür durum, harita/adayı
koruma, kilit ve geri dönüş. Harita dönüşü CI grubuyla birlikte
çalışır. Android senaryosu emülatörde gerçek sistem Geri tuşuyla
Görevler ve İttifak'tan Şehir'e dönüldüğünü kontrol eder.
