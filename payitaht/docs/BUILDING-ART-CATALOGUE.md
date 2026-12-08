# Şehir bina sanatı kataloğu

Şehir tuvali, bina önizlemesi, yükseltme galerisi, inşaat ve görev görselleri, Ada/Dünya işaretleri ve şehir listeleri için kaynak `lib/game/city-map/building-art-catalogue.ts`. Katalog, aileye ait beş aşamalı çizimi, Phaser doku kimliğini ve ölçülmüş konturu aynı seviye/yön üzerinden seçer. Çizimin dosyaları ve ölçümleri aile dosyalarında tutulur; şehir geometrisi, arsa kimliği ve kayıt formatı katalogdan bağımsızdır.

- Aşamalar: 1, 5, 10, 15, 20. Kıyıda düz görünüm farklı çizimdir; sağ/sol aynı çizimin aynalanmasıdır.
- Korsan Kalesi'nin etkin çizimi adacıkta kullanılır. Eski kıyı görünümü uyumluluk için korunur.
- Surlar aynı taş, kapı ve burç dokularından, beş geometri aşamasıyla çizilir. Menüdeki bina önizlemeleri ve eski çizim motorlarının dokuları (izometrik yedek/deneysel görünümler) mevcut dosyalarını korur.
- Yeni bina aşamasını yayımlarken ölçüleri ilgili aile kaydına ekleyin, sonra `node --import tsx tools/art/sync-building-catalogue.cjs --write` çalıştırın. Bu komut çevrimdışı isteğe bağlı bina listesini üretir. Yeni bir dosya veya manifest ilk açılışta zorunlu indirilmez.
- Testler etkin çizimlerin gerçekten var olduğunu ve çevrimdışı kataloğun güncel olduğunu denetler.

0.190 → 0.191 geçişinde çizim dosyası değişmedi. 6.400 seviye/boyut/yön seçiminde dosya yolu, doku anahtarı ve kontur; 2.340 yerleşim örneğinde arsa üzerindeki geometri birebir kaldı. İsteğe bağlı paketten hiçbir yol çıkarılmadı; Divanhane'nin önceki dört aşamasının sekiz mevcut görseli eklendi.
