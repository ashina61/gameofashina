# Liman ve Tersane kıyı teması

- Üç yapım parseli (25, 26, 27), üç yön (Sol, Düz, Sağ), iki çözünürlük ve beş görsel eşik (1, 5, 10, 15, 20): **180 yerleşim**. Ara seviyeler aynı eşik görseline bağlı.
- Gerçek arazi ve bina pikselleri ayrı ayrı okunur. Ölçülen temas noktası opak bina çizimine ve karaya denk gelmeli; denize uzanan uç, sadece siluet sınırını değil gerçek su piksellerini kaplamalı. Parsel ve yol kontrolleri ayrı.
- Batı kıyısında düz Liman 10 ve sağa bakan Tersane 15’in iskele/kızakları köpük çizgisine kadar gelebiliyordu. Düz Liman 10 ve yan Tersane 15’in kaynak temas koordinatı yeniden ölçüldü. Aynı resimler, parsel kimlikleri, yönler ve kayıtlar kullanılıyor.
- `node --import tsx tools/coast-contact-survey.cjs` 180 birleşimi tekrar ölçer. `node --import tsx tools/coast-contact-qa.cjs` üretim çıktısından 360 / 390 / 430 pikselde 30 etiketsiz ekran görüntüsü üretir ve gerçek dokunuşun doğru bina panelini açtığını doğrular. `node --import tsx tools/coast-growth-qa.cjs` sekiz yükseltmenin aynı iskelede doğru çizime geçtiğini sınar.
