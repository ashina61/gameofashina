# 2.11 · Gerçek üretime bağlı şehir işçileri

Bu çalışma yalnız görsel şehir planını değiştirir. Kaynak hesabı, kayıt şeması,
kuyruklar, var olan yol grafiği ve deniz seferleri değişmez.

- **Kereste Ocağı:** Ocağa ayrılmış işçi ve gerçek Ambar boşluğu olmadan
  şehirde kereste yükü dolaşmaz. Kereste, Ocağa boş dönülürken değil Ambar'a
  giderken görünür. Ada ormanının geliri şehir Ocağına işçi yaratmaz.
- **Medrese:** Geçerli âlim ataması ile ilim için depolama boşluğu varsa çalışan
  görünür. Araştırma seçilmemişken ilim biriktiği için animasyon buna bağlı
  kesilmez; ilim kapasitesi dolunca üretim yürüyüşü durur.
- **Çarşı:** Esnaf, geçerli Çarşı atamasıyla görünür; pasif konut vergisi bir
  esnaf üretmez. Akçe yalnız Hazine'ye giden yönde, net akçe eklenebiliyor ve
  kapasite boşsa taşınıyor görünür. Bakım giderleri akçeyi tüketiyorsa veya
  Hazine doluysa esnaf çalışmaya devam eder ama akçe yükü görünmez.
- İşçi sayısı ve yük durumu değiştiğinde şehir çizimi baştan kurulmaz. Hafif mod,
  az hareket, yerleşim işgali ve eski sahne sayısı sınırları korunur.

Birim testleri: `node --import tsx --test lib/game/city-life-plan.test.ts`.
Gerçek tarayıcı QA: derlenmiş siteyi `/gameofashina/` altında servis ettikten
sonra `CITY_LIFE_QA_URL=http://127.0.0.1:4173/gameofashina/ node tools/city-life-qa.cjs`.
Bu mobil tarayıcı ve kayıt testidir; fiziksel cihaz kanıtı değildir.
