# Formula Paddock League

[Siteyi aç](https://omeruzunsoy.github.io/fpl-paddock-league/) · [Puan tablosu](https://omeruzunsoy.github.io/fpl-paddock-league/#puanlar) · [Yarış sonuçları](https://omeruzunsoy.github.io/fpl-paddock-league/#sonuclar)

Formula Paddock League’in yarış takvimi, pilot ve takım profilleri, sezon arşivi ve hakem kararları burada yer alır. Yarış sonuçlarından bir pist seçerek mevcut tur analizlerini inceleyebilirsin.

## Yayın

Siteyi güncelledikten sonra `node scripts/release.mjs` çalıştır ve güncellenen `index.html` dosyasını da aynı değişiklikle gönder. Bu adım tarayıcının yeni sürüm için stil, veri ve uygulama dosyalarını birlikte yenilemesini sağlar.

GitHub Pages, `main` dalındaki kök dizini kullanır. Site statik dosyalardan oluşur. Yerel önizleme için depo kökünde `python -m http.server 8080` çalıştırıp [yerel siteyi aç](http://localhost:8080/).

## Veriler

- `roster.js` ve `season.js` güncel kadroları ve takvimi tanımlar.
- `china.js` ve `australia-weekend.js` oturum sonuçlarını içerir.
- `lap-analysis.js` karşılaştırma verilerini seçilen oturumun JSON dosyasından okur.
- [İlk sezonun yarış analizleri](https://omeruzunsoy.github.io/fpl-paddock-league/analiz/) eski bağlantıda erişilebilir.
