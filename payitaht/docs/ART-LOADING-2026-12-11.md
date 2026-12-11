# 6.06 — Sur görsellerini ihtiyaç anında yükleme

Sursuz şehrin çiziminde temel ve tıklama alanı dışında sur dokusu kullanılmıyordu; buna rağmen üç dosya her açılışta isteniyordu. Şimdi kayıtlı sur varsa başlangıçta, seviye sıfırsa sadece tamamlanmış ilk sur çizilirken yüklenir. Dokuz arazi parçası, kayıt biçimi ve isteğe bağlı tam çevrimdışı paket değişmedi.

Görsel kuyruğu parti tamamlandığında toparlanır; dosya başarısızlığı şehrin hazır işaretini kalıcı olarak bloke etmez. Geç yüklenen görsel için istek 8 saniyede zaman aşımına düşer; başarısızsa sahne saatiyle bir saniye sonra en fazla bir kez yeniden denenir. Görsel gelene kadar Surlar paneli temelden, diğer bina panelleri parsellerinden açılabilir. Yükleme sahne kapanınca dinleyicileri ve zamanlayıcıları bırakır.

| Mobil tarayıcı genişliği | Soğuk ilk girişte sur istekleri | İndirilen sur dosyası gövdesi | Arazi isteği |
|---|---:|---:|---:|
| 360 px | 3 → 0 | 390.178 → 0 bayt | 9 → 9 |
| 390 px | 3 → 0 | 390.178 → 0 bayt | 9 → 9 |
| 430 px | 3 → 0 | 390.178 → 0 bayt | 9 → 9 |

İzole Chromium profillerinde aynı statik sunucu koşullarında önceki taslak ve aday karşılaştırıldı. HTTP başlıkları dahil kaynak aktarımı 391.078 → 0 bayt. İlk kullanılabilir kare süresi tekil denemelerde değişkendi; buradan hız, FPS, mağaza boyutu veya fiziksel telefon sonucu çıkarılmıyor.

`node --import tsx tools/art-loading-qa.cjs` aday doğrulamasıdır. `ART_QA_BASELINE_URL` verilirse aynı soğuk açılış ölçümü öncekine de uygulanır. Testler 0→1 geçişi, eski surlu kayıt, tek hata sonrası toparlanma, kalıcı hatada tıklanabilir temel ve tam paketle çevrimdışı ilk suru kapsar. Test kayıtları oyuncu verisi değildir.
