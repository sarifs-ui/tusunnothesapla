# İÜ Transkript ve %30 İngilizce Hesaplayıcı

İstanbul Üniversitesi öğrencileri için tarayıcı tabanlı transkript analizi, %30 İngilizce AKTS takibi ve AGNO simülatörü.

## Gizlilik

- PDF ayrıştırma tamamen tarayıcı içinde (`pdfjs-dist`) yapılır. `pdf.worker.min.mjs` dosyası yerel olarak `/pdf.worker.min.mjs` adresinden sunulur; harici CDN kullanılmaz.
- T.C. kimlik numarası, öğrenci numarası, ad-soyad ve doğum tarihi ayrıştırıcı tarafından atılır; ekrana yazılmaz ve saklanmaz.
- Kullanıcının girdiği vize/final notları ve manuel etiket düzeltmeleri yalnızca tarayıcı `localStorage` alanında tutulur ve "Tümünü sil" düğmesiyle temizlenebilir.

## Desteklenen Transkript Formatları

1. **e-Devlet / YÖK Not Döküm Belgesi** (`Ders Kodu | Dersin Statüsü | Öğretim Dili | T | U | UK | AKTS | Not | Puan | Açıklama`)
   - Öğretim dili doğrudan belgeden okunur.
   - `PREP` / hazırlık satırları AKTS ve AGNO hesabından hariç tutulur.
2. **İÜ ÖYS Not Kartı / Transkript** (`Ders Kodu | Ders Adı | Not | Kredi | Akts | Zor/Seç | Son`)
   - Dil sütunu bulunmadığından önce MBG 2026-2027 müfredatıyla eşleştirilir, eşleşmezse ders adından tahmin edilir (`tahmin` etiketiyle tek tıkla değiştirilebilir).
   - Kredi türü belgede yazmadığı için varsayılan olarak `UK` seçilir ve üst çubuktan `AKTS` moduna geçilebilir.

## Resmi Yönetmelik Kaynakları

- **İstanbul Üniversitesi Ön Lisans ve Lisans Eğitim ve Öğretim Yönetmeliği** (Resmî Gazete: 28 Eylül 2025, Sayı: 33031)
  - Kaynak: https://www.resmigazete.gov.tr/eskiler/2025/09/20250928-2.htm
  - **Madde 21(7) — Harf notları ve mutlak değerlendirme aralıkları:** `AA=4,00` – `FF=0,00`, `FD=0,00`, `G/M/MF` AGNO dışı.
  - **Madde 20(4) ve 21(4) — Ağırlık ve final alt sınırı:** Bitirme/bütünleme sınavı katkısı `%50–%70`; final alt sınırı en az `40 / 100`.
  - **Madde 23(1) ve 23(3) — Ders tekrarı ve not yükseltme:** `FF`/`FD` tekrarında yeni not geçerli olur. `DD` veya `DC` harf notu alınmış bir ders tekrarlanıp `FF` alınırsa, önceki `DD` veya `DC` notu geçerli kalır ve AGNO'da yer alır.
  - **Geçici Madde 1 — AGNO kredi birimi geçiş kuralı:** `2025-2026` eğitim-öğretim yılı öncesinde kayıtlı öğrencilerin AGNO hesabı ulusal kredi (**UK**) üzerinden, `2025-2026` itibarıyla 1. sınıfa kayıt olan öğrencilerin AGNO hesabı **AKTS** üzerinden yapılır.
- **İÜ Önlisans, Lisans Ölçme ve Değerlendirme Esasları** (Senato: 12.12.2011/38, değ. 16.05.2012/42)
  - Kaynak: https://cdn.istanbul.edu.tr/FileHandler2.ashx?f=iu-onlisans--lisans-olcme-ve-degerlendirme-esaslari-2023.pdf
  - MDS Tablo 1 (en yakın tam sayıya yuvarlama) ve BDS Madde 14 / Tablo 2 (sabit aralıklar, `HBN < 35` doğrudan `FF`, `HBN = 100` doğrudan `AA`).
- **İÜ Yabancı Dil Eğitim ve Öğretim Yönergesi**
  - Kaynak: https://cdn.istanbul.edu.tr/FileHandler2.ashx?f=i.u.-yabanci-dil-egitim-ve-ogretimi-yonergesi.pdf

## Müfredat Verisi

- Varsayılan müfredat `data/curricula/mbg-2026-2027.json` (İÜ Fen Fakültesi Moleküler Biyoloji ve Genetik 2026-2027 resmi ders listesi PDF'inden aktarılmıştır: `244 + 6 havuz = 250 AKTS`, `%30 İngilizce = en az 75 AKTS`).
- Resmi belgede öğretim dili sütunu yer almadığı için müfredattaki tüm dil etiketleri `"estimated"` (`tahmin`) olarak işaretlenmiştir; e-Devlet transkriptinde yazan dil her zaman önceliklidir.
- Başka bir bölüm veya yıl için arayüzden CSV (`kod, ad, yarıyıl, Z/S, seçmeli grubu, UK, AKTS, dil`) veya JSON dosyası içe aktarılabilir.
- `ebs.istanbul.edu.tr` şu anda `istanbul.edu.tr` adresine `301` yönlendirmesi döndürdüğü için canlı çekim kullanılamaz; EBS yeniden açıldığında `npm run sync:curriculum` betiği kullanılabilir.

## Kurulum ve Çalıştırma

```bash
npm install
npm run dev
```

Doğrulama komutları:

```bash
npm test
npm run lint
npm run build
```

Vercel'de ek yapılandırma gerekmeden doğrudan deploy edilir (`build` komutu `scripts/copy-pdf-worker.mjs` ile PDF worker dosyasını `public/` dizinine kopyalar).
