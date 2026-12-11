# Android üretim paketi: eski arazi varyantları

Karşılaştırma tabanı: PR #191, `0b3dc7c91e0fdeb39624fd240b87390c7eebdb97`,
[Android Release Check #48794749630](https://github.com/ashina61/gameofashina/actions/runs/48794749630).
GitHub'ın dış artifact ZIP ölçümü, imzasız release AAB için **92.877.768 bayt**,
debug cihaz APK'sı için **95.486.841 bayt**. Bunlar tek dosyalı dış ZIP boyutları;
çıkarılmış AAB veya Google Play'in cihaz indirme tahmini değildir.

Android statik dışa aktarımı eski `master-detail-v1` ve `master-detail-v2` klasörlerindeki
tam sekiz WebP'yi dışarıda bırakır: **6.424.658 bayt** Android dışa aktarım girdisi.
Kaynak ve web/PWA dışa aktarımı değişmez. Önceki sahne kodu artık
`unified-detail-v3` kullanır; oynanan şehir `painted-town-v2` kullanır.
Seçilen eski dosyalara uygulama kodunda ve PWA önbellek listesinde başvuru bulunmadı.
Aktif şehir dokuz parçayı, diğer araziyi, bina ve arsa görsellerini korur.

Android Release Check, imzasız R8 üretim AAB'sindeki sekiz eski dosyanın yokluğunu
ve dokuz aktif parçanın varlığını doğrular. `android-bundle-size` çıktısı,
AAB'nin gerçek dosya boyutunu ve arşiv girdilerinin sıkıştırılmış/sıkıştırılmamış
boyutlarını raporlar. GitHub dış ZIP ölçümleri yalnız aynı iş akışları arasında
karşılaştırılır. Fiziksel telefon, imzalı paket ve mağaza yüklemesi bu adıma dahil değildir.
