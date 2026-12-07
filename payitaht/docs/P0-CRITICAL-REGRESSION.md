# P0 · Kritik işlem regresyonları (1.10)

Bu tablo kayıtla korunan ve tek sefer uygulanması gereken işlemleri izler.
Tarayıcı ve Android emülatörü sonuçları fiziksel iPhone/Android testi değildir.
Birim testinin yeşil olması, aynı işlemin oyuncu ekranında ve açılış/kapanışta
doğrulandığı anlamına gelmez. Oyunun tamamı için kapsam iddiası yoktur.

| İşlem | Motor / kayıt kanıtı | Oyuncu akışı | Açık kanıt |
| --- | --- | --- | --- |
| Yeni oyun ve ilk hedefler | `first-ten.test.ts`, `engine.test.ts`: koşullar ve çift ödül engeli | `first-ten-qa.cjs`: rehber, ilk işçi/araştırma ve sefer | Fiziksel oyuncu oturumu 6.01/6.08 |
| İnşaat ve sıra | `engine.test.ts`: arsa kilidi, sıra sınırı, tek ücret/tamamlama, eski sıra göçü | `construction-clarity-qa.cjs`: yer seçimi, vazgeçme, onay ve dolu sıra; `first-ten-qa.cjs`: ilk yükseltme; `construction-reopen-qa.cjs`: iki yükseltme, sıra, tek ücret ve tek gerçekleşme | Yapım öncesi yer seçimi testini yayın kontrolüne ekle |
| Araştırma | `engine.test.ts`, `shared-empire.test.ts`: kalıcı etki ve şehirler arası tekrar engeli | `research-reopen-qa.cjs`: iki şehir, tek ücret, erken açılışta aynı süre, kolonide ikinci başlatma kapalı, iki kapanıştan sonra keşif ortak ve günlük tek | Fiziksel cihazda yaşam döngüsü 6.09 |
| Ticaret ve takas | `market-refund.test.ts`, `exchange-preview.test.ts`: eşya iadesi, kapasite ve üst sınır | `market-qa.cjs`, `refund-qa.cjs`, `exchange-qa.cjs`: teklif ve takas kontrolleri; `market-reopen-qa.cjs`: kısmi satış ve geri çekim; `rival-delivery-qa.cjs`: rakipten alış ve rakibe satış, bekleme, doğru şehirde tek ödeme/teslimat | Fiziksel cihazda yaşam döngüsü 6.09 |
| Koloni ve nakliye | `empire.test.ts`, `shipment-preview.test.ts`: koloni maliyeti, yük ve kapasite | `island-settlement-qa.cjs`, `cargo-qa.cjs`: koloni koşulları; dolu ambarda yalnız bir kez teslim; `colony-decision-qa.cjs`: üç şehirde vazgeçme, başkent taşıma ve koloni terkinden sonra tekrar açılış | Başka şehirde devam eden sefer veya nakliyenin başkent değişiminden etkilenmemesi |
| Asker eğitimi ve sefer | `engine.test.ts`, `expeditions.test.ts`, `live-battle.test.ts`, `naval.test.ts`: nüfus, maliyet, rapor, geri çekilme ve deniz | `training-reopen-qa.cjs`: iki eğitim sırası ve tek ücret; `troops-qa.cjs`, `combat-reopen-qa.cjs`: sevk ve muharebe ortasında kapanış; sağ kalan, rapor ve ganimet bir kez; `naval-retreat-qa.cjs`: denizde geri çekilme, tek rapor, filo ve kayıp korunur | Fiziksel cihazda yaşam döngüsü 6.09 |
| Kayıt, çevrimdışı, PWA | `save-storage.test.ts`, `save-history.test.ts`, `save-stress.test.ts`, `offline-production.test.ts`, `pwa-cache.test.ts` | `offline-production-qa.cjs`, `offline-qa.cjs`, `pwa-update-qa.cjs`; `backup-reopen-qa.cjs` ve Android emülatöründe yerel dosya seçici: hatalı içe aktarım ve yeniden açılışta mevcut kayıt korunur; geçerli dışa/içe aktarım | Fiziksel cihazlar 6.08/6.09/7.03 |
| Yerel kaynak/iş gücü | `local-production.test.ts`, `engine.test.ts`: yalnız doğru şehir, nüfus ve kapasite | `colony-qa.cjs`, `local-production-qa.cjs`, `population-qa.cjs`; `map-interaction-qa.cjs`: iki şehirde işçi ataması ve yerel üretim yeniden açılışta korunur | Fiziksel cihazda yaşam döngüsü 6.09 |

