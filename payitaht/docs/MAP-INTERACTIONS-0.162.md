# Şehir ve harita etkileşimleri — 0.162.0

5 Aralık 2026. Önceki oturumun `5eaf739` değişiklikleri tamamlanıp doğrulanır.

## Davranış

- Şehirde yapı adı ve seviye varsayılan görünür; etiket de bina panelini açar. Harita araçlarından adlar gizlenebilir.
- 16 adanın kendi resmi kullanılır. Ada yapıları büyütülür; yerleşim bayrakları, yabancı orman ve madenler bilgi/koloni koşullarını açar.
- Dünya haritasında nakliye, ticaret teslimatı, askerî sefer ve rakip savaşı gerçek kayıt durumundan türetilir. İşaretler bilgi panelini açar; hedef adaya ve ilgili şehrin nakliye/sefer defterine geçilir.
- Ada ölçeği ve deniz görünümü sadeleşir; yalnız seçili adada kıyı vurgusu vardır. Yakınlaştırma kontrolleri haritanın dokunma alanından ayrıdır.
- Şehir insanlarının adım/yük hareketi yürüdükleri mesafeyi izler. Mevcut az hareket tercihi korunur.

## Doğrulama

- `pnpm check`: 454 test, TypeScript, ESLint ve CSS kontrolleri geçti.
- `tools/v2-criteria.cjs`: tüm ölçütler geçti.
- `tools/map-interaction-qa.cjs`: 360/390/430 px dokunma senaryoları geçti; sayfa JavaScript hatası yok. Testte yük metni hem seçim listesinde hem panelde bulunduğundan sorgu ilgili diyalogla sınırlandı.
- `tools/atlas-return-qa.cjs`: üç genişlikte ada, rota, yakınlık ve kaydırma konumuna dönüş geçti.
- Şehir, ada ve nakliye panelinin gerçek Chromium ekranları incelendi. Bunlar fiziksel telefon ölçümü değildir.
- `tools/layout-qa.cjs`: 360×740 normal ve %130 yazıda genel sayfa/bina taraması geçti; taşma, kesik metin, küçük hedef, çakışma ve sayfa hatası sıfır.
- Harita etkileşim testi Mobile Visual QA iş akışına eklendi.

## Açık kapsam

Bu sürüm tüm bina kataloğunun yeni çizimlerle tamamlandığı anlamına gelmez. Kalan bina türlerinin ayrı seviye çizimleri, bütün şehirde sanat tutarlılığı ve gerçek telefonda performans/görsel kabulü ayrı işlerdir. Yeni ekonomi veya kayıt biçimi yoktur; Android paket işi bu sürümün kapsamına alınmadı.
