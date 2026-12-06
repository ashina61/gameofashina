# Payitaht Adaları

Osmanlı/Akdeniz esintili, mobil için tasarlanmış tek oyunculu bir şehir kurma
oyunu. Sahilhisar şehrini kur, kaynaklarını yönet, halkını memnun et ve ilimle
geliş. İzometrik harita Phaser ile çizilir; oyun mantığı (ekonomi, inşaat
sırası, işçiler, ordu, araştırma, kayıt/göç) saf TypeScript ile ayrık tutulur.

Oyunun tamamı **`payitaht/`** dizinindedir (Next.js).

## Geliştirme

```bash
cd payitaht
pnpm install
pnpm dev            # http://localhost:3000
```

- `pnpm exec tsc --noEmit` — tip kontrolü
- `pnpm exec tsx --test $(find lib -name '*.test.ts')` — testler
- `node tools/tiled/validate-map.mjs` — Tiled harita + slot doğrulaması
- `/map-debug` — canlı oyundan bağımsız slot/terrain doğrulama ekranı

## Şehir haritası

Şehir slotları Tiled uyumlu bir haritadan (`payitaht/maps/payitaht/`) türetilir
ve oyunun okuduğu `city-slots.json` ile senkron tutulur (CI doğrular). Belediye
(city_hall) merkezde çakılıdır; 24 taşınabilir kara slotu, 6 kıyı ve savunma
temeli aynı geometriyi paylaşır. Ayrıntı: `payitaht/maps/payitaht/README.md`.

## Geliştirme ve yayın dalları

Varsayılan dal ve tek yayın kaynağı: `claude/ancient-city-phaser-game-r9e0qu`.
Geliştirme için bu daldan kısa ömürlü çalışma dalı açıp PR gönderin; eski
`main` dalı, önceki Vite prototipinin geçmişini saklar, hedef veya yayın kaynağı
değildir. Geçmişi korumak için `main` silinmedi, zorla yazılmadı veya
oyun dalıyla birleştirilmedi.

- [Web oyunu](https://ashina61.github.io/gameofashina/) yalnız yayın dalından
  çıkar. GitHub Pages ortamının izin listesi de yalnız bu dalı kabul eder.
- Kod kontrollerinin ardından `deploy.yml` statik siteyi üretir ve yükler.
  Elle tetiklenen bir çalıştırma da yayın dalıyla sınırlıdır.
- Android deneme APK'si yalnız yayın dalından `apk-latest` olur. İmzalı AAB
  akışı yayın dalından elle çalıştırılır ve yalnız GitHub çıktısı oluşturur;
  mağazaya yükleme yapmaz.
- Yayını geri almak gerekirse yayın dalının geçmişini yeniden yazmayın:
  sorunlu değişikliği PR ile geri alın, testleri ve yeni dağıtımı izleyin.
