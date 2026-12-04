# Dört yapı: şehir ölçeği ve Osmanlı kimliği

Bu tur oyuncunun 0.158'de gördüğü dört soruna odaklanır. Aynı kayıt, arsa ve kamera ile karşılaştırılır; bütün yapı kataloğunun yeniden çizildiği ileri sürülmez.

- **Cami:** Önceki beş çizim korunur; görünür silüet ve taban, aynı arsa içinde daha elverişli bir temas noktasına yerleşir. 3. arsada 1/5/10/15/20 görünür genişlikleri 122/124/156/159/169 → 152/149/184/192/196 dünya pikseli. 5. aşama biraz daha dar ama revakıyla 102 yerine 130 px yüksekliğe ulaşır. Yol ve tam alfa sınırı aynı; 24 arsa, iki yön ve her iki çözünürlükte kontrol edilir.
- **Korsan Kalesi:** Kayalık adanın gerçek açıklığına bakan iri kapı, yuvarlak kıyı burcu ve gözcü kulesi; görünür genişlik 167 → 214 px. Orijinal inşa/arsa seçimi değişmez. Kurulu kalenin görünen kulesine dokunulabilir. Ayrı görsel sınır ve ölçülü temel, kaleyi suya, iskelelere ve tekne rotasına taşırmaz.
- **Müze:** Klasik sütunlu alınlığın yerine İznik bordürü, cumbalı Osmanlı sergi revakı, vazo, sergileme tabağı ve açık yazma. İşlevi çarşı veya okuldan sergilenen eserler ve vitrin açıklıklarıyla ayrılır; mevcut müze iç mekân illüstrasyonu korunur.
- **Medrese:** Beş aşamada kiremitli derslikler ve rahleler açık avlu etrafında gelişir. Kubbe, minare, sur ve kışla avlusu taklit edilmez. Erken aşamada basit derslik ve pergola; sonra revaklı kanatlar, kütüphane ve üst okuma galerisi. Oyuncu binaları isim levhalarıyla değil, mimarisiyle kıyaslayabilir.

Binalar ve kayıt akışları aynı kalır. Saydam çizimler yalnız mimari ve işlevsel nesneleri içerir; ortak arazi avluların arasından görünür. Cami arsa sınırına, kale hem ölçülmüş kaya zarfına hem temel bölgesine sığdırılır. Ayrı yeni dosya adları ve SW180 tam çevrimdışı paketle uyumludur. Yeni görseller ilk açılış paketine eklenmedi.

## Üretim ve test

Yerleşik ImageGen ile mevcut Payitaht taş/kiremit/ahşap ışığı referans alınarak yeni kale, müze ve beş Medrese çizimi hazırlandı. Kale/Müze `tools/art/survey-street-art.cjs`, Medrese `tools/art/prepare-medrese-growth.cjs` ve ilgili temas anketleriyle tekrar paketlenir. `tools/landmark-quartet-qa.cjs` aynı kamera, üç telefon genişliği, dokunup açılan gerçek panel ve eski kale kaydını kontrol eder. `tools/pirate-islet-qa.cjs` inşa noktası ve yeni kule dokunuşunu; `tools/mosque-growth-qa.cjs` her iki eğitim/ibadet yapısının ayrı seviye geçişlerini ve Gelişim galerisini test eder. Fiziksel cihaz test edildi anlamına gelmez.

Kaynak PNG SHA-256:
6e38c9d018167d08d451e39356ae9019c37694d9918589ec9edd10f9290daa72  muze.png
62d06c5713885a4878d0df1578d16ffe10fe5d175bd294cb0e2ebe298f9ee78c  korsan_kalesi.png
3dd06d83b972a79a8af19a52809cb1caf26960a7d5556dec414b4ebec067557d  medrese-1.png
457b1c6d4fda1d028634dd2b552e3708778d3c4eb3f2abe0495678fc32ceac27  medrese-5.png
9b09589d382c2e4ba19b769b0d4d56c25e38c4b0ed9ca3be0263949756442b20  medrese-10.png
06f319adb2fa4a9243f6ce5f3558be52d784c6b60cab936e7c323b42b0b93d8d  medrese-15.png
863dbb83e299b642a974231bc399facb7d5700756e3b74a87d16dd04a880b033  medrese-20.png
