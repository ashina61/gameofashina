# Payitaht · standart 1× deneme dünyası

Referans: [Gameforge, Infinite Horizons – Town Hall verileri](https://forum.ikariam.gameforge.com/forum/thread/108303-versjon-13-0-0-infinite-horizons-milestone-2/), [Gameforge orman üretimi örneği](https://forum.ikariam.gameforge.com/forum/thread/97852-christmas-contest-2023/) ve [Akademi kılavuzu](https://forum.ikariam.gameforge.com/forum/thread/67757-tutorial-academia-3/). Hız sunucusu ve satın alınan hızlandırma yok.

- 31 Divanhane yükseltmesinin çıplak kereste/mermer/süre değerleri Gameforge tablosundan. Örnekler: Sv.2 119 kereste / 458 sn; Sv.10 3.317 kereste, 2.085 mermer / 4.938 sn; Sv.20 38.944 kereste, 40.916 mermer / 35.833 sn. Payitaht akçeyi ve kendi araştırma/indirimlerini koruyor. Medrese, Saray, Ambar ve Payitaht’a özgü diğer binalar uyarlama eğrileri: tek tek Ikariam değerleri oldukları iddia edilmez.
- Saatlik net üretim, atanmış işçi ve boşta vergi nüfusuna bağlı. Bir temel işçi/âlim bir saatte bir kereste/maden/ilim; âlim maaşı ve boşta nüfus vergisi ayrı. Negatif net akçe mevcut stoğu azaltır ama eksi bakiye yazmaz. Stok tavana varıncaya kadar çevrimdışı üretim sürer. İşçi seçimi ekonomik karar olmaya devam eder.
- Araştırma yeterli puanla açılır, puan düştükten sonra 30 saniye daha beklenmez. Kaydedilmiş bir araştırma veya inşaatın bitiş zamanı değiştirilmez. Eski kayıtta alan yoksa eski tempo olduğu gibi devam eder; yeni 1× test kaydının başkenti ve kolonileri aynı tempoyu paylaşır. Deneme yapı bayrağı yalnız yeni QA oyunlarını açar.
- Yerel 1× uyarlama: yapay rakipler 5 saat yerine 36 saatte bir seviye alır; işgal/abluka kesintileri daha düşük saatlik gelirle uyumlanır. Bu, Ikariam’ın bir kuralı değil Payitaht’ın çevrimdışı yapay rakipleri için uyarlama. Erken uyarı süreleri ve gerçek oyuncu kaydı değiştirilmez.

## 30 gün, Normal dünya; aynı oyuna giriş düzenleri

`node --import tsx tools/standard-pace-audit.ts` gerçek motor komutlarıyla çalışır. Tek başlangıç tarihi, seçilen yatırım dizisi, para/kereste ve harcama kararları; tüm oyuncuları temsil etmez.

| Giriş | Eski / 1× ilk koloni | Eski / 1× 7. gün Divan | Eski / 1× 30. gün Divan |
|---|---:|---:|---:|
| Aktif | 1 / 4 | 15 / 5 | 19 / 10 |
| Günde üç | 3 / 4 | 10 / 4 | 19 / 12 |
| Günde bir | 7 / 7 | 5 / 6 | 13 / 11 |

1× ikinci koloni 6/6/8. gün, üçüncü 18/8/12. gün. Günde bir girişte bir kuruluş denemesi, komut sırasında değişen dünya nedeniyle güvenli biçimde reddedildi. Giriş sayısı tek başına sonucu açıklamıyor. Bir sonraki ölçümler: aktif strateji niçin 3. koloniyi geç kuruyor; Ambar ve lüks üretim yatırımları, donanma maliyeti, birden çok başlangıç tarihli regresyon. 1× canlı oyun veya tüm dengelerin bire bir kopyası değildir.

## Üçüncü koloni: bütçe duyarlılığı

`node --import tsx tools/standard-pace-audit.ts --colony-diagnostics`: beş Aralık başlangıç günü × üç giriş profili × iki plan = 30 simülasyon. İkinci koloniden üçüncüye kadar her oturumda Saray, boş gemi, akçe, kereste, kuşatma ve Ambar tavanı ayrı sayılır. Aynı oturum birden fazla eksiğe girebilir. Karşılaştırma, sadece bu dönemde hedef net akçeyi 45'ten 90/saat'e çıkarıp önce âlim, sonra maden ve orman sayısını azaltır. Üçüncü koloniden sonra Saray 4 modelde hedeflenmediği için daha sonraki koloniler hakkında sonuç çıkarılmaz.

| Giriş | Üçüncü koloni, temel (beş başlangıç) | Bütçe ayıran |
|---|---|---|
| Aktif | 7 / 7 / 18 / 14 / 20 | 7 / 7 / 10 / 10 / 9 |
| Günde üç | 8 / 8 / 8 / 8 / 8 | 8 / 9 / 8 / 8 / 8 |
| Günde bir | 10 / 10 / 12 / 14 / 23 | 10 / 10 / 10 / 10 / 10 |

10 Aralık aktif temel planda üçüncüye kadar 378 oturumun 377'sinde akçe, 319'unda kereste eksikti; 149'u kuşatma altındaydı; boş gemi veya Ambar kapasitesi eksiği hiç görülmedi. 5 Aralık'taki günde üç profilinde daha fazla vergi payı keresteyi geciktirerek bir gün kaybettirdi. Bu bir ayar seçeneği, oyun komutu değil: hiçbir gerçek kayıt yazılmadı. Sabit 90 hedefini veya genel fiyat/süre değişikliğini uygulamak yerine, eldeki net akçe/kereste ve gerekirse haracı görünür kılmak ve sonrasında oyuncu seçimini ölçmek gerekir.

### Orman geliştirmesi

[Gameforge 13.0.0 FAQ, Sawmill – Forest](https://forum.ikariam.gameforge.com/forum/thread/108303-versjon-13-0-0-infinite-horizons-milestone-2/) örnek tablosu: 1–25. orman kademeleri için yeni kapasite, kereste ve süre sütunları. Örneğin 1→2: 499 kereste, 1.457 sn, tamamlanınca 30→40 oduncu. 2→3: 906 kereste ve 2.056 sn. Bu yalnız 1× yeni deneme profilinde, ayrı ada sayacı; şehir inşaatından yer kaplamaz. Artan bağış sonraki seviyeyi karşılayabilir ve son seviye için gerekmeyen miktar düşülmez. Çevrimdışı ilerler ve eski kayıtta bağış hâlâ önceki kuralla çalışır. Tablonun tamamı için yayıncı, oyundaki değerlerin küçük farklar gösterebileceğini belirtir. Lüks maden ayrı Payitaht eğrisi olarak kalır.

### Koloni seferi

1× denemesinde Saray/Genişleme ve ikmal koşulları korunur. Kuruluş artık düğmeye basıldığı anda gerçekleşmez. Hedef/arsa ve gerçek varış zamanı kayda yazılır, 3 ticaret gemisi ve başkentte 1 sefer hakkı tutulur; erzak yalnız kalkışta alınır. Oyuncu başka adayı gezebilir ancak ikinci gemi gönderemez; gemiler gerçek varışta serbest kalır ve şehir seçimi zorla değişmez. Yakın ve uzak rota beklemesi Payitaht haritasından, liman yüklemesinden ve yolculuk bonuslarından türetilir: yayımlanmış Ikariam süreleri veya kolonileşme ikmal miktarı olarak sunulmaz. Eski hızlı kayıtların anında kolonisi ve liman akışı değişmez.

Aynı beş başlangıçta, seyrek oyuncunun ilk oynayabildiği koloni günü 7→8, ikinci 8→10. Aktif ilk iki koloni için aynı günler korundu (3–4 ve 5–6). Günde üç profilde tatil/dönem etkisine göre ilk iki varışa erişim 3–5 ve 5–7. Karşılaştırma, oyuncunun ilk gördüğü oturumu esas alır; gemi bunun daha öncesinde kendi kayıtlı saatinde varabilir. Araç kesin varış gününü ayrıca verir. Bu kontrollü denemedir, 1× dünyasının her stratejisini temsil etmez.

1× dünyalarında ilk Saray da Genişleme araştırması bitmeden sıraya konulmaz. [Gameforge forumundaki başlangıç kılavuzu](https://forum.ikariam.gameforge.com/forum/thread/103511-starthilfe-wie-fange-ich-neu-an/) Genişleme’yi Saray ve koloniden önce gösteriyor. Saray ekranı engel ve araştırma defteri bağlantısını gösterir; düğme araştırma başlatmaz. Önceden sıraya alınmış işler iptal edilmez. Saray'ın uyarlama süreleri resmi değerler değildir.

Saray'ın Genişleme şartı da açıkken, beş tarihte ilk koloniye erişim aktif 3–5, günde üç 4–5, günde bir 8. gün; ikinci koloniye erişim sırasıyla 5–7, 5–7 ve 10. gün. Aktif üçüncü, vergiyi öne almayan yollarda 7–29. güne yayılıyor; aynı örnekte akçe biriktiren yol 7–10. gün. Günde bir girişli oyuncuda üçüncü 13–21 aralığı, bütçeli yolda beşinin de 13. günü. Bunlar araçtaki kontrollü oturumlar ve sadece test profili: taslak oturmadan günleri tüm oyuncular için hedef saymamak, kuşatma/akçe açığını göstererek oyuncunun kendi tercihini desteklemek gerekir.

### Yeni oyun, ilk koloni yönü

Yeni 1× oyunda boş adaya dokununca eski metin henüz bulunmayan Medrese’den
Pusula ve Genişleme istemekteydi. Harita artık gerçek ilk engeli söyler:
Divanhane 2 (gerekirse inşaatı bekle), Medrese 2 ve Pusula, Medrese 3 ve
Genişleme. Saray, liman, gemi ve erzak koşulları yine ayrı görünür. Bu bir
yönlendirme düzeltmesi; süre, fiyat, kaynak ve eski kayıt davranışı değişmedi.

Otomasyon: `node tools/standard-first-session-qa.cjs` ve 1× statik yapı.
360/390/430 px, gerçek başlık formu ve Harita, kaynak/kayıt tohumlaması ve
QA gezinme kancası yok. Eski pilot 360’ta erişilemeyen Medrese metniyle
kaldı; düzeltilmiş sürüm üç genişlikte de geçti. Motor: 521/521.

### Sadece filo fiyatı: uygulamadığımız kalibrasyon

Bağımsız yerel A/B: 5 başlangıç tarihi × 3 giriş sıklığı × 2 bütçe
stratejisi, her kolda 30 koşu. Değişen tek parametre yeni 1× oyunlardaki
geminin fiyat eğrisiydi. İlk üç bedel 480/550/630 yerine 480/897/1326
(güncellenmiş [topluluk ölçümü][ship-prices]); +1.043 akçe toplam.

| Başkent önceliği | İlk koloni (5 tarih) | İkinci koloni (5 tarih) | Üçüncü koloni (5 tarih) |
| --- | --- | --- | --- |
| Aktif | iki kolda da 3/3/5/5/5 | 5/5/7/7/7 → 5/5/11/9/9 | iki kolda da 7/7/18/29/24 |
| Günde 3 | iki kolda da 4/4/5/5/5 | iki kolda da 5/5/7/7/7 | 8/8/10/10/10 → 8/8/14/10/24 |
| Günde 1 | iki kolda da 8/8/8/8/8 | iki kolda da 10/10/10/10/10 | 13/15/13/15/21 → 13/20/17/27/23 |

İlk koloninin erken hızını değiştirmedi; bazı orta oyun başlangıçlarını
çok daha oynak hale getirdi. Bütçe ayıran günde bir profilde ise üçüncü
koloni 13/13/13/13/13 → 13/12/12/12/13. Bu nedenle fiyat eğrisini tek başına
**uygulamadık**. Gemilerden başka eski oranlara sahip olan liman yüklemesini
ve teslim süresini ayrı test et. [Gameforge’un normal sunucu Liman
örneği][trade-port] (2023) seviye 1–7 yükleme hızı ve inşa süresi veriyor;
güncel süresini ayrıca doğrula. Maliyet veya ekonomi uyumu ilan edilmedi.

[ship-prices]: https://forum.ikariam.gameforge.com/forum/thread/111880-manual-custos-de-ouro-e-ou-ambrosia-dos-navios-de-transportes-3/
[trade-port]: https://forum.ikariam.gameforge.com/forum/thread/97852-christmas-contest-2023/?postID=1173098

### Liman ve oyuncunun kendi şehirleri arasında yük

[Gameforge’un normal Liman örneğindeki][trade-port] 1–7 yapım ve yükleme
satırları 1× denemesinde kullanılır. 8+ eğrisi, mesafeye dayalı deniz süresi,
koloni erzağı ve eldeki 1× bonuslar Payitaht uyarlamasıdır. NPC pazarı ve
daha önce açılmış seferler değiştirilmez. Haritacılık yalnız seyri kısaltır;
yabancı kültür araştırması yüklemeye uygulanan mevcut çarpanını korur.
Yeni 1× nakliyede yük ilk onayda ayrılır ve filo rezerve edilir; yükleme
bitene kadar harita işareti iskelede kalır. Yüklemenin sonu ve varış
kaydedilir, liman inşaatı bunları geriye dönük değiştirmez. Eski kayıt
daha önceki nakliye hızını kullanır. Fazla dolu varış ambarı davranışı aynı.

30 senaryoda (beş başlangıç, üç giriş düzeni, iki bütçe tercihi) oynamaya
başlanan ilk iki koloni günleri, önceki 1× prototip aralığından çıkmadı:
aktif 3–5 ve 5–7; üç giriş 4–5 ve 5–7; tek giriş 8 ve 10. İki erken
başlangıçta aktif üçüncü koloninin ilk oynanabilir girişi 7→8. Aktif temel
stratejinin zayıf tarihleri 18/29/24 olarak kalıyor; bu deney tek başına
genel ekonomi dengesinin kabulü değildir. Ayrı iki ve üç şehirli
nakliye kontrolleri zaman, yük, tek teslimat ve filo iadesi üzerine.

### 1× bağımsız yerleşim ganimeti

Normal üretim saatlikken bağımsız yerleşim ganimetinin eski 45 dakikalık
yenilenmesi saat başına tekrarlı kaynağı fazlaca öne çıkardı. 1× için
denenen Payitaht kuralı: Karaçalı'nın ilk öğretici galibiyetinde eski havuz,
diğer ve tekrarlı bağımsız hedeflerde %35 havuz ve 8 saat yenilenme.
Sefer süresi, asker gücü, rakip hükümdar ganimeti ve eski kayıt ekonomisi
değişmedi. İlk rapor, kayıplar ve yükün bir kez düşmesi test edildi.
Rakamlar bire bir Ikariam değildir; [topluluk savaş rehberi][barbarian]
yalnızca tekrarlı zafer sonrası hedefin güçlenme yönünü destekleyen referans.

Yedi günlük kontrol (sabit başlangıç, yeni asker basılmadı, aynı Karaçalı
hedefi, üç giriş aralığı, erken ve gelişmiş iki ordu): İlk zafer 25 mızrakçıda
414 kereste/276 akçe ve 2 kayıpla değişmedi. Gelişmiş orduda ilk zaferden
sonra toplam kereste, saatte bir girişte 4.956 → 302; sekiz saatte bir
4.578 → 2.362; günde bir 4.578 → 2.362. Erken ordunun günde bir ikinci
ganimeti 252 kereste olarak kaldı. Sonuç aynı oyuncunun 30 günlük gerçek
oyunu değildir; ganimet masrafını veya farklı hedefleri modellemez.

[barbarian]: https://forum.ikariam.gameforge.com/forum/thread/78470-kater-s-barbarian-battle-guide/?postID=1058537

Ayrı 30 koşuda `--claim-city-goals` sırf tamamlanan mevcut şehir
fermanlarını, gerçek tek seferlik `claim` komutuyla topladı (günlük hediye,
ordu veya ilave para eklenmedi). İlk iki koloninin günleri değişmedi.
Başkent odaklı aktif üçüncü koloni 8/8/18/29/24 → 8/8/10/10/10;
günde bir üçüncü koloni 13/15/13/15/21 → 13/13/13/13/13. Mevcut
ödüllerin oyuncuya düzgün görünmesi, aniden akçe basmaktan daha iyi seçenek.
7. gün Divanhane bu stratejilerde 4–6. seviyede kaldı.

### 1× rakip pazarı ve teslimat

Limanın yeni temposu yalnız kendi şehirlerimize uygulanırsa rakip pazarı
kısa yol olur. 1× alımları gönderen rakibin baz liman hızında yükler ve
aynı deniz mesafesi eğrisini kullanır. Satışta oyuncunun limanı yükleme
hızını belirler; yeterli ticaret gemisi onaydan bedel dönene kadar başka
işe verilemez. Ticaret bedeli, yük miktarı ve teklifler değişmedi.
Dünya haritası gidiş ve dönüşü saklanan zaman damgalarından gösterir.
Rakip limanı için 1. seviye sabit kabulü ve mesafeler Payitaht denge
kararıdır, doğrulanmış Ikariam fiyat ve rota tablosu değildir.
Eski kayıtların teklif süreleri ve önceden açılmış ETA'lar aynen kalır.
Mevcut ferman ödülleri zaten navigasyonda hazır rozetiyle gösteriliyor;
ekonomi deneyi için tutarlar değiştirilmedi veya otomatik ödül eklenmedi.

### Âlim maaşları ve akçe açığı

Bu, Payitaht'ın 1× bütçe kuralıdır; Ikariam'da sıfır bakiyedeki
yaptırımın bire bir karşılığı olduğu iddia edilmez. Âlim maaşının bütçeye
dahil edilmesi için [Gameforge forumundaki moderatör açıklaması][upkeep] bir
referanstır. Akçe, açık oluştuğunda önce mevcut stoktan düşer. Stok tükenirse
diğer mevcut bakım giderlerinden sonra şehrin karşılayabileceği maaş payı
kadar ilim üretilir. Ücret bütçesi tamamen biterse ilim durur. Görevliler
silinmez, maaşa kaynak sağlandığında üretim kendiliğinden döner. Eski
hızlı kayıt ve araştırma fiyatları bu değişiklikten etkilenmez.

Sabit örnek: 45 âlim, saatte 75 akçe net açık, başlangıçta 30 akçe.
Kasa 24 dk sonra tükenir; 12 saat sonunda önceki 540 yerine 395 ilim
birikir. Aynı bütçede 12 ayrı saatlik adım ile tek 12 saatlik adım
aynıdır. Pozitif/karşılanabilir akçe, tamamen karşılanamayan maaşlar,
geri yükleme ve maaşın yeniden karşılanması ayrıca test edilir.
Dört uzmanlaşma yolu × beş başlangıç günü × üç giriş düzeniyle 60 normal
bütçe koşusunda karşılaştırılan araştırma, Divanhane ve koloni günleri
değişmedi. Bu grup, oyuncunun vergi gelirini saat başına 45 akçe civarında
tutmayı seçtiği kontrollü senaryolardır, her olası bütçe kararı değildir.

[upkeep]: https://forum.ikariam.gameforge.com/forum/thread/96826-gold-issue/

### Orta ve ileri araştırmalar: ilk koloni değil uzmanlaşma gecikir

[Gameforge forumunda paylaşılan 2026 araştırma tablosu][late-study],
Genişleme'nin ilgili bütün önkoşullarla 522 puan, Deneyler'in ise tek
başına 21.360 puan olduğunu gösteriyor. Bunlar farklı Medrese kapasitesi
ve ağaç yapısındaki Payitaht'a aynen taşınmadı. Deneme, her eşdeğer ileri
konuda mevcut fiyat ile referans fiyat arasındaki oranı 0,4 kuvvetiyle
uygulayıp tutarı onluğa yuvarlar. Sonuçlar bir Payitaht kalibrasyonudur,
Ikariam araştırma maliyeti veya takvimi değildir. Başlangıç dersleri,
Pusula, Genişleme ve eski kaydın bütün fiyat/sayaçları değişmez.

Dört çalışma yolu, beş başlangıç tarihi, üç ziyaret sıklığı. Her iki kolda
mevcut başarı ödülü normal emriyle toplanıyor, önce Genişleme hedefleniyor,
eksik kristal için mevcut Çarşı normal kuralıyla ve eldeki yükseltme
bütçesi korunarak alım yapılıyor. Aşağıdaki aralıklar sadece bu 30 günlük
oturumlardan, her teknoloji için 15 koşu:

| Araştırma | Değişiklik öncesi | 1× ayarlı aday |
|---|---:|---:|
| Bürokrasi | 5–12. gün, 15/15 | 8–17. gün, 15/15 |
| Top Dökümü | 5–12. gün, 15/15 | 19–29. gün, 15/15 |
| Dalgıç Gemisi | 5–10. gün, 15/15 | 12–22. gün, 15/15 |

Genişleme ve ilk koloni tarihleri 60/60 aynı. İkinci koloninin tarihi
59/60 aynı; tek denizcilik örneği 26→27. 0,5 ile daha sert koşulda
Top Dökümü 30 gün içinde 0/15 erişildiği için o aday kullanılmadı.
Ayrıca aynı iki uzmanlaşma yolunu 60 güne uzatınca Buhar Makinesi 15/15
senaryoda 29–45. gün, Lagari Roketi 15/15 senaryoda 17–45. gün
görüldü. Bunlar oyunun sonunun erişilemez olmadığına dair kontrollü
örneklerdir. Daha çok koloni, rakip pazar, kristal deneyleri ve çeşitli
lonca tercihleri aynı takvimi izlemek zorunda değildir.

[late-study]: https://forum.ikariam.gameforge.com/forum/thread/116599-tabela-de-custos-dos-n%C3%ADveis-de-pesquisa-3/?postID=1333502#post1333502
