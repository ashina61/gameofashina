# Divanhane güneyi · zemin denemesi

İlk çalışma, boyalı arazinin üstüne ayrı bank, çömlek ve lavanta koyuyordu. Oyuncu bu yaklaşımı yapmacık buldu. Bu taslakta o üç nesne kaldırıldı ve yeni yol, döşeme cebi veya dikdörtgen zemin çizilmedi.

Yeni omuz çizimi, mevcut 1-1 arazi dokusunun küçük, kuru bölümüne işlenir. Ana taş sokağın çizgisi, dere, köprü, bina/arsa kimlikleri ve oyun kuralları korunur. Aktif şehir motoru ve yüklenen arazi parça sayısı aynıdır. Tek değişen görsel 1590×996 WebP; eski 915.022 bayt, yeni 942.898 bayt. Sınırlı alan dışında sıkıştırma farkı RGB kanal başına ortalama 1,10/255; parça kenarında 1,0/255. Hareket eden parça veya ek sahne katmanı yok.

Önce gündüz/yaz kompozisyonu doğrulanır. Kış, kar, gece ışığı ve serbest dekor yerleştirme bu taslağın parçası değildir. 2.10 için şehir geneli henüz kapanmış sayılmaz.

## İkinci geçiş · meydandan sokak kenarına

Aynı arazi parçasında, meydan ile sokağın birleştiği kuru omuz iki alçak bitki grubu ve aralıklı küçük taşlarla sadeleştirildi. Bunlar sahneye eklenen nesneler değil, arazi görselinde boyalı ayrıntılardır. Yerleşimin sokağı, ağaçları, taş döşemesi, köprüsü, bina arsaları ve yürüyüş geometrisi değişmedi.

Doğal dağılmış kenar 33.364 yerel pikselde işlendi. Dosya ilk taslaktaki 942.898 bayttan 939.798 bayta indi. Müdahale dışındaki ortalama RGB farkı 0,68/255, parça kenarında 0,61/255. İki müdahalenin kaynak özeti ve kapsamı arazi kaydında tutulur. Sokak ve meydan aynı zemin dokusunu kullanmaya devam eder; ayrı istek veya sahne nesnesi eklenmedi.

## Köprü ve açılış doğrulaması

Kuzey köprüsü, dere ve kıyı çalıları yerinde bırakıldı. Yakın görünümde iki taş yol ucu zaten köprüyle birleşiyor; yeni taş, yol kolu veya bitki katmanı eklemek gerekmiyor. Köprüyü taşıyan `1-2.webp` ve kalan yedi parça 0.195 ile bayt bayt aynı. Referans farkı yalnız Divanhane güneyindeki `1-1.webp` üzerinde.

`node --import tsx tools/plaza-reopen-qa.cjs`, gerçek şehirde 360/390/430 px köprü görüntülerini ve 900×550 genel görünümü kaydeder. Aynı tarayıcı oturumunda ikinci sekme kaydı **yeniden tohumlamadan** açılır; şehir, Divanhane seviyesi, Medrese seviyesi ve arsa değişmez. Dokuz harita dosyasının gerçek tarayıcı yanıtı içerik özetine göre doğrulanır; eski bank/çömlek/lavanta istekleri görülmez. Medrese'nin üçüncü arsadaki yol bağlantısı ve dokunma hedefi de korunur. Görsel karşılaştırmada aynı uygulama çıktısı üzerinde 0.195'in özgün `1-1.webp` dosyası kullanıldı; bu yalnız zemin farkını ayırır, fiziksel cihaz veya çevrimdışı servis işçisi testi değildir.
