# 5.02 · Mermer darboğazı: ilk deneyler

Hepsi ilk 30 günde, tek başkent ve mevcut oyun komutlarıyla ölçüldü. Üretim oranları, fiyatlar, çevrimdışı sınır, kayıt ve inşaat süreleri değiştirilmedi. Aşağıdaki sonuçlar öneri prototipidir; oyuncu kitlesi veya bütün ekonomiyi temsil etmez.

| Plan | Günde bir: Divan 10/15/20 | 30. gün | Günde üç: Divan 20 | Aktif: Divan 20 |
| --- | --- | --- | --- | --- |
| Baz çizgi | 9/24/— | 18 | 13 | 2 |
| Divan akçesini ayır, üç tüccar partisi | 9/19/— | 18 | 11 | 2 |
| Tüccar yanında Ambar/Çarşı gelişimini öne al | 9/14/21 | 23 | 7 | 2 |
| Mevcut mermer madenine ölçülü bağış ve işçi önceliği | 9/19/24 | 25 | 8 | 2 |

Günde bir baz senaryoda 30. gün Divan 19 için 4.197 mermer lazım, stokta sıfır. Üç parti ile ihtiyaç 4.587, stok 2.482, gerçek açık 2.105; bu hâliyle 20'ye çıkmıyor. Ambar/Çarşı takibi 286 yerine 146 saati üretim sınırı dışında bırakıyor. Maden önceliği 30. gün mermeri çözerken sıradaki darboğazı normal kaynak/maliyet tarafına kaydırıyor. Mermeri yan binalardan kesmek Ambar ve üretim gelişimini düşürdüğü için ilk adım olarak elendi.

Bir sonraki güvenli adım: Divan panelinde yalnız gerçek açık varsa eldeki yerel üretim süresini ve Çarşı'nın parti/akçe maliyetini kıyaslatmak; temel maliyetleri değiştirmemek, satın alma veya bağışı kendiliğinden yapmamak. Süre sabit mevcut üretime dayanır; Ambar çevrimdışı sınırı ayrıca geçerlidir. Gerçek cihaz, öteki ada türleri/çok şehir ve bekleme süresi dengesi halen doğrulanmadı.

## Kuyruk ve ham madde ayrımı

`node --import tsx tools/queue-wait-audit.ts` girişten hemen önceki gerçek kaynak ve kuyruk durumunu, Divanhane 20'ye kadar ölçer. Her etken ayrı sayılır; toplamlarının giriş sayısını vermesi gerekmez. Bir kuyruğun iki giriş arasında boş kalması, o zaman aralığında oyuncunun oyunda beklediği anlamına gelmez.

| Profil | Kontrol edilen giriş | Mermer eksik | Akçe eksik | Kereste eksik | Divan sırada | Kuyruk dolu |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Günde bir | 30 | 17 | 0 | 0 | 0 | 0 |
| Günde üç | 39 | 26 | 0 | 0 | 0 | 0 |
| Aktif | 47 | 33 | 0 | 0 | 9 | 6 |

Divanhane 15→20 için 3/6 saatlik asgari süreler ve %10/%20 mermer indirimi ayrı yerel varyantlarda denendi. Seyrek profil hiçbirinde 20'yi 30 günde görmedi; bazıları 18 yerine 17'de kapattı. Aktif profil en fazla 2. günden 3. güne kaydı. Bu yüzden genel kuyruk uzatma veya sabit indirim uygulanmadı. Mevcut Ambar/Çarşı/maden hamlesi daha iyi başlangıç noktası; farklı şehir ve stratejiler ayrıca ölçülmeli.

## Doğrudan tedarik (iki şehir, sabit test kaydı)

Divanhane'den yerel mermer madenine veya Çarşı'daki mermer teklifine tek dokunuşla gidilebilir. Teklif açılınca oyun akçesi harcanmaz. Oyuncu bir parti onaylarsa eksik miktarı aşmayan, Ambara sığan ve Divanhane için gereken akçeyi ayıran alım gerçekleşir. Onay anında bu koşullar tekrar kontrol edilir.

