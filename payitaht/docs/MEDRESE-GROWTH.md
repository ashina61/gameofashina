# Medrese görsel gelişimi

Medrese'nin yerinde, kayıt numarasında veya oyun kurallarında değişiklik yok. Yalnızca şehir ve bina önizlemesinin kullandığı çizim değişiyor:

| Seviye | Görsel |
| --- | --- |
| 1–4 | Mevcut mavi kubbeli, açık avlulu medrese |
| 5–9 | Sol arkaya kiremitli derslik ve ön kemere saçak eklenir |
| 10–14 | Aynı medreseye sekizgen bir kütüphane kanadı ve işlemeli giriş eklenir |
| 15–19 | Sol ilim galerisi kemerli ikinci kata yükselir |
| 20–32 | Çift kütüphane kulesi, belirginleşen kubbe silueti ve çinili taçkapı |

Yeni kesimler mevcut parsel çizimini referans alan dört ayrı ImageGen illüstrasyonudur; büyütme veya yeniden renklendirme değildir. Dört çizim de aynı izometrik yönü, sıcak taşı, kiremit çatıyı ve mavi kubbeyi sürdürüyor. Çevrede arazi, platform veya zemine çizilmiş gölge yok; seviye 20'deki iç avlu döşemesi yapının kendi parçası. Oyun zemine teması ve gölgeyi arsadaki mevcut yöntemle hesaplar.

`tools/art/prepare-medrese-growth.cjs` kaynak RGBA çizimleri tam (960 px) ve küçük (480 px) WebP sürümlerine dönüştürür, alfa sınırını yeniden ölçer ve her seviye için kendi taban temasını kaydeder. Alfa testi tüm 24 kara arsasında iki yönü ve iki çözünürlüğü kapsar. Adlandırılmış dosyalar çevrimdışı açılış için önbelleğe alınır. Divanhane'nin mevcut aşamaları ve başka yapılar bu paketten etkilenmez.

## 0.183 · Taş ayaklara göre temas

15. ve 20. seviyelerin gölge ve tabela ölçümünde, arka revakın
zemini yerine kısmen cephesi referans alınmıştı. Yeni temas noktaları
mevcut WebP’nin görünen taş tabanlarına göre ölçüldü. Yerleşim
referansı ayrı tutulduğu için aynı kamera ölçeğinde çizim ve konum
değişmez. Açık avlu, asıl çizimler ve arsa kimliği korunur.

3. arsada telefon çiziminin 15/20. aşama genişlikleri 224/229 dünya
pikseli, öncekiyle aynı. Temas ve arsa testleri bütün kara arsalarını,
iki yönü ve iki çözünürlüğü kapsar. Mobil testte oyuncu arsaya
dokunup paneli açar; sıradan tamamlanan Medrese yükseltmelerini ve
beş aşamalı gelişim galerisini görür.
