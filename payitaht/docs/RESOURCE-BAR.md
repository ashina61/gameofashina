# Faz 3.02: Üst kaynak çubuğu

Kapalı görünümde Akçe, Kereste, İlim ve adanın özel kaynağı aynı
sırada yer alır. Her hücre mevcut sayıyı ve dolu Ambar uyarısını
gösterir; hücreye dokunmak üretim defterini açar.

Detay düğmesi Ambar sınırını, dört kaynağın motor hesabındaki dakikalık hızını,
Nüfusu ve Sefer hakkını gösterir. Panel üst çubuğu büyütmez; şehir
kamerası ve sayfanın konumu aynı kalır. Düğmeye tekrar dokunma, dışarı
dokunma, Escape ve Android Geri çalışır. Büyük yazıda dört sayı iki
satıra ayrılır; Detay aynı sağ kenarda kalır. Mevcut stoklar, üretim
ve kayıt kuralları değişmedi.

Tarayıcı: `node tools/resource-bar-qa.cjs` 360/390/430 px normal ve
%200 yazı, kapasite, hızın motorla eşleşmesi, üretim defteri ve
kapanış kontrolleri. Daha önce kullanılan `node tools/city-clarity-qa.cjs`
aynı kamera ve şehir alanının büyüme/geriye dönüş davranışını da sınar.
Android emülatör testi cihazın Geri tuşuyla ayrıntıların kapanmasını doğrular.