160 mermer eksiği olan test şehrinde: yerel altı işçi 9 dakikada açığı kapatır. Mermer üretmeyen kolonide mevcut 600 fazla akçe 100 mermeri anında getirir ve 60 açık kalır. Başkentten 160 mermerin deniz nakliyesi 3 dk 32 sn sürer ancak aynı şehirden ikinci yük mevcut sefer bitmeden yollanamaz. Kayıt nakliye sırasında yeniden açıldığında yük yalnız bir kez teslim edilir. Bu bir iki-şehir örneğidir, tüm adaların ekonomik dengesi değildir.

### 30 günlük iki şehir karşılaştırması

`node --import tsx tools/two-city-supply-sim.ts`: Başkent ve yeni koloni Divanhane 14'te başlayan yapay bir orta oyun kaydı. Zeytin ve Hisar ayrı ayrı aynı kaynak bütçesinden yürütüldü. Gerçek motor komutlarına sırasıyla (a) temel bot, (b) bütçeyi koruyan bir ek mermer partisi, (c) aynı parti ve yalnız başkentin yükseltme ihtiyacından fazla mermer varsa nakliye uygulanır. Gün sonu okuması oturum sayılmaz. Mutlak günler bu kayıt içindir.

| Giriş | Yöntem | Koloni Divan 20 | 30. gün koloni / başkent | Nakliye |
| --- | --- | ---: | --- | --- |
| Günde bir | Temel | 22 | 21 / 21 | 0 |
| Günde bir | Korumalı parti | 17 | 22 / 21 | 0 |
| Günde bir | Parti ve nakliye | 17 | 22 / 21 | 0 |
| Günde üç | Temel | 8 | 25 / 31 | 0 |
| Günde üç | Korumalı parti | 6 | 26 / 30 | 0 |
| Günde üç | Parti ve nakliye | 6 | 27 / 30 | 5 seferde 15.306 mermer |

Bu kayıtta iki ada da aynı ilerleme sonuçlarını verdi. Seyrek giren için erken fayda bölünmüş Çarşı alımından geldi; başkentte gönderilebilir fazla olmadığı için nakliye hiç tetiklenmedi. Daha sık giren senaryoda nakliye 20. seviyeyi daha erkene çekmedi, fakat 30. gün koloniyi bir seviye ileri taşıdı. Paket ve bu ölçüm fiyatı, üretimi ve zamanlayıcıları değiştirmiyor.

### İlk koloni: baştan kurulan yeni oyun

`node --import tsx tools/early-colony-wait-audit.ts` sıfırdan açılan bir imparatorluğu 30 gün oynatır. Elden bina, gemi ya da kaynak yazılmaz; oyunun kendi inşaat, gemi satın alma, koloni kurma ve ticaret komutları çalışır. Gün sonu yalnız rapor için okunur; ekstra oturum sayılmaz. Başkentteki başlangıç hedefleri korunur. Bu, gerçek oyuncu telemetrisi değildir.

- **Temel:** Mevcut Divanhane-öncelikli bot; liman hazırsa gemiyi alır ve koşullar tamamlanırsa koloni kurar.
- **Koloni öncelikli:** Divanhane 3, Saray 1 ve Ticaret Limanı 1'i öne alır; liman ve saray hazırken koloninin kereste/akçe bütçesi biriksin diye diğer başkent harcamalarına ara verir.
- **+ Korumalı alım:** Aynı kuruluş yoluna ek olarak kolonide, Divanhane yükseltmesini riske atmayan bir mermer partisini oturum başına en çok bir kez alır.

Bu tabloda “mermer eksik” ilgili oturumun başındaki ham kaynak kontrolüdür, bir oyuncunun ne kadar beklediği değildir. Tam kuyruk, eksik mermer ve diğer sebepler aynı oturumda birlikte görülebilir; birbirlerine eklenmez. Araştırma ölçümü de oturum başı görüntüsüdür ve kısa süren işler iki giriş arasında başlayıp bitebilir.

