# Payitaht bina görsel yönü

**Aynı şehir, ilk bakışta farklı işler.** Oyuncu, bina adı kapalıyken şehir kamerasından camiyi kışla veya medreseyle karıştırmamalı. Ayrım rengi ya da süsü değiştirerek değil, çatının ve yapının siluetiyle kurulmalı.

## Paylaşılan dil

- Sabit 2:1 izometrik bakış, sol üstten doğal ışık. Sıcak kireç taşı ve ahşap; kiremit genel çatı malzemesi, kurşuni mavi kubbe ve seçili ağır çatılar için. Çini ve bayrak gibi vurgular küçük alanlarda kalır.
- Yapı, ait olduğu arsanın çıplak zeminine basar. Gölge hafif ve yalnız zemin temasında; sprite'a yol, fon veya ayrı bir çim tabakası eklenmez. Kıyıda taştan ahşap iskeleye geçiş aynı kıyı noktasında kalır.
- Gösterişli üst seviye, komşu binaları örtmez. Büyüme; kanat, avlu, revak, güverte veya iş bölümüyle anlatılır. Siluet, ilk ve son aşamada da aynı işi söyler.
- Beş aşama varsayılanı 1 / 5 / 10 / 15 / 20. Her eşikte yapısal değişiklik; önceki resmin büyütülmesi/yeniden renklendirilmesi yeterli değil.

## Ortak sokak ölçeği

- Aynı şehir kamerasında ham görsel tuvali değil, saydamlık dışındaki mimari ölçülür. Küçük atölyeler yaklaşık 170–185 dünya pikseli; çarşı ve depo yaklaşık 223–228; Divanhane yaklaşık 250–265. Oran ve gerçek arsa/yol sınırı korunur. Minareli, kuleli ve kıyıda suya basan yapıların oranı farklıdır; bunları aynı genişliğe zorlamak doğru değildir.
- Yeni seviye aynı arsada fiziksel olarak güçlenmeli. Divanhane'nin ilk aşaması artık son aşamadan geniş olamaz. Atölye ve kiler, büyük yapı gibi görünmek için boş arsayı doldurmaz.
- Malzeme eşleşmesini aynı şehirde denetle; tekil konsept sayfasında anlaşılmayan doygunluk, mikro-doku ve gölge farkları komşuda belirginleşir. Araç: `node --import tsx tools/city-scale-audit.cjs`; sahne: `tools/civic-style-qa.cjs`.
- 0.156'da yeniden çizilenler: Camcı Atölyesi, Hamam, Ormancı Evi, Gözlükçü. Diğer aileler ölçek denetimine dahil, tümü yeniden çizilmiş sayılmaz. İnce minareli erken Cami silueti bir sonraki görsel eşleme çalışmasında karşılaştırılacak.

## Uzaktan okunan işaretler

| Yapı | Korunacak siluet | İlk bakışta neyle karışmamalı? |
|---|---|---|
| Cami | Tek baskın kubbe, ince minare; üst aşamada revaklı şadırvan avlusu | Medrese: minareyi kamera uzaklığında kaybetme |
| Medrese | Derslik revakları ve açık, alçak avlu; daha küçük kubbeler | Cami: ana mimari avlu, kule değil |
| Kışla | Alçak dikdörtgen talim avlusu, hedefler, kapı ve köşeli nöbet kuleleri | Saray/Elçilik: dekoratif kubbe veya yüksek kabul salonu yok |
| Saray | Mavi kurşun örtülü kabul salonu, çeşmeli merasim avlusu ve yeni revaklar; minare yok | Valilik: süs değil merkezi kubbe ve avlu |
| Valilik | Kiremitli alçak kanatlar, açık ahşap balkon ve başvuru avlusu; kubbe yok | Saray: küçük saray kopyası değil, taşra idaresi |
| Elçilik | Kabul portikosu, ahşap çıkmalar, konuk ve sicil kanatları | Divanhane: merasime değil görüşme ve kabul yapısına benzer |
| Ambar | Silo, yükleme kapıları ve görünür depolama | Konaklar: ikamet pencereleri/kabul cephesi yok |
| Konaklar | Saçaklı konut kanatları, cumbalar ve mahallenin kapısı | Ambar: yükleme hatları yok |
| Liman | Kıyıda yük iskelesi, kereste vinci ve depolar | Tersane: tekne gövdesi/kızak yerine yük ve iskelenin ucu |
| Tersane | İnşa hâlindeki tekne gövdesi ve paralel suya inen kızaklar | Liman: yükleme iskelesi yerine üretim ve kızak |
| Korsan Kalesi | Kayalık adaya oturan sur ve tahkimat | Kıyı yapısı: normal liman arsasına konmaz |

## Yayın kontrolü

1. Aynı kayıtta, 360/390/430 px şehir sahnesinde etiketler kapalı, aynı yakınlık ve kamera. Cami, medrese ve kışla yan yana okunur. `tools/building-silhouette-qa.cjs` sabit sahne resimlerini üretir, ayrıca üç binanın doğru açıldığını kontrol eder. Saray ile Valilik için `tools/civic-silhouette-qa.cjs` başkent ve koloni kayıtlarını aynı arsa, komşular ve kamerayla karşılaştırır. Görsel kimlik kararını ekran görüntüsünde insan gözüyle doğrula.
2. Şeffaflık, gerçek bina tabanı, aynalı yön, komşu arsa ve yol açıklığını hem telefon hem tam boyda test et. Karoları ve kayıt kimliklerini görsel için değiştirme.
3. Dört seviye geçişinde şehir resmi ve Gelişim galerisi birlikte güncellensin, yuvada ve yönde sıçrama olmasın.
4. Açılışta tüm aşamaları indirme. Yeni telefon resimleri mevcut oyun kalitesini koruyacak kadar keskin, gerektiği kadar küçük; tüm aşamalar yalnız isteğe bağlı çevrimdışı pakette bulunur.
