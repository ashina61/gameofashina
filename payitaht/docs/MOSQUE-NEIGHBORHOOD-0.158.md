# Payitaht 0.158 — Mahalle camisi ve şehir ölçeği

0.157'de aynı şehir arsasında Cami'nin görünür mimarisi 1/5/10/15/20. seviyede 95/105/102/118/148 dünya pikseliydi. Birinci neden, minarenin uzun ve gövdenin dar olması: bütün alfa silüeti arsa içinde kaldığı için ibadet salonu da küçülüyordu. Aynı arsada Hamam 212 px, Medrese aşamaya göre 188–197 px genişliğindeydi. Camiyi bu yapılarla aynı genişliğe zorlamadık; kimliğini kubbe ve minareyle koruyup mahalle ölçeğinde başlayarak kademeli büyüttük.

| Eşik | Mimari değişiklik | 3. arsa, sol yön, telefon dokusu |
|---|---|---:|
| 1 | Alçak ve geniş mahalle mescidi, küçük minare ve kiremit sundurma | 122 px |
| 5 | Üç açıklıklı taş giriş revakı, küçük abdest nişi | 124 px |
| 10 | Mavi kubbeli giriş dizisi ve yan ibadet kanadı | 156 px |
| 15 | İkinci minare ve yarım kubbeli yan mekân | 159 px |
| 20 | Açık revaklı ön avlu ve şadırvan | 169 px |

Doygunluğu artıran genel bir renk filtresi veya görüntü esnetmesi yok. Ilık açık taş, sol üst ışık, kiremit ve kurşun mavisi renkler Hamam'a bağlanırken tek baskın kubbe ve minare yapıyı ondan ayırıyor. Medrese'nin derslik avlusu ve Kışla'nın talim alanı değişmedi. Tam ve mobil kesitler ayrı alfa zarfına sahip; taş basamak/temel anketini arsa uygulaması her iki çözünürlükte kullanır. Sokaklar, yerleşim kimlikleri, ibadet ve ekonomi kuralları değişmedi. Önceki çizimler silinmedi; yeni önbellek sürümü yalnız yeni Cami ailesini tam pakete ekler.

## Kaynak ve test

Yerleşik ImageGen, Payitaht'ın önceki Cami aşamaları ve Hamam malzeme referansıyla ayrı beş çizim üretti. Kaynak PNG SHA-256 (seviye sırasıyla):

```
90e15b3df1e8732875dac2bc01caee5a2150c6f83f35c6fa15d0dadb0c769db9
6ed484eb29a50d4fab70eb6649120a16200ff022982816bb8e9c094670502bd8
b1d930427d502b028f7f77201656d7fbf28fcf769fea2a7aed4c363f9f79fecc
04cc3c91cf48530fe309765c57173838ee3f551617de6ed79ec7cf2c7fcfcd18
a371daab201a315af77efc5cd9525baf239fa37190a2fb658ff006ea5f1de28f
```

WebP dosyaları `tools/art/survey-mosque-growth.cjs` ve `tools/art/mosque-ground-contacts.json` ile tekrar hazırlanabilir. `city-scale-audit.cjs` gerçek yerleşim algoritmasını ölçer; `mosque-neighborhood-qa.cjs` aynı şehir kamerasında komşuları, arazideki sahneyi ve dokunup açılan paneli karşılaştırır. `mosque-growth-qa.cjs` dört aktif kuyruk bitişini ve beş görselli Gelişim galerisini sınar. Testler fiziksel telefon veya bütün bina kataloğunun görsel kabulü değildir.
