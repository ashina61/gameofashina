# Saray ve Valilik: 1 → 5 → 10 → 15 → 20

İki aile aynı 2:1 şehir kamerasını, sıcak kireç taşını, ahşabı, üst-sol
ışığı ve mevcut arsa sınırlarını kullanır. Saray'ın kimliği mavi çatılı
kabul salonu ve çeşmeli tören avlusudur. Valilik'in kimliği kırmızı
kiremit, açık ahşap balkon ve kubbesiz, alçak sicil kanatlarıdır.
Koloni ve başkent şartları, yükseltme maliyetleri ve kayıt şeması değişmez.

| Seviye | Saray | Valilik |
|---|---|---|
| 1 | Tek kabul salonu ve küçük çeşmeli avlu | Balkonlu yönetim konağı |
| 5 | Yan yönetim odaları ve revaklı giriş | Başvuruya açık sütunlu sundurma |
| 10 | Çift küçük köşk ve geniş bahçe | İki ayrı idari kanat ve kayıt odaları |
| 15 | Üst kat kabul galerisi | İki kanat boyunca açık ahşap sicil galerisi |
| 20 | Üç kemerli tören kapısı, çift avlu ve revaklar | U biçimli idari avlu ve kapalı başvuru revakı |

İlk üç Saray çizimi, mevcut boyalı ailenin ayrı varyantlarından;
ilk Valilik çizimi mevcut şehir sprite'ından alınır. Yeni altı varyant
yerleşik görüntü üretimiyle bu iki kaynak mimariyi referans alarak
hazırlandı. İstemler: belirtilen fiziksel eklemeler, aynı açıda bina
kesiti, üst-sol gün ışığı, arsa dışı zemin/dekor yok, gerçek RGBA.

Tam boy ve telefon dosyaları `public/images/game/buildings/parcel-growth/`
altındadır. Kaynak kesitlerden yeniden hazırlama:
`node tools/art/survey-civic-growth.cjs <kaynak-klasörü>`.
`tools/art/civic-ground-contacts.json` arsa temas noktalarını taşır.
Açılışta kullanılmayan aşamalar indirilmez; çevrimdışı görsel paketi
isteğe bağlıdır. Her iki aile şehir, bina önizlemesi ve Gelişim
galerisinde ortak seviye kaynağını kullanır.

### Yeni kaynak kesitlerinin SHA-256 değerleri

```text
6eab406d23c07aaa490ec3469b027f3f42a42aac2cc429064c2afbb9ba31e7f8  saray-15.png
5501029581b8444b6e4eb72dad6f6f523c90395a6d56c8f56fc692dae5399858  saray-20.png
66277226dda0849d7fdd2555d0f187f31bcd112308158325571740d185a9b2c1  valilik-10.png
7aa16707d8d5cc27cb8b3213299a456c338eb41d474b23f9e0c34647f18a71a4  valilik-15.png
dc010b769097045941e757d8e28b677bbf6ed5a0358d3dedd1f9b2f58cca6532  valilik-20.png
1f26a3b2691f957c4c68dfb73e41f1d6f5de0bd44d8d0221d5eff262a0fcf40d  valilik-5.png
```
