# Formula Paddock League

[Siteyi aç](https://omeruzunsoy.github.io/fpl-paddock-league/) · [Puan tablosu](https://omeruzunsoy.github.io/fpl-paddock-league/#puanlar) · [Yarış sonuçları](https://omeruzunsoy.github.io/fpl-paddock-league/#sonuclar)

Formula Paddock League’in yarış takvimi, pilot ve takım profilleri, sezon arşivi ve hakem kararları burada yer alır. Yarış sonuçlarından bir pist seçerek mevcut tur analizlerini inceleyebilirsin.

## Yayın

Siteyi güncelledikten sonra `node scripts/release.mjs` çalıştır (Node yoksa `powershell -ExecutionPolicy Bypass -File scripts\release.ps1` aynı işi yapar) ve güncellenen `index.html` dosyasını da aynı değişiklikle gönder. Bu adım tarayıcının yeni sürüm için stil, veri ve uygulama dosyalarını birlikte yenilemesini sağlar.

GitHub Pages, `main` dalındaki kök dizini kullanır. Site statik dosyalardan oluşur. Yerel önizleme için depo kökünde `python -m http.server 8080` çalıştırıp [yerel siteyi aç](http://localhost:8080/).

## Veriler

- `roster.js` ve `season.js` güncel kadroları ve takvimi tanımlar. Sezon içinde ayrılan pilot silinmez, `departed` listesine yazılır: eski sonuçları kalır, klasmandan ve oyunlardan çıkar. `collectible` listesine de yazılırsa pilot kartı paketlerden kalkar ve sahibinde koleksiyon kartı olur. O zaman `supabase/arena.sql` içindeki `koleksiyon` işlevine eklenir, `arena_cards` tablosundan silinir.
- Yarış dosyaları (`miami-race.js`, `miami-battles.js`, `miami-passes.js`, `miami-fuel.js`) oyunun telemetri kaydından üretilir. Oyun ve FIA süre cezaları toplam süreye eklenmiştir.
- `china.js`, `miami.js` ve `australia-weekend.js` oturum sonuçlarını içerir.
- `lap-analysis.js` karşılaştırma verilerini seçilen oturumun JSON dosyasından okur.
- [İlk sezonun yarış analizleri](https://omeruzunsoy.github.io/fpl-paddock-league/analiz/) eski bağlantıda erişilebilir.

## Arayüz

- `tema.css` renkleri, yazıları ve yerleşimi belirler. `acik.css` açık tema düzeltmeleridir ve en son yüklenir.
- `vitrin.js` ana sayfayı, yarış ön izlemesini, takvim dosyasını ve aramayı oluşturur.
- `kule.js` yarışı telemetriden tur tur yeniden oynatır.
- `grid.js` sıralama sonucuna bekleyen grid cezalarını ekleyip start dizilişini hesaplar. Ceza, pilotun katıldığı ilk ana yarıştan sonra düşer. Oyunda uygulanmayan ceza `discipline.js` içindeki son alanla sonraki etaba taşınır.
- `pilotum.js` ana sayfadaki “Hangi pilotsun?” bölümüdür. Seçim yalnızca ziyaretçinin tarayıcısında saklanır.
- `hesap.js` puan hesaplayıcıdır (`#hesapla`). Seçim adrese yazılır; yarıştan sonra açılan bağlantı tahmini gerçek sonuçla karşılaştırır.
- `seyir.js` her etaptan sonraki klasman sırasını çizer.
- `manifest.webmanifest` ve `assets/uygulama-*.png` sitenin telefona uygulama gibi eklenmesini sağlar.
- `kart.js` pilotun sezon özetini hikâye boyutunda PNG olarak çizer. Düğmeler ana sayfadaki pilot kartında ve profil sayfasındadır.
- 3D hayalet tur: `circuit-view.js` kamera ve görüntüyü, `pist3d.js` pist ile çevreyi, `arac3d.js` aracı kurar. Yeni bir pistin havası (gece, ağaç, duvar uzaklığı) `pist3d.js` içindeki `themes` tablosuna eklenir; satır yoksa gündüz teması kullanılır.

## Fantasy, tahmin ve oyunlar

- `fantasy-puan.js` puanları, fiyatları, transferleri ve özel hakları hesaplar. Sonuçlar siteye girilince fantasy puanı kendiliğinden oluşur.
- `fantasy.js` ve `fantasy.css` Fantasy sayfalarıdır (`#fantasy`).
- `tahmin-puan.js` Tahmin Ligi puanlarını sonuçlardan hesaplar, `tahmin-ligi.js` ve `tahmin.css` sayfalarıdır (`#tahminler`). `#tahmin` ise simülasyonlu yarış favorileridir.
- `patron.js` ve `patron.css` takım patronlarının sayfasıdır (`#patron`). Patron, yarış başlamadan takımının alacağı puanı hedef olarak yazar, sonuç girilince puanı hesaplanır.
- `giris.js` sağ üstteki Discord girişi ve profil menüsüdür.
- `lig-oyunlari.js` ve `lig-oyunlari.css` lig oyunlarıdır: Takımını kur, FPL Wordle, Paket aç, VS arenası, Kart düellosu. Pilotlar, patronlar ve kartlar `roster.js` ile reytinglerden kendiliğinden gelir.
- `paket.js` Paket aç oyunudur: kart nadirlikleri, çıkma ihtimalleri, günlük görevler, takım ve yarış setleri, riske atma. `edition` artırılırsa herkesin albümü sıfırlanır. İhtimaller ve görevler dosyanın başındaki listelerden değişir. Giriş yapan üyenin albümü `albums` tablosunda da saklanır.
- `ikonlar.js` ikon kartlarının listesidir. Paket aç, Draft, Takımını kur, Kart düellosu ve arena aynı listeyi kullanır.
- `arena.js` VS arenasının ekranıdır, kurallar `supabase/arena.sql` içindedir. Kart özellikleri sunucudaki `arena_cards` tablosundan okunur. Her yarıştan sonra reytingler ve yeni etap kartları bu tabloya da yazılmalıdır, yoksa yeni kart arenaya giremez.
- `oyunlar.js` diğer mini oyunları, `draft.js` FPL Draft kurallarını içerir (`#oyunlar`).
- `bulut.js` Discord girişi ve ortak lig bağlantısıdır. `ayar.js` boşken kapalıdır, her şey ziyaretçinin tarayıcısında kalır. Açmak için [KURULUM.md](KURULUM.md) dosyasını izle.
