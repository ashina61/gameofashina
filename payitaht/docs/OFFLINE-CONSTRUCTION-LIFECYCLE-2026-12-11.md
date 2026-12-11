# 6.09 — Arka plan, çevrimdışı ve yeniden açılış

Önceki araçlar çevrimdışı şehir açılışını (`tools/offline-qa.cjs`), iki inşaatın çevrimiçi kayıt dönüşünü (`tools/construction-reopen-qa.cjs`), kesintili PWA güncellemesini ve yerel seslerin arka plan davranışını ayrı ayrı doğruluyor. Yeni test bu akışları aynı kayıt ve önbellekte birleştiriyor.

1. 360, 390 ve 430 px genişliklerde ayrılmış tarayıcı profili çevrimdışı tam paketi hazırlar. Oyuncu arayüzünden Divanhane ve Konaklar yükseltmeleri sıraya alınır; kuyrukta ikincinin başlayacağı an birincinin bitişine eşittir.
2. Tarayıcının ağı kesilir, gizlenme olayı gönderilir, sekme kapatılır. İlk çevrimdışı açılışta işler hâlâ sırada; tekrar kapanıp iki işin bitişi ve en az 20 dakikalık yokluk sonrası açıldığında ikisi de tek sefer tamamlanmış olmalıdır.
3. Dönüş kartında iki sonuç bir kez görünür. Bir yeni çevrimdışı açılış ve ağ geri geldikten sonra bir online açılış aynı yapıları, yerleşimi, keresteyi ve tekil olay kayıtlarını korumalıdır.

`OFFLINE_CONSTRUCTION_REPORT=visual-review/construction-reopen/offline-lifecycle.json node --import tsx tools/offline-construction-lifecycle-qa.cjs` komutu statik siteyi test eder. Adres gerekirse `OFFLINE_CONSTRUCTION_URL` ile ayarlanır. GitHub mobil grubunda aynı rapor kanıt olarak saklanır.

Tarayıcıda ağ gerçekten kesilir; hizmet çalışanı önbelleği ve sekme yeniden açılışları kullanılır. Gizlenme durumu ve tarih simüle edilir. Fiziksel telefon kilidi, işletim sisteminin uygulamayı öldürmesi, bildirim teslimi ve 60 dakikalık cihaz testi bu kanıtın parçası değildir. Oyun davranışı veya gerçek oyuncu kayıtları değiştirilmedi.
