# Çevrimdışı üretim ve PWA güncellemesi · 0.173

- Şehir günlüğü, oyun motorunun hesapladığı süreyi bildirir; başlangıçtaki
  Ambar düzeyi sınırı belirler. Dönüş özeti yalnız kendi sınırını aşan
  şehirleri listeler. Üretim hesabına, kaynaklara veya kayıt biçimine dokunulmadı.
- Önceki yayımdan güncellemeye geçişte ağ kesilirse yarım kalmış yeni HTML
  ekranını, eksik dosyalarla açmaya çalışma. Service worker güncel ve önceki
  HTML adaylarının gerekli başlangıç JS/CSS dosyalarını önbellekte kontrol eder.
  Kurulumda indirilen beş temel dosya değişmez; tam görsel paketi isteğe bağlıdır.
- 0.171 → 0.172 geçişinde, eski şehir açıldıktan sonra yeni worker kurulur
  kurulmaz ağ kesildi. Değişiklik öncesi yeni sayfanın iki JS dosyası yoktu;
  kayıt duruyordu ama Devam et oyunu açmıyordu. Düzeltme ile eski shell
  doğru dosyalarıyla açıldı, aynı kayıt ve şehir sahnesi yüklendi.
- Kapsam: web/Chromium ve test kayıtları; fiziksel cihaz veya mağaza doğrulaması
  değildir. Daha önce hiç ziyaret edilmemiş ekranların isteğe bağlı görselleri
  çevrimdışında ancak tam paket hazırlanmışsa garanti edilir.
