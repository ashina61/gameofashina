# 6.10 · İsteğe bağlı ilk oturum ölçüm planı

**Karar:** İlk adımda oyuncu analitiği SDK’sı veya sunucu kurma. İleride kapalı başlayacak, tek oturumluk ve yalnız cihazda çalışan bir özet tasarla. Oyuncu dosyayı önizleyip kendi eliyle kaydedebilir; oyundan otomatik gönderim yapılmaz. Bu karar bir tasarım belgesidir: bu taslakta ayar, toplama, istek veya gerçek oyuncu deneyi etkinleştirilmedi.

## İlk oturumda hangi soruları soruyoruz?

| Soru | Önerilen ölçüm | Karar için kullanım |
|---|---|---|
| Oyuncu ilk inşaatı başlatmayı buldu mu? | Kuyruğa başarıyla eklenen ilk inşaat: 0–1, 1–3, 3–5, 5–10 dakika veya ulaşılmadı | Gecikme veya erişememe tekrar ederse giriş rehberini ve ana düğmeyi incele. |
| İnşaat sürerken Ada’yı buldu mu? | Ada’ya ulaşma aynı zaman aralıklarıyla, bir kez | Bekleme boş geçiyorsa Şehir→Ada geçişini görünür yap; süreyi sırf bu yüzden kısaltma. |
| Araştırma dallarını keşfedebildi mi? | Araştırma ekranına ulaşma; oyun içi başarı değil, yalnız görünüm | Dört dalın telefonda ilk bakışta anlaşılmasını gerçek oyuncuyla doğrula. |
| Görev uyumsuzluğu mu, arayüz sorunu mu? | Bilinen engeller: kaynak, önkoşul, gezinme; her biri 0, 1, 2 veya 3+ | Aynı engeli test görevinde yeniden üret. Kategoriler bilinçli kararları otomatik olarak hata saymaz. |

Süre, izin verildikten sonraki aktif süre: sekme/app arka plandayken bekleme sayılmaz. Saat, olay sırası, ham tıklama, ekran görüntüsü, metin veya kayıt gönderilmez. 10. aktif dakikada özet durur. Ulaşılmadı, oturumun kesilmesi, hedefin görünmemesi ve oyuncunun bilerek başka iş seçmesi aynı şey değildir; özet tek başına bunları ayıramaz. `observation` alanı kısmi oturumu tam oturumdan ayırır. Koloni kurma süresi bu ilk 10 dakikalık örneğin hedefi değildir; ilk **koloni kararını** daha ileri görev gözlemiyle ayrıca sınamak gerekir.

## Oyuncu kontrolü

- Ayarlar → Cihaz → **Bu oturumda test özeti** (varsayılan kapalı). Açmadan önce “Neler kaydedilir?” bağlantısı; vazgeçme aynı düzeyde, ödül veya oyun farkı yok.
- Açınca sadece o andan başlayan sayaç. Özet bellekte tutulur; oyun kaydı, yedek, tarayıcı depolaması ve çevrimdışı paketle birleştirilmez. Yeniden yükleme veya çıkış oturumu siler. Kapatmak, o ana kadarki özeti ve varsa bekleyen dışa aktarma bağlantısını hemen siler; önceden kaydedilmiş haricî dosyaları geri alamaz.
- **Özeti gör** önce dışarı çıkacak alanları gösterir; ardından ayrı **Dosyayı kaydet** işlemi. Otomatik paylaşım/telemetri, üçüncü taraf SDK, dışa aktarma kuyruğu ve sonraki açılışta otomatik yeniden başlama yok. Kapalı veya izin geri alındıysa özet de dosya da yok.
- Ad/hesap/şehir adı, konum/IP alanı, kalıcı oturum veya cihaz kimliği, cihaz modeli, tarayıcı imzası, adres/referrer, tarih ve ayrıntılı sürüm dışa aktarılmaz. İsteğe bağlı ham log veya serbest metin alanı yok. Özet dosyası kimlik taşımasa da oyuncunun dosyayı elle paylaştığı kanal göndericiyi gösterebilir. Oyun sitesine ait normal dosya istekleri ve barındırma kayıtları bu planın konusu değildir.

## Sözleşme ve sınama

[Kapalı alan listesi ve sayısal sınırlar](qa/optional-playtest-summary.schema.json) ile [sentetik örnek](qa/optional-playtest-summary.example.json) sürümlendi. Özetin üretim uygulaması bu değişikliğe dahil değil. Uygulamaya ayrıca karar verilirse kabul koşulları:

1. Açılmadı → sayaç/depolama/ölçüm isteği sıfır. Aç → yalnız izin sonrası ve yalnız cihaz belleğinde. Kapat ve yeniden aç → eski değer yok. İzin vermemek bütün oyun işlevlerini korur.
2. Ağ kaydında ölçüm isteği sıfır: başlangıç, izin, durdurma, gizlenme, çevrimdışı, yeniden açılış ve dışa aktarma. Site statik dosya istekleri ayrı tutulur.
3. Küçük Android ekranında önizleme, dosyayı kaydetme ve silme okunur. Aynı inşaat tamamlanıp kayıt açıldığında ilk olay tekrar sayılmaz. Kısmi ve tam oturum ayrı; yalnız görünür süre sayılır.
4. Şema listesinde olmayan ek alan, yaş/konum/kimlik ve sınır dışı sayaç reddedilir. Dışa aktarım oyun kaydıyla birleştirilmez. Önizleme ve indirilen dosya aynı, temiz alanlara sahip olmalıdır.
5. Yalnız izinli, deneme oyuncularının elle sunduğu özetler analiz edilir. İlk 5–8 gönüllüyle amaç sorun bulmaktır, nüfus yüzdesi açıklamak değil. 20 tam oturum altında yalnız adet ve oyuncu geri bildirimi raporla; küçük alt grupları ayırma. Bir değişikliği en az iki bağımsız gözlemle yeniden üret; gerçek kullanıcı deneyi (6.01) bu planla kapanmaz. Veri kabulüne ayrıca karar verilirse saklama, silme ve erişim yetkileri kabulden önce belirlenir.

## Bu sürümde kaynak kontrolü

Taslak `91297f01b4e95ac436328ac1d0ceccf881b55af8` üzerinde uygulama, bileşen, kanca, motor ve servis çalışanı kaynakları ile bağımlılık manifestinde bilinen analitik SDK adları, `sendBeacon` ve açık ağ çağrıları arandı. Bu taramada oyun analitiği uygulaması bulunmadı; incelenen servis çalışanındaki `fetch` çağrıları gezinme ve aynı kaynağın statik dosya önbelleği için. Bu, tarayıcı/mağaza/barındırma hizmetlerinin genel gizlilik denetimi değildir.
