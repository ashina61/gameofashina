# Kara Pazar: ambara sığan takas

0.165’te Maks. yalnız vereceğin stoğu ve parti sınırını dikkate alıyordu.
Birinci seviyede 1.000 kereste ve 10 kristallik boş yerle düğme, takas
edilemeyen 400 → 129 teklifinde kalıyordu. Şimdi en büyük sığan teslimat
için gereken en küçük tam miktarı seçer: 31 kereste → 10 kristal. Ambar
bir birim daha alamıyorsa Maks. devre dışıdır.

Oyuncunun elle girdiği miktarlar, yuvarlama, oranlar, kapasite ve sunulan
parti sınırı değişmedi. Takas isteği yine motor tarafından doğrulanır;
Maks. düğmesi mal harcamaz. Görsellere ve kayıt biçimine dokunulmadı.

`lib/game/exchange-preview.test.ts`: kesirli stok ve boş yer, farklı
oranlar, parti sınırı, komutla aynı borç/alacak ve ikinci takasın engeli.
`tools/exchange-qa.cjs`: gerçek mobil arayüzde Maks., onay ve sonrasında dolu
ambar; 360, 390 ve 430 piksel tarayıcı genişlikleri.