Araştırma kabulü: 360, 390, 430 px; yalnız ilk açılış için kurulum kaydı
yüklenir, sonra normal oyun kontrolleri ve kapanış kullanılır. Başkentte Usta
Elleri başlatıldığında 30 ilim bir kez düşer. Koloni ikinci emir veremez.
Süre dolunca iki şehir keşfi görür; koloni bakiyesi değişmez ve başkentte
tek tamamlama kaydı bulunur. Bu senaryo mobil `first-ten` yayın kontrolünde koşar.

İnşaat kabulü: 360, 390, 430 px; yalnız ilk girişte kurulum kaydı yüklenir.
Vezir → İnşa defteri → Kurulu üzerinden Divanhane ve Konaklar yükseltilir.
Her emir için kereste yalnız bir kez düşer; iki zaman penceresi ve arsa
kimlikleri kapanışta korunur. Ara açılışta yalnız Divanhane bitmiştir,
Vezir Konaklar’ın çalıştığını gösterir. Son iki açılışta seviye artışları,
kayıt saatleri ve günlük tekrar etmez. Mobil `first-ten` kontrolünde koşar.

Pazar kabulü: 360, 390, 430 px; Ticaret Merkezi’nden 200 kereste satışa
çıkar. Ara açılışta 9 kereste satılmış, 191 kalmış ve vergiden ayrı
18 akçe bir kez ödenmiştir. Sonraki açılışta aynı teklifin kalanı geri
çekilir; ambara yalnız 191 kereste döner. Son açılışta teklif yeniden
belirmez ve ödeme/iade tekrarlanmaz. Mobil `refund` kontrolünde koşar.

İdare kabulü: 360, 390, 430 px; üç şehirli başlangıç kaydı yalnızca
bir kez yüklenir. Başkent taşıma ve şehir terk etmeden vazgeçilince
yeniden açılışta kayıt değişmez. Onaylanınca Valilik arsasında yeni
Saray kurulur, yalnız hedef koloni terk edilir, 3 gemi başkente bir kez
döner. Eski başkent ve yeni başkent kalır, başkent terk edilemez. Mobil
`island-settlement` kontrolünde koşar.

Rakipten alış kabulü: 360, 390, 430 px; koloninin Ticaret Merkezi’nden
260 kereste 572 akçeye alınır. Bir kez ödeme yapılır; yoldaki yük ve
saat erken yeniden açılışta aynıdır. Başkent seçili olsa da teslimat
yalnız alıcı koloniye gider. İki yeniden açılışta mal artışı
tekrarlanmaz. Mobil `market` kontrolünde koşar.

Eğitim kabulü: 360, 390, 430 px; Kışla’da 3 ve 5 Mızrakçı için iki
emir verilir. 320 akçe ve 240 kereste emirlerde yalnız bir kez düşer.
Erken açılışta iki süre değişmez. İlk bitişte kışlada 3 asker ve
1 bekleyen emir; sonraki iki açılışta 8 asker, boş kuyruk ve iki tekil
günlük satırı doğrulanır. Mobil `troops` kontrolünde koşar.

Rakibe satış kabulü: 360, 390, 430 px; koloninin Ticaret Merkezi’nden
Kemerkale’ye 170 kereste 238 akçeye satılır. Kereste bir kez düşer; bedel
limana gelene kadar akçe artmaz. Erken açılışta aynı yoldaki ödeme görünür.
Başkent seçiliyken dönüşte yalnız satış yapan koloniye ödeme yazılır.
İkinci açılışta ödeme, günlük ve stok değişimi tekrar etmez. Düzenli vergi
ayrı hesaplanır. Mobil `market` kontrolünde rakipten alışla birlikte koşar.

Fiziksel cihaz dışındaki açık senaryolar için tablonun son sütununu izle.
