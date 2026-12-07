# Teknik temizlik · 0.174

- Dört bitişik/özdeş CSS kuralı birleştirildi. Ayrıştırılmış bildirim sırası,
  seçici ve medya bağlamı öncekiyle aynı; yalnız özdeş tekrar bir kez yazılıyor.
- master-v2 altındaki altı prototip byte değiştirmeden docs/archive altına taşındı.
  Etkin sahne, üretim JS ve PWA listesi bu klasörü kullanmıyor. Yaklaşık 1,5 MB
  artık yayın paketine girmez; sanat dosyaları Git geçmişinden silinmedi.
- Kullanılmayan görsel taraması public HTML sayfalarını dahil eder. Böylece
  /building-fit.html denemesinin kullandığı iki görsel yanlışlıkla aday gösterilmez.
  Tarama çıktısı silme listesi değildir; kalan adaylara otomatik dokunulmadı.
- Oyun kuralları, kayıt şeması, harita ve görsel varlık yolları değişmedi.

## Kritik akışlar: kanıt ve açık kapsam

| Akış | Mevcut otomatik kanıt | Açık kapsam |
|---|---|---|
| Eski kayıt, yedek, yükleme | save-stress, save-storage, 12 şehirli web denemesi | Gerçek cihaz yedeği ve arka plan oturumu |
| İlk açılış, ilk araştırma | first-ten, decisions, Android WebView açılışı | Oyunu bilmeyen insanlarla ilk 10 dakika |
| Ada, koloni, kaynak atama | island-settlement, map-interaction, atlas-return, 0.176 ilk koloni hedefi | Oyunu bilmeyen oyuncuyla birden fazla koloni |
| Takas/iptal, nakliye | market, exchange, refund, cargo | 12 şehirli uzun oturum, farklı depo ve rota birleşimleri |
| Birlik, sefer, tehdit | troops, combat-reopen, decisions ve motor testleri | Fiziksel Android arka planı; yerleşik savunma/abluka |
| Çevrimdışı, geri tuşu | offline-production, pwa-cache, pwa-update, Android emülatörü | Fiziksel cihaz, birden fazla sürüm atlama |
| Görsel paket | asset-inventory, layout, city ve landmarks | Kalan varlık adaylarını tek tek doğrulama |

Bu paket Faz 1 CSS, görsel ayıklama veya kritik regresyon işlerini bütünüyle kapatmaz.

## Faz 1.10: sefer sırasında kapanış ve dönüş

`cargo` ve `troops` mobil CI senaryoları gerçek gönderim düğmelerini kullanır.
Başlangıç kaydı yalnızca ilk sayfaya yazılır; sonraki sayfalar aynı tarayıcı
profilinin gerçek kaydından açılır. Oyun varıştan önce, varış/dönüş sonrasında
ve tekrar açıldığında denetlenir. 100 kereste ve 3 mızrakçının doğru şehre
yalnızca bir kez ulaştığı, çıkış stokunun iki kez düşmediği ve kapanan seferin
geri gelmediği kontrol edilir. Test saati sayfa açılışında verilir; sefer
zamanı kaydın kendisinden alınır. 360/390/430 px emülasyonu fiziksel cihaz
testi değildir. Gerçek Android arka planı bu testin dışında kalır.

Nakliye'nin ikinci senaryosunda alıcı ambarda 25 boş yer varken 100 kereste
gönderilir. Varışta yalnız 25 boşalır; kalan 75 aynı gemilerde ve aynı sefer
kimliğiyle iki açılışta korunur. Oyuncu alıcı şehirden 100 kereste göndererek
yer açar. Takip eden iki açılışta kalan 75 tam bir kez boşalır; ters yöndeki
sefer korunur ve ilk şehrin stoku tekrar düşmez. Bütün işlemler arayüzden
yapılır; ilk açılış dışında kayıt elle değiştirilmez.


Ayrı muharebe denemesi gerçek Ada → Karaçalı → Sefere çık yolunu kullanır.
Muharebe ortasında iki farklı tur, galibiyet sonrası dönüş yolu ve teslim
sonrası iki yeniden açılış aynı kayıtla sınanır. İlk 25 mızrakçıdan 23'ü
sağ kalır; 414 kereste ancak dönüşte bir kez gelir ve Raporlar'da bir
muharebe kaydı görünür. Üç telefon genişliğinde çalışır; fiziksel cihaz
arka planını veya diğer muharebe türlerini kapsamaz.

## 0.177: Sivil yönetim stili

Hazine, Halk/Yerleşimler ve sivil yönetim kuralları, globals.css'teki
aynı konumda, önceki sırayla 69-civic-management.css'de birleşti.
Altı bitişik olmayan ama tümüyle özdeş, katmansız üst-seviye kuralın
erken kopyası kaldırıldı; son kopyaları duruyor. PostCSS ile genişletilen
yerel kaynak dizisinde bu altı kopya dışındaki seçiciler, kurallar,
bildirimler ve koşul bağlamları aynı sırada; 75 yerel import 73 oldu.
69-civic-register.css, 70-treasury-register.css ve
71-population-register.css adları önceki tasarım notlarında geçebilir.
Kayıt, üretim ve oyun kuralları değişmedi. Bu paket 1.04'ün bir adımıdır.

## 0.178: Eski bina prototipleri

Güncel sahnenin, yedek çizimin, bağımsız sayfaların ve çevrimdışı paketin
kullanmadığı üç eski paket (master-v3/v5/v8) arşive taşındı. 40 dosya,
8.268.028 bayt, kaynakta SHA-256 ile değişmeden doğrulanıyor. Android ve
web dışa aktarımı public dışındaki arşivi taşımaz. Etkin çizim, ekonomi ve
kayıt şeması değişmedi. Kalan tarama uyarıları tek tek değerlendirilmelidir;
bunlar silme listesi değildir ve 1.05 bütünüyle tamamlanmış sayılmaz.
