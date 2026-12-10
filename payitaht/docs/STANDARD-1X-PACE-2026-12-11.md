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
