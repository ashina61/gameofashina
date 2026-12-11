# 7.05 · Gizlilik ve mağaza veri beyanı çalışma kopyası

Bu belge Android adayını inceler; Play Console'a bir cevap girilmedi. Bir iOS
derlemesi incelenmedi. Web tarayıcısı ve yerel Android paketi iki ayrı dağıtımdır.

| Akış | Teknik kanıt | Beyan için not |
| --- | --- | --- |
| Oyun kaydı, hükümdar/şehir adları, tercihler, hata günlüğü | Oyun kaydı ve ayarlar tarayıcı/WebView yerel depolamasında; otomatik hata gönderimi yok. Deneyim ölçümü yalnız tasarım belgesi, oyunda kapalı bir özellik dahi kurulmadı. | İncelenen Android sürümü geliştiriciye aktarmıyor. |
| Hesap, reklam, ödeme, ağ tabanlı izleme | Uygulama bağımlılıkları ve giriş akışında hesap, reklam, analiz veya satın alma SDK'sı görülmedi. Capacitor ve yerel bildirim eklentisi var; manifestte INTERNET/VIBRATE, sistem bildirim izni Android sürümüne göre. | Bir iznin bulunması tek başına veri aktarımı değil. İmzalı paketin birleştirilmiş manifestinde tekrar incele. |
| Yedek, tanılama ve destek | Android `SaveBackupPlugin` sistemin `ACTION_CREATE_DOCUMENT` seçicisine JSON yazar. Tanılama metni/backup yükleme, destek sayfası ve bulut sağlayıcısı kullanıcının ayrı seçimi. Android `allowBackup=true`; işletim sisteminin yedekleme seçeneği var. | Yerel kayıt ile kullanıcı seçimi/işletim sistemi yedeğini birbirine karıştırma. Dışarı aktarılan dosya, oyun içi silmeyle silinmez. |
| Web yayın/önbellek | GitHub Pages statik barındırma, tarafımızdan oyun verisi alan API yok; service worker aynı kaynak GET isteklerini yapıyor. | GitHub Pages'in ziyaretçi IP işlemesi Android paketinin arka plan isteği değildir; web politikasında ayrı belirtildi. |
| Android akış doğrulaması | `tools/android-qa.cjs` derlenen native dışa aktarımda dört telefon/metin düzeninde şehir, orman/maden, kayıt sonrası tekrar açılış, Ayarlar/Bilgi ve politika sayfasını açar. Ağ gözlemi yalnız aynı kaynak gövdesiz GET/HEAD'e izin verir; WebSocket'i de hata sayar. | Bu test örneklenen WebView içeriğini ölçer; gerçek Android işletim sistemi, üçüncü taraf dosya sağlayıcısı veya imzalı son paket için paket düzeyinde ağ denetimi değildir. |

## Form taslağı

- Android için mevcut kanıt **uygulama tarafından veri toplanmıyor ve
  paylaşılmıyor** yönünde. Bu, henüz Play Console'a yazılmış veya onaylanmış
  beyan değildir. Destek/bulut seçimi veri alan yerleşik entegrasyon değildir.
  Uygulamanın final bağımlılıkları, birleşik manifesti, kullanıcı akışları,
  hedef kitle ve politika bağlantısı imzalı sürümle yeniden karşılaştırılmalı.
- Politika bağlantısı: [Payitaht gizlilik adresi](https://ashina61.github.io/gameofashina/privacy.html).
  Bu deponun taslağında düzeltilen metin, canlı adres güncellenmeden geçerli
  canlı içerik sayılmaz. Play Console'daki geliştirici/uygulama adı, hedef
  kitle ve adres yayından önce karşılaştırılmalı.
- iOS App Privacy yanıtları Android'den kopyalanmamalı. Gerçek iOS paketi,
  bağımlılıkları ve ağ davranışı mevcut olunca ayrı karar verilmeli.

Resmî açıklamalar: [Google Play Veri Güvenliği](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en),
[Google Play Kullanıcı Verileri](https://support.google.com/googleplay/android-developer/answer/10144311),
[Apple App Privacy](https://developer.apple.com/app-store/app-privacy-details/),
[GitHub Pages veri işleme açıklaması](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection).

**7.05 açık:** kaynak/politika ve form taslağı hazır; konsoldaki beyan ve son
imzalı sürüm karşılaştırması bu çalışmada yapılmadı. Mağazaya gönderim yok.
