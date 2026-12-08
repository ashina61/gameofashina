# Etiket kapalı şehir kontrolü

Şehir kanvasında Harita araçları → Bina etiketlerini gizle. Aynı kayıt, parseller ve kamera ile 360 / 390 / 430 px genişliklerde 1 / 5 / 10 / 15 / 20 eşiklerini incele. Alt menüler veya bina kartları değil, şehrin kendi çizimleri karşılaştırılır.

| Yapı | İsimsiz tanıma işareti |
| --- | --- |
| Cami | Büyük kurşuni kubbe ve belirgin tek minare ile başlar; ileri aşamalarda revak ve ek minare. Hamamın daha alçak, minaresiz kubbesinden ayrılır. |
| Medrese | Açık ders avlusuna bakan düzenli odalar, raflar ve rahleler; minare yoktur. |
| Müze | Alçak, sıcak taş cephe, İznik kemerleri ve sergilenen büyük tabak ve vazolar. İlk iki aşamada rahle gibi görünen küçük kitap yerine belirgin seramikler kullanılır. |
| Kışla | Kontrollü giriş, bayraklı alçak çevre duvarı ve açık talim avlusu. |

`node --import tsx tools/landmark-identity-qa.cjs`: yayın biçiminde sunulan oyunda etiket düğmesini gerçekten kullanır. Çevrede Hamam, Çarşı ve diğer sivil yapılar vardır. Her çizimin indirildiğini ve kendi parseline dokununca doğru bina panelinin açıldığını doğrular. Aynı görüşten ekran görüntüleri `LANDMARK_IDENTITY_OUT` dizinine yazılır. Görsel tanınabilirlik bu görüntülerden gözle değerlendirilir; otomatik test tanıma testi veya fiziksel cihaz testi değildir.
