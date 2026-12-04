# Pazar iadesinde mal kaybı — 0.159.0

Satış teklifini geri çekme, ambar boşluğuna sığan kısmı iade edip teklifi tamamen siliyordu. Artık kalan malın tamamına yer yoksa işlem engellenir ve teklif satışta kalır. Ortak cancelOfferReason hem komutta hem ekranda kullanılır; ne kadar ek yer gerektiği gösterilir. Yeterli yerde bütün kalan mal iade edilir.

451 motor testi geçti. Kereste ve mermer için dolu, kısmen boş, kesirli eksik ve tam yeterli ambar; tekrarlı iptal; kaynak kaydı korunması denetlendi. Telefon tarayıcısında 360/390/430 genişlikte dolu ambarda engel, yeni teklif vererek yer açma ve gerçek tam iade sınandı. Kanıtlar docs/qa/refund-0159 içinde. Bina görselleri ve kayıt şeması korunur; kayıp yaratan geri çekme davranışı düzeltildi.
