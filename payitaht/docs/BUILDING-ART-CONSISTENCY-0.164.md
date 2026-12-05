# Her ekranda aynı bina — 0.164.0

5 Aralık 2026.

## Sorun ve düzeltme

Şehir ve inşa önizlemesi `cityBuildingImage` kullanırken ortak `BuildingArt` yalnız bazı binalarda bu seçiciyi kullanıyordu. Kışla, Konut, Kereste, Ambar ve Divanhane gibi yapılar açılış/görev görsellerinde eski üç aşamalı aileye dönebiliyordu. Hazine, işgücü, şehir listesi, ada şehir işaretleri ve gündem de eski `buildingImage` fonksiyonunu doğrudan çağırıyordu.

Bütün bu React ekranları artık şehir sahnesiyle aynı görsel seçicisini kullanır. Çağrıların gerçek bina seviyeleri ve kıyı yönü korunur. Henüz yenilenmemiş türler mevcut şehir çizimini gösterir. Mevcut beş aşamalı Kahvehane dahil yeni aileler ek bir UI istisna listesi gerektirmeden görünür.

Eski Phaser sahnesinin texture key/flag sistemi ve `buildingImage` fallback'i bu değişikliğe dahil değildir. Aktif ParcelCityScene, arsa boyutları/temasları, ekonomi ve kayıt biçimi değişmez. Yeni bina resmi üretilmedi; sanat kataloğunun tümü tamamlandı denmez.

## Kontrol

- `pnpm check`: 456 test, TypeScript, ESLint ve CSS kontrolleri geçti.
- Pages statik export ve V2 ölçütleri geçti.
- `tools/building-art-consistency-qa.cjs` gerçek ekranlarda açılış, Hazine, işgücü, şehir listesi ve ada resimlerinin şehir çizimiyle eşleşmesini ve decode edilebilmesini sınar; 360/390/430 px kontrolleri geçti; görünür Hazine/Halk/ada ekranları incelendi. Açılışta mobil tasarımın gizlediği dekor için yalnız dosya eşleşmesi/decode sınanır.
- Bu kontrol Mobile Visual QA layout işine eklendi.
