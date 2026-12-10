# 5.01 · İlk 30 gün: ekonomi ölçümü

`node --import tsx tools/pace-sim.ts` aynı kayıt ve gerçek oyun komutlarıyla üç giriş sıklığını simüle eder. Rehber, koloniler arası nakliye, savaş, çok şehir, canlı kullanıcı davranışı ve farklı oyuncu tercihleri bu örneğe dahil değildir. Bu bir başlangıç ekonomisi ölçümüdür; henüz denge değişikliği değildir.

Gün sonu raporu bir oyun oturumu değildir. Eski ölçüm gece yarısındaki okumayı oyun durumuna geri yazıyor, bu da yokluğu iki döneme bölüp Ambar çevrimdışı üretim sınırını ölçüm uğruna yenileyebiliyordu. Artık yalnız gerçek simülasyon girişleri durumu ilerletiyor; gün sonu, ayrı ve geçici bir kopyadan okunuyor.

| Giriş düzeni | Divanhane 10 | Divanhane 15 | Divanhane 20 | 30. gün | Sınır dışında kalan süre |
| --- | ---: | ---: | ---: | ---: | ---: |
| 08–24 arası yarım saatte bir | 1 | 1 | 2 | 32 | 0 saat |
| Günde üç | 3 | 8 | 13 | 32 | 7 saat |
| Günde bir | 9 | 24 | 30 günde erişilmedi | 18 | 286 saat |
| Tasarım hedefi | 2 | 7 | 30 | — | — |

Ölçüm düzeltmesi bu üç koşuda seviye dönüm noktalarını değiştirmedi. Ancak ekran arkasında geçmiş süre artık oyun kuralıyla aynı şekilde değerlendiriliyor. İlk denge denemesinde aktif oyuncunun 2. günde Divanhane 20'ye çıkışı ile günde bir girenin 30. gününde kalan 4.197 mermer açığı ayrı incelenmeli. Aktif tempoyu yavaşlatmak için seyrek giriş yapanı da cezalandıran genel maliyet artışı iyi ilk hamle değildir. Ayrı deneyler: kısa giriş aralığında ödül/öncelik etkisi ve seyrek girişte lüks mal tedariki. Liman/Çarşı/koloni stratejileri ayrı senaryolar kurulunca değerlendirilmeli.

Test: mevcut tempo sıralaması ve ardışık iki gerçek girişin sahte gece yarısı üretimi almadığını kontrol eden regresyon. Canlı ekonomi veya oyuncu kaydı değiştirilmedi.
