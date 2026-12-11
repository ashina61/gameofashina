# 5.03 · Vezir, gelişim yolları

Vezir → Gündem → **Gelişim yolları**. Dört seçenek aynı şehri farklı
yönlerden okur; aralarında geçiş yapmak serbesttir. Seçim bir sınıf,
ödül veya kayıt ayarı değildir. Her yol bir öneri ve mevcut oyun
ekranına tek bağlantı verir. Yapı, eğitim, alış, satış ve araştırma
emirleri sadece oyuncu mevcut ekranda onaylarsa işlenir.

| Yol | Önce kurulan düzen | Gösterilen karar |
| --- | --- | --- |
| Tüccar | Çarşı, sonra Ticaret Limanı | Gerçek boş filo ve net akçe; bütçe eksideyse önce Hazine. |
| Fatih | Kışla | Birlikteki halk ve mevcut gider; eğitim veya savunma defteri. |
| Âlim | Medrese ve âlim ataması | Maaş bütçesi ve ilim hızı; yeni keşif veya süren araştırma. |
| Mimar | Divanhane, gerekiyorsa Ambar, sonra Mimarbaşı Odası | Mevcut gerçek inşaat engeli veya malzeme; sıra varsa başlama/bitiş ayrımı. |

Yeni gelir, bina, sefer, seçilmiş yol kaydı veya bonus tanımlanmadı.
Vezirin mevcut ilk önerisi, Şehirler ve Haberler, HUD, harita ve üretim
meydana geldiği haliyle korunur. Gündem net birimleri kayıtla eşleşir:
1× için saat, eski tempo için dakika. Yerel saat/para hesabı oyun
motorunu kullanır.

Kontroller: saf öneri fonksiyonunda gerçek önkoşul, sıra, boş filo, net
bütçe ve girdilerin değişmemesi; mobilde seçim ve hedef, %130 yazı,
44 px dokunma hedefi ve aynı kaynaklar/şehir/kayıt. Android emülatörü
fiziksel cihaz testi değildir. Canlı sürüm bu taslağın parçası değildir.
