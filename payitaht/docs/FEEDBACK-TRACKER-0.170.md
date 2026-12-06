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

Kayıt biçimi, ekonomi katsayıları, arsa konumları ve bina sanatı değişmedi. İlk değişiklik #135’teki 0.167 tabanından 0.169 üzerine taşındı; önceki Taşçı ve Marangoz aşamaları korunur. Kendi diğer adalarında kilit simgesi gösterilmez.

## Doğrulama kapsamı

`tools/map-interaction-qa.cjs` gerçek alt menü düğmeleriyle açılır; üç telefon genişliğinde koloninin madenini inceler ve işçi atar. Sonra ilk şehrin ormanına geçip oduncu atar. Kayıtta iki atamanın da yalnız doğru şehri değiştirdiğini, önizlemenin aktif şehri değiştirmediğini ve kolonisiz kaynakta kuruluş şartlarının açıldığını denetler. Önceki kargo işaretleri, ada resimleri ve yerleşim paneli kontrolleri korunur. Fiziksel telefon doğrulaması değildir.