| Profil | Ada | Yol | Kuruluş günü | 30. gün başkent / koloni | Mermer eksik / seviye tavanı öncesi giriş | Tam kuyruk |
| --- | --- | --- | ---: | --- | ---: | ---: |
| Günde 1 | Akdeniz (mermer) | Temel | — | 14 / — | — | — |
| Günde 1 | Akdeniz (mermer) | Koloni öncelikli | 4 | 15 / 16 | 13/27 | 0 |
| Günde 1 | Akdeniz (mermer) | + Korumalı alım | 4 | 15 / 17 | 13/27 | 0 |
| Günde 1 | Hisar (kükürt) | Temel | — | 14 / — | — | — |
| Günde 1 | Hisar (kükürt) | Koloni öncelikli | 4 | 14 / 15 | 24/27 | 0 |
| Günde 1 | Hisar (kükürt) | + Korumalı alım | 4 | 14 / 16 | 24/27 | 0 |
| Günde 3 | Akdeniz (mermer) | Temel | 10 | 32 / 22 | 45/62 | 0 |
| Günde 3 | Akdeniz (mermer) | Koloni öncelikli | 2 | 29 / 28 | 67/87 | 2 |
| Günde 3 | Akdeniz (mermer) | + Korumalı alım | 2 | 30 / 28 | 70/87 | 1 |
| Günde 3 | Hisar (kükürt) | Temel | 10 | 29 / 22 | 60/62 | 0 |
| Günde 3 | Hisar (kükürt) | Koloni öncelikli | 2 | 29 / 24 | 84/87 | 0 |
| Günde 3 | Hisar (kükürt) | + Korumalı alım | 2 | 32 / 25 | 84/87 | 0 |
| Aktif | Akdeniz (mermer) | Temel | — | 32 / — | — | — |
| Aktif | Akdeniz (mermer) | Koloni öncelikli | 1 | 32 / 32 | 423/477 | 798 |
| Aktif | Akdeniz (mermer) | + Korumalı alım | 1 | 32 / 32 | 358/453 | 802 |
| Aktif | Hisar (kükürt) | Temel | — | 32 / — | — | — |
| Aktif | Hisar (kükürt) | Koloni öncelikli | 1 | 32 / 32 | 424/505 | 793 |
| Aktif | Hisar (kükürt) | + Korumalı alım | 1 | 32 / 32 | 365/405 | 808 |

**Sonuç:** Saray ve Liman'a öncelik veren model ilk koloniyi günde tek girişte 4. günde, günde üç girişte 2. günde kurdu. Temel botun bu kararı alamaması gerçek oyuncuların koloni kuramadığı anlamına gelmez; buna karşın haritada sıradaki koşulu göstermek için gerekçe sağlar. Korumalı alım, seyrek profilde iki koloniyi de 30. günde bir seviye ileri götürdü. Ancak Hisar'da günde tek girişte akçe eksikliği 1'den 4'e, kereste eksikliği 1'den 3'e çıktı; mermer eksiği 24/27 girişte kaldı. Aktif Akdeniz kolonisinde tam kuyruk, yöntemlere göre 957 girişin 798/802'inde görüldü; günde bir profilde görülmedi. Tek genel fiyat indirimi veya süre kısaltması çıkarılamaz. Bu ölçüm yalnız başkentin koloni dışı harcamalarını kısan bir bot stratejisiyle yapılan denemedir; oyunun ekonomisini değiştirmez.

Ek güvenlik: Yükseltme sıraya girmişse veya Divanhane 32. seviyeye ulaşmışsa önceki tedarik teklifi kapatılır. Yeni seviye hesabı olmayan bir teklif akçe kesmez. Akçe ayırmayan normal Çarşı alımı değişmez.

### Koloni Divan bütçesi, ön alım ve nakliye
Aynı gerçek oyun komutları, adalar ve giriş zamanlarıyla `node --import tsx tools/early-colony-wait-audit.ts supply reserve skip-queued reserve-and-skip shipment`. Varsayılan komut eski üç yöntemi de çalıştırır. Üretim, fiyat, kayıt ve inşaat süresi değişmez. Yeni seçenekler yalnız senaryonun **koloni** botuna uygulanır; başkent politikası sabittir.

