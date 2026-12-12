# Topkapı şehir önizlemesi

Bu deneme varsayılan şehri değiştirmez. Oyunu `?topkapi=1` ile açıp başlık ekranından şehre girin. Yalnızca deneme dalı içindir.

- Topkapı esintili sabit Divanhane, Sultanahmet Meydanı ve dış şehir surları ayrı okunur. Kuzey, batı ve doğudaki kapılar Surlar panelini açar.
- Motorun 29 kayıt indeksi değişmez: Divanhane, 24 kara, 3 kıyı ve korsan adacığı. İzin ve inşa kuralları standart motorla aynıdır; 24 kara arsasının ayrı yol temas noktası vardır.
- Surlar ve Divanhane bu önizlemede arka plana çizili. Paneller ve yükseltmeler hâlâ oyuna bağlı, fakat bu iki yapının beş seviye görseli henüz ayrı asset katmanlarına taşınmadı. Standart sahne etkilenmez.
- Yeni sahnede eski koordinatlara bağlı ambiyans yaya/gemi animasyonları kapalı. Fiziksel cihaz ve yeni sahneye özel inşa animasyonu testi yapılmadı.

Yerel kontrol: `pnpm dev`; `node --import tsx --test lib/game/city-map/topkapi-preview.test.ts`.

## İlk bina seti

Cami, Medrese ve Kışla şehir çizimleri yalnız Topkapı önizlemesindeki 1–4. seviyelerde seçilir. 5, 10, 15 ve 20. seviye görselleri ile yönetim paneli çizimleri şimdilik mevcut katalogdan gelir. Yapı özellikleri, kapladığı arsa sınıfı ve kayıt indeksi değişmez.
