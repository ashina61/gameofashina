# Ada, orman ve maden — 0.86.0 / SW98

Adem'in 10 Ekim düzeltmesi: dört ek boşluk ormanda değil, **adanın genel yerleşiminde**. Ada tasarımını orman/maden sayfalarından ayrı bir kapsam olarak yeniden kur. Şehir içindeki 23 arsa ve deniz yuvaları bu talep değildir.

Yeni `settlement-map-v2.webp`: geniş doğal teraslar, kıvrımlı kireçtaşı yollar, zeytin/servi, kayalık yükselti ve turkuaz kıyı. Mevcut şehir/maden/orman/NPC/rakip yerleri `island-layout.json` içinde yeni araziye yerleşir. `reserved` tam dört boş açıklıktır; buralara bina/NPC konmaz. Küçük canlı sancak/numara işaretleri resme gömülmez. Yeni kolonileşme, çok oyunculu kapasite veya kayıt şeması eklenmez.

16 ada, aynı okunabilir oyun arazisini kullanır; ad/kaynak/harika/NPC/rakip verileri seçilen adadan gelir. Dünya haritasındaki 16 ayrı silüet korunur. Harita ilk açılışta iki eksende alana sığar (fitContain); dört açıklık küçük telefonda da görünür. Harita kamerası yalnız ada alanını büyütür; üst/alt HUD aynı kalır. Harita üstünde kısa isimler, tam erişilebilir düğme isimleri ve mevcut hedef panelleri vardır.

Orman ve maden `island-register.tsx`: onaylı gerçek ceviz/parşömen/pirinç atlasları, kırmızı ipek sekme/ana eylem, ayrı 80 px orman, taş ocağı, kahve hasadı, kristal ve kükürt sahneleri, yuvarlak geri/çarpı ve işçi kontrolleri. Üretim: görevli/kapasite, gerçek şehir çarpanlı üretim, stok/kapasite, ambar dolu uyarısı ve mevcut Onayla/Geri al ataması. Gelişim: bağış ilk blok; toplanan ve eksik gerçek kereste, araştırmayı içeren sonraki kapasite, bağış miktarı/engeli ve en yüksek seviye. Eşik üstü bağış bir sonraki seviyeye gider, son seviyede fazla kereste döner.

Madende Lüks ambarı, Çarşı tüccarı ve Adanın harikası açılır defterlerdir; önceki eylemler erişilebilir. Tüccar gerçek işlem limiti ve akçe bedelini gösterir. Harika önceki TemplePanel komutlarını kullanır. Kapasite/bağış ekonomisi ve komutlar değiştirilmez.

Çizim/prompt kaydı: `island-art.json`. Gerçek ekranlar `mockups/island-*.webp`; doğrulama `ISLAND-VALIDATION.md` ve `island-qa-report.json`. Bu bölüm yayınlandıktan sonra Adem'in değerlendirmesinde dur.

## Mercan pilotu — 4.01
Dünya simgesindeki lagün Ada yakınına taşındı: güneydoğu mercan sığlığı açık bir koya dönüşüyor. Boyalı kara ve su tek 600×800 şeffaf WebP'de; bağımsız yol veya su yaması yok. Dünya simgesi, kaynaklar, şehir/maden/orman/NPC koordinatları ve kayıt yapısı değişmiyor. Mercan'ın 2. ve 4. yerleşim işaretleri kıyı yerine karayı gösterir; dört işaret de aynı koloni şartlarına gider. Görsel, mevcut Mercan haritası ve dünya simgesi referanslı üretken düzenlemedir; küçük profilin dört yerleşim işaretini ve mobil dokunuşu sınayan `tools/island-geography-qa.cjs` eklendi. Diğer 15 ada bu pilot kapsamına girmez.

## Özgün Mercan kıyısı — ada yerleşimi
Mercan'ın yakın plan resmi baştan, yalnız Payitaht için çizildi; dış oyunun görselleri veya geometrisi alınmadı. Sağda açık lagün, kuzeybatı koyu, batı burnu, doğu terası ve güneyde Mercan yarımadası farklı kuru açıklıklara sahip. Dünya simgesi aynı çizimden türetildi. Bayraklar kompakt, 44 px dokunma alanlı; ad seçili koloni panelinde okunur. Ada içi kaynak/yerli yapı işaretleri yeni arazinin kuru yüzeylerine oturur. İmparatorluk kuralları (tek oyuncu şehri/ada, maliyet, liman/Saray önkoşulları) aynı. Mercan'da açık kıyı yerini seçip onaylayan oyuncu gerçek kolonisinin konumunu belirler. Yeni isteğe bağlı `coastalSite` alanı yalnız bu yerleşim seçimini saklar; eski Mercan kayıtları kuzeybatı koyuna düşer ve diğer adaların kayıtları değişmez. Dolu yerin bayrağı yerine şehir görünür.

Mercan yerleşim rötuşu: Mercanköy lagünün öbür yakasındaki doğu kıyısına alındı; seçilmiş oyuncu kolonisi taşınmaz. Kara Koy lagünün kuzey yakasında, Karacalı iç açıklıkta, üretim noktaları ayrı iki terasta. Noktaların tabanı görselin altına hizalanır, etiket ayrı durur; böylece uzun yazı yapıyı araziden kaydırmaz veya komşu noktanın dokunmasını engellemez. Kontroller: kuru zemin, taban hizası, gerçek isabet ve kurulmuş kıyı şehriyle rakibin ayrımı.

Mercan'a özgü ada ölçeğinde yedi yeni çizim: oyuncunun koloni kümesi, Mercanköy rıhtımı, kahve terası, oduncu açıklığı, Dağ Hisarı, Karacalı ve Kara Koy. Hepsi aynı özgün görsel setinden, kuzeybatı ışığı ve kireçtaşı/ahşap paletinden gelir. Ada ekranı artık şehirdeki Divanhane görselini küçültüp kullanmaz; şehir ekranı ve seviye çizimleri değişmez. Kahve madeni adı Ada görünümünde ve önizlemesinde Kahve yatağı oldu. Görseller isteğe bağlı çevrimdışı pakete girer; ada konumları, koloni seçimi ve kayıt aynıdır.
