# Şehir, ada, dünya ve faaliyet geri bildirimi

6 Aralık 2026. Kullanıcının bu konuşmada verdiği liste esas alınır. Bir alt işin bitmesi bütün görsel alanın bittiği anlamına gelmez.

| İstenen | Tamamlanan | Kalan |
|---|---|---|
| Dört boş alan bayrağı | Yerleşim/koloni şartları açılır; ada başına tek şehir kuralı açıklanır | Harita nesnelerinin ortak seçim dili |
| Dünya gemi/savaş işaretleri | Gerçek görev, hedef, süre ve ilgili deftere/adaya geçiş | Yoğun hareketlerde okunurluk |
| Farklı ada coğrafyaları | 16 ayrı ada resmi bağlı | Nesnelerin zeminle bütünlüğü |
| Deniz ve stratejik bilgi | Deniz sadeleşti; adalar, seçili kıyı ve rota büyüdü/belirginleşti | Kalabalık imparatorlukta sahiplik/kaynak/hareket hiyerarşisi |
| Bina kimliği ve ölçek | Ad/seviye etiketleri, ortak şehir/menü görsel seçicisi, yeni bina çizimleri; Marangoz ve Kara Pazar da eklendi | Arazi–bina doluluk dengesi, bütün türlerde işlev ayrımı, seçili binada güncel üretim ve işe özel ana eylem |
| Faaliyet animasyonları | Gerçek işçi/sıra/filodan yaşam planı; mesafeye bağlı adım/yük hareketi | İş yerinde çalışma, yükleme/boşaltma, inşaat hareketlerinin ayrı görsel davranışları |

## Bu sürümün düzeltmesi

Diğer adalardaki maden ve orman genel ada bilgisi yerine kendi kaynak panelini açar. Kendi kolonimizde seviye, çalışan/kapasite, üretim ve dolu ambar uyarısı gösterilir. Orman hızı bonuslar öncesi temel üretim diye açıkça adlandırılır. Seçilen kaynak konturla vurgulanır.

“Madeni yönet / Ormanı yönet” ilgili şehri etkinleştirerek doğrudan o kaynağın işçi yönetimini açar. Koloni olmayan adada kaynak açıklaması ve koloni şartlarına geçiş vardır. Kaynak, yerleşim ve rakip seçimi eski bilgi panelini temizler; ada seçicisi de seçimi sıfırlar.

Kayıt biçimi, ekonomi katsayıları, arsa konumları ve bina sanatı değişmedi. Önceki geçici çalışma alanında kalan değişiklik, güncel 0.167 tabanına yeniden uygulandı; sürüm 0.168/SW189 olarak ayrıldı.

## Doğrulama kapsamı

Genişletilen `tools/map-interaction-qa.cjs` üç telefon genişliğinde koloninin madenini seçer, yönetimine geçer, bir işçi atar ve kayıtta yalnız hedef şehrin madencisinin değiştiğini denetler. Diğer kendi adasının ormanına dönüş ve kolonisiz kaynaktan kuruluş şartlarına geçiş de sınanır. Önceki kargo işaretleri, ada resimleri ve yerleşim paneli kontrolleri korunur.

Yerel sonuç: 460 test, TypeScript, ESLint/CSS ve V2 ölçütleri geçti; statik web çıktısı derlendi. Harita/işçi geçişleri 360, 390 ve 430 px genişlikte geçti. Yeni kaynak panelinin 360 px ekranı görsel olarak incelendi.

Genel ekran taraması: 360×740 normal ve %130 yazıda taşma, kesik metin, küçük hedef, çakışma, isimsiz kontrol ve sayfa hatası toplamları sıfır. Bu ölçüm fiziksel telefon performans testi değildir.
