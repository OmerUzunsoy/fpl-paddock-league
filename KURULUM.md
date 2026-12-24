# Ortak lig ve Discord girişi

Site veritabanı olmadan da çalışır: fantasy kadrosu ve oyun rekorları o zaman yalnızca oynayan kişinin tarayıcısında durur. Aşağıdaki adımlar bitince herkes aynı fantasy tablosunda ve oyun sıralamasında yarışır. Ücretsiz Supabase planı yeterli.

> Durum (24 Aralık 2026): Kurulum bitti. Discord girişi ve pilot eşleşmesi gerçek hesapla denendi. Girişi kapatmak gerekirse `ayar.js` içinde `acik:false` yapılır ve `scripts/release.ps1` çalıştırılır.

## 1. Supabase projesi

1. [supabase.com](https://supabase.com) üzerinde hesap aç, **New project** ile ücretsiz bir proje oluştur. Bölge olarak Frankfurt uygun. Veritabanı parolasını kendin belirle ve sakla, sitede kullanılmaz.
2. **SQL Editor** > yeni sorgu aç, `supabase/schema.sql` dosyasının tamamını yapıştır, **Run** de. Bir kez çalıştırılır.

## 2. Discord uygulaması

1. Supabase'de **Authentication > Sign In / Providers > Discord** bölümünü aç. Oradaki **Callback URL** değerini kopyala (`https://lrtabmkmfmswvspavyeb.supabase.co/auth/v1/callback`).
2. [discord.com/developers/applications](https://discord.com/developers/applications) > **New Application**, adı "FPL Paddock League" olabilir.
3. **OAuth2 > Redirects** alanına kopyaladığın adresi ekle ve kaydet.
4. Aynı sayfadaki **Client ID** ve **Client Secret** değerlerini Supabase'deki Discord bölümüne yapıştır, sağlayıcıyı aç, kaydet. Client Secret başka hiçbir yere yazılmaz.

Bot kurmaya veya sunucuya bir şey eklemeye gerek yok.

## 3. Dönüş adresleri

**Authentication > URL Configuration**:

- Site URL: `https://omeruzunsoy.github.io/fpl-paddock-league/`
- Redirect URLs: `https://omeruzunsoy.github.io/fpl-paddock-league/` ve deneme için `http://localhost:8080/`

## 4. Siteye bağla

**Project Settings > API Keys** bölümündeki `sb_publishable_...` anahtarını ve proje adresini `ayar.js` dosyasına yaz:

```js
export const supabase={
 acik:true,
 url:'https://PROJE.supabase.co',
 key:'sb_publishable_...'
};
```

Bu anahtar herkese açık olabilir, korumayı `schema.sql` içindeki kurallar yapar. `sb_secret_...` veya `service_role` anahtarını siteye **asla** yazma. Sonra `scripts/release.ps1` çalıştır.

## Pilot, patron ve izleyici

Üye Discord ile girince sunucudaki takma adı okunur (`Ömer Uzunsoy #28 | RedBull #2`). Ad, olmazsa ilk ad ve yarış numarası kadrodaki pilotla eşleşir. `Mete Toprak | McLaren Takım P.` biçimindeki adlar o takımın patronu olur. İkisine de uymayan herkes izleyicidir, o da bütün oyunları oynar. Kimse listeden pilot seçmez.

Bir pilotu veya takım patronluğunu tek hesap alabilir. Discord'da adı değişen üye siteden çıkıp yeniden girince yeri güncellenir. Eski sahibinin yerini boşaltmak için Supabase'de **Table Editor > profiles** içinden `pilot_id` veya `boss_team` alanını sil. Yeni bir takım eklenirse `boss_team` kuralındaki listeye de yaz.

## Bilmen gerekenler

- Ücretsiz proje bir hafta kadar hiç kullanılmazsa duraklatılır. Veri silinmez, panelden tekrar başlatılır.
- Kadro kilit saatleri `locks` tablosunda. Etap tarihi değişirse `season.js` ile birlikte burayı da değiştir.
- Ortak ligde yalnızca kilitten önce hesaba kaydedilen kadrolar sayılır. Giriş açılmadan önce tarayıcıda oynanan etaplar ortak tabloya taşınmaz.
- Tahminler, kadrolar gibi sıralama başlayınca kilitlenir ve o ana kadar kimse başkasının tahminini okuyamaz.
- Fantasy ve tahmin puanları saklanmaz, site bunları yarış sonucundan hesaplar. Bütçe ve transfer kuralları da hesapta uygulanır.
- Mini oyun skorunu tarayıcı gönderir. Kod bilen biri sahte skor yollayabilir. Ödüllü bir şey için kullanma.
- Discord kimlik numarası siteden okunamaz. E-posta yalnızca Supabase'in giriş kayıtlarında durur.
- Bir üyeyi silmek için **Authentication > Users** içinden sil, kadroları ve skorları da gider.
