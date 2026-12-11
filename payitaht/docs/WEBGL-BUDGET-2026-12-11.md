# 6.07 — Şehir WebGL ölçüm referansı

Taslak `e6bd470077202c011712b9dd6fbaea02ecb60986` statik üretim çıktısı. Chromium 158.0.8127.0, 390×844 ve DPR 1, aynı bulut ortamında **SwiftShader yazılımsal WebGL**. Başlangıç şehri 4 ve yoğun kayıt 21 görünür yerleşim görseli içerir. Her kayıt için üç yeni tarayıcı profili; her durum için dört saniyelik örnek, tabloda üç örneğin ortanca sonucu. Şehirde ilk ölçüm hazır sinyali ve yazı tipleri sonrasında; diğer ölçümler ada açıkken ve üç gidiş-dönüşten sonra. Gerçek oyuncu kaydı kullanılmadı.

| Senaryo | Şehir RGBA8 dokuları | Doku adedi | Sayfa kare aralığı p50 / p95 | Şehir ana tampon çizim göstergesi | Şehir çizim aralığı p95 |
|---|---:|---:|---:|---:|---:|
| Başlangıç: ilk şehir | 85,56 MiB | 107 | 33,3 / 66,6 ms | 28,9/sn | 66,6 ms |
| Başlangıç: ada açık | 85,56 MiB | 107 | 16,7 / 16,7 ms | 0,0/sn | — |
| Başlangıç: 3 dönüş sonra | 85,56 MiB | 107 | 16,7 / 16,8 ms | 17,7/sn | 68,6 ms |
| Yoğun: ilk şehir | 106,24 MiB | 208 | 16,7 / 66,7 ms | 21,4/sn | 90,4 ms |
| Yoğun: ada açık | 106,24 MiB | 208 | 16,7 / 16,8 ms | 0,0/sn | — |
| Yoğun: 3 dönüş sonra | 106,24 MiB | 208 | 16,7 / 16,8 ms | 17,1/sn | 78,6 ms |

**Nasıl okunur?** RGBA8 hesabı canlı WebGL 2B doku düzeylerinin genişlik × yükseklik × 4 toplamıdır. WebP indirme boyutu veya sürücünün gerçek VRAM raporu değildir; GPU tamponlarını, sürücü hizalamasını, JS belleğini ve ada DOM görsellerini kapsamaz. Bu örneklerde tanınmayan 2B biçim görülmedi. Sayfa kare aralıkları `requestAnimationFrame` ölçümüdür. Şehir çizim göstergesi ayrı olarak Phaser tuvalinin ana tampon temizlemelerinden hesaplanır; ekrana sunulmuş FPS değildir. Şehir boşta kaldığında zaten çizim sınırı uygular. Örnekler telefon performansı, ısınma veya pil iddiası değildir.

**Sonuç:** Ada açıkken şehir çizmedi. Şehre üç kez dönünce başlangıç ve yoğun kayıtların doku sayısı ve tahmini baytı her tekrarda sabit kaldı. Arazi kataloğundaki dokuz doğal çözünürlüklü parça baz düzey RGBA8 hesabıyla tek başına yaklaşık 54,37 MiB; düşük bellekli telefonda sorun görülürse ilk incelenecek grup bu. Bu ölçüm araziyi ya da oyun davranışını değiştirmedi.

`QA_CHROME_PATH=/path/to/chromium node --import tsx tools/webgl-budget-qa.cjs` komutu yerel statik sunucuyu kullanır. `WEBGL_BUDGET_QA_URL` adresi, `WEBGL_BUDGET_REPS` tekrar sayısını ve `WEBGL_BUDGET_OUT` JSON çıktısını değiştirir. GitHub görsel işinde tek tekrar, donanıma bağımlı hız eşiği kullanmadan uyku, dönüş ve doku kararlılığını sınar. Ada DOM’u görünür görünmez başlamaz: şehir çizim sayacının 750 ms sabit kalması, en fazla 8 saniye beklenerek doğrulanır. Ardından örnek penceresindeki çizim sayısı yine sıfır olmalıdır. [Ham ölçüm](qa/webgl-budget-2026-12-11.json).
