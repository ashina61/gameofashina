# Koloni ve araştırma temposu · Taslak

Referans: [Ikariam, Genişleme / Saray / Valilik](https://forum.ikariam.gameforge.com/forum/thread/103511-starthilfe-wie-fange-ich-neu-an/). Araştırma genişleme yetkisini, Saray kaç koloni yönetilebileceğini belirler. Valilik, ana şehir sayısına göre kolonideki üretim kaybını azaltmaya devam eder. Ikariam’ın süreleri ve sayı değerleri kopyalanmaz.

- Eski Payitaht’ta Genişleme zorunlu değildi; tamamlandığında gereken Saray seviyesinden bir eksiltiyordu. Yeni öneride Medrese 3, Pusula, 300 ilim ve 30 dakikalık Genişleme tamamlanır. Her **bitmiş** Saray seviyesi bir koloni sağlar; mevcut şehir sınırı ve kendi şehirlerinden ada başına bir şehir kuralı korunur. Yuva sayısı ayrı şeydir.
- İlk bedel 1.100 akçe + 1.500 kereste ve 3 boş gemi olarak kalır; ikinci 1.650 + 2.250, üçüncü 2.200 + 3.000. İlk Saray ve Divanhane 1–10 hızına dokunulmadı. Sonraki Saray kademelerinde 24/48/108/120 saat alt sınırları, Divanhane 10 sonrasında kademeli saat tabanı var. Başlamış işlerin kaydedilmiş bitiş anı, mevcut şehirler ve kayıt şeması değişmiyor.
- Harita, karşılaştırma, Saray sicili ve genişleme planı motor kurallarıyla uyumlu. Kilitli deneme erzak harcamaz. Daha yüksek seviye, başka ada seçerek atlanamaz.

## Ölçüm ve açık denge

`node --import tsx tools/pace-sim.ts`: eski tek şehirli aktif senaryoda Divanhane 20 gün 2’de, gün 7’de seviye 27. Öneride sırasıyla gün 10 ve seviye 18. Günde üç girişte gün 7’de her iki durumda seviye 14; günde bir girişte her iki durumda seviye 8. Bu tahmin değil, aynı önceliklerle aynı motorun simülasyonu. Aktif profil için Divanhane 20 henüz önceki uzun vadeli 30. gün hedefini tutturmuş sayılmaz.

`node --import tsx tools/expansion-pace-sim.ts`: ilk 30 gün, üç giriş sıklığı ve iki mevcut rakip temposu; gerçek araştırma, inşa, ikmal ve kuruluş komutları.
| Rakip temposu / giriş | Genişleme | 1. koloni | 2. | 3. | 4. |
| --- | ---: | ---: | ---: | ---: | ---: |
| Normal / aktif | 1 | 1 | 2 | 4 | 8 |
| Normal / günde 3 | 2 | 2 | 3 | 6 | 13 |
| Normal / günde 1 | 6 | 18 | 19 | 26 | — |
| Sakin / aktif | 1 | 1 | 2 | 4 | 8 |
| Sakin / günde 3 | 2 | 2 | 3 | 6 | 12 |
| Sakin / günde 1 | 6 | 6 | 7 | 11 | 17 |

Normal tempoda günde bir girişte gecikme araştırma sayacından ibaret değil. 10, 12, 14 ve 16. gündeki yatırımlar öncesi işgal akçe hazinesini boşalttı. Sakin senaryoda aynı profil bunu yaşamadı. Dolayısıyla ilk koloni garantisi veya ekonomi dengesi tamamlandı denmez. Sonraki ölçüm: ilk koloniye kadar seyrek girişte rakip tepkisi ve ikmal; koruma/diplomasi seçeneklerini aynı kayıt ve giriş sıklığında karşılaştır. Üretim oranlarına, rakip saldırılarına ve Valilik formülüne bu taslakta dokunulmadı; mağaza/canlı yayın yok.

## Erken işgal deneyi (ayrı öneri)

Normal ve Sakin tempoda yalnızca tek şehirli, kışkırtılmamış yeni imparatorluk için kendiliğinden savaş ilanı birinci koloniye veya yedi güne kadar ötelenir; hangisi önce gelirse. Oyuncunun tetiklediği düşmanlıklar, açık hizip savaşı, mevcut saldırı/işgal ve Hareketli mod değişmez. Tek şehirli Normal senaryoda günde bir girişle ilk koloni gün 18 → 6, ikinci 19 → 13, üçüncü 26 → 17, dördüncü 30 güne erişilemedi → 26. Aktif, günde üç ve tüm Sakin kolonileşme tarihlerinde bu tekrarda değişiklik yok. Bu, ilk oyunu işgalden koruyan bir pilot; daha sonraki haraç ve savunma dengesini çözmüş sayılmaz. Bir haftalık üst sınırın, erken koloninin, kışkırtmanın, ve Hareketli mod karşı örneğinin motor regresyonu eklenmiştir.

## İkinci koloni için müdahale penceresi (taslak deneyi)

İlk hafta koruması beş tarih örneğinin tamamında ilk koloniyi 6. güne getirdi. Ama yalnız bu korumayla ikinci koloni 7–29. gün arasında değişti. İkinci parçayla, Normal/Sakin'de ilk 14 gün içinde en fazla iki şehri olan birine kışkırtılmamış savaş ilanı 24 saat önce bildirilir; saldırı yine gerçekleşir. Açık düşmanlık/hizip savaşı, hareketli mod, daha büyük imparatorluklar ve daha geç dönemler eski 2 saat kuralını korur. Gerçek varış, mektup ve şehir günlüğü aynı sayıyı kullanır.

Normal, günde bir giriş, Aralık 1/5/10/15/20: ilk koloni koruma+bildirimde beşinde de 6, ikinci beşinde de 7. Üçüncü koloni 14/10/12/12/28; sonraki dengede iyileşme her örnek için garanti değil. Etkileri simülasyon profilidir, canlı davranış ölçümü değildir.
