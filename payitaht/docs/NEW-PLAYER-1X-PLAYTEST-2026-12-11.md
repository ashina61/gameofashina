# Payitaht 1× · İlk 10 dakika oyuncu testi (6.01)

**Durum:** Teknik kontrol ile insan gözlemi farklıdır. Bu dosya bir deneme protokolüdür; yeni oyuncular henüz katılmadı. Oyun süresi hızlandırılmayacak. Payitaht'ı daha önce oynamamış 3 gönüllü; en az iki farklı gerçek telefon. İlk teknik tur, kontrolün çalıştığını söyler; insanların ekranı anlayıp anlamadığını söylemez.

## Oyuncuya söylenecek tek görev

> Bu şehir sana verildi. 10 dakika boyunca normalde ne yapardın, öyle oyna. Arada ne yapmayı düşündüğünü sesli söyleyebilirsin. İstediğin zaman durabilirsin.

Başlamadan yalnızca **deneme kaydı** açılacağını belirt; Divanhane, Medrese, koloninin nerede olduğu, sonraki adımlar veya doğru düğmeler anlatılmaz. Süre, şehir ilk kez dokunulabilir olduğunda başlar. Oyuncu takılırsa yönlendirme yapmadan “Burada ne bekliyordun?” diye sor; teknik engel müdahalesi gerekirse saati ve sebebi not et. Gerçek oyuncu kaydı sıfırlanmaz, dışarıdan telemetri yok. İsim, e-posta veya görüntü kaydı tutulmaz; yalnızca gönüllü kodu, cihaz türü, dakika/saniye ve gözlem kaydedilir.

## Takip edilecek dört davranış

| Gözlem | Başarı ölçütü |
| --- | --- |
| İlk amaç | Ne yapmak istediğini kendi sözleriyle anlatıp 90 saniye içinde şehirde anlamlı bir adım atıyor mu? |
| Ücret / süre | Yükseltmeye dokunmadan önce kereste ve süreyi görebiliyor mu? Ödeme ve inşaatın başladığını ayırt ediyor mu? |
| İlk bekleme | İnşaatın sürdüğünü anlıyor mu? Beklemek, keşfetmek veya sonra dönmek arasında kendi kararını verebiliyor mu? |
| Sonraki adım | İnşaat bittiğini gördüyse ödülü veya yeni Medrese hedefini buluyor mu? Henüz bitmediyse ne yapacağını tarif ediyor mu? |

İlk 10 dakikada koloni veya savaş beklenmez. Divanhane 2 tek başına 7 dk 38 sn sürer. Yükseltmeye geç başlanırsa 10 dakika içinde tamamlanamaması test hatası değildir. Buna karşılık ücret/sürenin okunmaması, habersiz harcama, kapanan ekran veya kilitli işlemin sebepsiz görünmesi sürtünmedir.

## Not formu (oyuncu başına)

- Kod ve cihaz / ekran boyutu:
- İlk anlamlı adım ve zamanı:
- İlk karar, beklediği sonuç ve gerçekleşen sonuç:
- İnşaat sırasında ne yaptı / nerede takıldı:
- Sonraki adımı nasıl buldu:
- Yardım veya yanlışlıkla işlem oldu mu:
- Tek soru: “Beş dakika daha oynar mıydın? Neden?”

En az iki kişinin aynı yerde takılması düzeltme önceliği; veri kaybı veya habersiz harcama tek gözlemde de kritiktir. Oyun içi faydalı bir bekleme seçeneği anlatılmadan önce süre ya da ödül değiştirilmez. 6.01 ancak gönüllü sonuçları kaydedilince kapanır; otomasyon ve emülatör bu gözlemlerin yerine geçmez.

## İlk teknik bulgu

360/390/430 px, %130 yazı, tohumlanmamış 1× kayıt: Divanhane 2 fiyatı 119 kereste ve 7 dk 38 sn; beklerken harita gezilebiliyor, koloni kapalı. Ödülden sonra Medrese arsası seçilebiliyor; fiyatı incelemek harcama yapmıyor. Bu akışta Medrese önizlemesi eski hızdan **+8/dk** yazıyordu. 1×'te bunun yerine yerleşik motorun tam kadro **temel 20 ilim/saat** hesabı gösterilir. Kadro, şehir etkisi ve maaş fiilî üretimi değiştirebilir. Kereste, Çarşı ve Konak açıklamaları da 1× saat birimiyle uyumludur. Motorun üretim katsayıları, süre ve ödüller değiştirilmedi.

**Teknik tekrar:** 1× statik derlemede `node tools/standard-entry-ten-qa.cjs`. Test saati simüle edilir; el ile gönüllü testi değildir.
