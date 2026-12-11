# 7.04 · Görsel, yazı tipi ve ses kaynaklarının kontrolü

İncelenen kaynak: taslak #191, `96ef8f2ff96737f48d5fcc7e266c58b0f49965f3`.
Kapsam: yayın adayı statik dosyalarının kaynak ağacı (`public`, `app`,
`android/app/src/main`) ve oyunun ses kodu. Bir dosyanın bu ağaçta olması her
oyun durumunda kullanıldığı veya Android AAB'ye bire bir girdiği anlamına gelmez.

| Grup | Doğrulanan | Açık |
| --- | --- | --- |
| Oyun sesi | `lib/music.ts` ve `lib/sfx.ts` müzik, ortam ve efektleri Web Audio ile sentezliyor. İncelenen dağıtım dizinlerinde MP3, Ogg, WAV, AAC, M4A veya FLAC yok; bu modüllerde uzak ses kaynağı da yok. | Bu kontrol, sonradan eklenecek müziği veya kaydı kapsamaz. |
| Cormorant Garamond | Beş WOFF2'nin gömülü hak sahibi adı ve lisans bağlantısı, yerel OFL 1.1 bildirimi ve [kaynak lisansıyla](https://github.com/google/fonts/blob/main/ofl/cormorantgaramond/OFL.txt) tutarlı. | WOFF2 dosyaları güncel Google Fonts TTF dosyalarıyla bayt olarak eşit olduğu varsayılmadı. |
| Manrope | Altı WOFF2, 2019 Manrope Project Authors bildirimini içeriyor. Yerel metin, [kaynak OFL metninin](https://github.com/google/fonts/blob/main/ofl/manrope/OFL.txt) 2018 satırını ve şartlarını koruyor; paketlenen fontların 2019 bildirimi de eklendi. | Font baytları değiştirilmedi. |
| Tinos | Her iki WOFF2 ve yerel lisans metni, [@fontsource/tinos 5.3.0](https://www.npmjs.com/package/@fontsource/tinos/v/5.3.0) paketindeki karşılıklarıyla bayt bayt eşleşti. | Yok (yalnız incelenen iki dosya). |
| Şehir ve profil | Boyalı şehir zemininin dokuz aktif parçası ile dokuz profil panelinin SHA-256 değerleri ilgili üretim kayıtlarıyla eşleşti. `parcel-v2` kayıtları 36 girdinin üretim kaynağı ve çıktı adlarını tutuyor; hash, sıkıştırılmış WebP'nin değil kaynak dosyanın. | Görsel üretim kaydı, referans girdisinin yayın izni değildir. Eski veya başka çalışma kollarından gelen dosyalar için kaynak zinciri eksiksiz değil. |
| Uygulama simgesi ve açılış | `tools/art/g11-assets.cjs` web simgeleri ile Android launcher ve splash varyantlarını ortak `app-icon` girdisinden boyutlandırıyor. | Son mağaza görselleri ile kök simge girdisinin sahiplik/kaynak kaydı ayrıca belgeye bağlanmalı. |
| Ikariam referansı | `docs/IKARIAM-STUDY-PROTOTYPE.md` resmî görselleri araştırma bağlantıları olarak ayırıyor ve prototipe kopyalanmadıklarını kaydediyor. `public/ikariam-study.html` resmî siteye bağlantı veriyor; prototip dizininde uzaktan yüklenen görsel tespit edilmedi. | Bu sonuç, tüm oyun görselleri için dış benzerlik taraması veya hak onayı değildir. |

Sayım: `public` altında 1.224 görsel (1.212 WebP, 8 PNG, 4 SVG),
Android kaynaklarında 26 PNG. Üretim kanıtı olmayan veya yalnızca kaynak
referansı olan dosyaları otomatik olarak üçüncü taraf, lisanslı veya yasak
sayma. Önce yayınlanan varlıkları grup bazında kaynağına bağla; dış kaynak
varsa sürüm, hak sahibi, izin kapsamı ve atıf kaydını ekle. İzlenemeyen
yayın varlıklarını belge tamamlanana kadar değiştirme veya çıkarma kararı için
işaretle. **7.04 açık.** Bu envanter mağaza izni veya hukuk onayı değildir.

Tekrar kontrol: dosya uzantılarını üç kaynak dizininde say; WOFF2 gömülü ad
tablosunu yerel OFL bildirimine karşı oku; Tinos karşılaştırmasını sabit
5.3.0 arşivinden yap; şehir ve profil SHA-256 değerlerini
`native-terrain-provenance.json` ve `profile-v2-provenance.json` üzerinden yeniden hesapla.