- **reserve:** Divanhane sırada değilse ve maksimumda değilse, diğer tüccar alımlarında o anki yükseltme akçesi korunur. Tüccar yine gerçek parti sınırını ve ambarı uygular.
- **skip-queued:** Sırada duran veya seviye sınırındaki bina için botun genel tüccar ön alımı yapılmaz. Harcamalar bina etiketiyle sayılır; bu akçe kaybolmuş değildir, alım sonradan işe yarayabilir.
- **reserve-and-skip:** İki önlem birlikte.
- **shipment:** Başkentin kendi Divanhane mermer ihtiyacı ayrılır; yalnız artan mermer, koloni açığı ve kapasiteye sığan miktar gerçek gemiyle gönderilir. Hedefe mermer yoldayken ikinci yük ve yeni tüccar mermeri seçilmez.

Günde bir girişte ek alım kuralları Akdeniz'de 30. gün seviyesini 17'den ve Hisar'da 16'dan ileri taşımadı. Hisar'da yalnız akçe ayırmak kereste/akçe eksikliğini azaltmadı (3/4 giriş) ve mermer eksikliği 24'ten 25'e çıktı. Günde üç girişte sıradaki bina ön alımını engellemek Akdeniz'i 28'den 27'ye düşürdü. Yalnız akçe ayırmak Hisar'ı 25'ten 26'ya çıkardı, ancak mermer açığı görülen girişler 84'ten 85'e çıktı. Bunlar tek yönlü bir denge kazancı değil; bu yüzden söz konusu alımları oyun genelinde kapatma veya bütün süre/bedelleri indirme önerilmiyor.

Başkent payı ayrıldığında bu sıfırdan başlayan altı nakliye senaryosunda gönderim çıkmadı; korumalı alımla bütün karşılaştırılabilir sonuçlar eşit kaldı. Bu, bazı başlangıç durumlarında nakliyenin yardım etmediğine işaret eder; üstteki orta oyun örneğiyle çelişmez. Yük kalkmadığında gösterilecek ilk adım, buradan nakliyeyi zorlamak değil, oyuncunun o anda tamamlayabileceği somut iştir. Filo yetersizse koloni rehberi gerçek Liman fiyatını ve yalnız bir sonraki gemiyi gösterir; o fiyata yetmiyorsa başkentte eksik akçeyi söyler. Koloni bedeli ayrı kalır. Haritayı açmak alım, sipariş ve otomatik nakliye başlatmaz.

Aktif Akdeniz'de sıradaki yapının ön alımını engellemek mermer eksiği görülen oturumları 358'den 383'e, dolu kuyruk oturumlarını 802'den 804'e çıkardı (957 koloni girişi). Aktif Hisar'da kuyruk 808'den 801'e indi ama mermer eksikliği 365'ten 404'e çıktı. İki adada da gün 30 sonu 32. seviye değişmedi. Bu karşılaştırma kuyruk sorununu çözmüyor; dolu kuyruğu azaltmak, tek başına daha az bekleme veya daha iyi ilerleme olarak yorumlanmamalı.

### Dolu inşaat sırasında oyuncuya ne gösterilir?
Üretim ve ekonomik süreler değişmedi. Bir yükseltme engellendiğinde ilk çalışan yapının bitişi, oyunun mevcut kuyruğundan ve zamanından okunur; daha sonra başlayacak emirlerin toplam bitişiyle karıştırılmaz. Bağımsız bir araştırma gerçekten yapılabiliyorsa kısayol yalnız araştırma sayfasına gider. Uygun araştırma yoksa yapının kısayolu iş sırasını açar. Taahhüt, harcama, emir iptali veya otomatik araştırma yok. İnşa ekranında bir işin yürüdüğü, diğerlerinin henüz başlamadığı ayrı görünür. Bu kullanılabilirlik değişikliği, dolu sıra sayısını ya da oyun bekleme süresini düşürdüğü iddiası değildir.
