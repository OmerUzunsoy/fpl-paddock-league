// Ortak lig için Supabase bağlantısı. İki alan boşken site veritabanı olmadan, yalnızca bu tarayıcıda çalışır.
// key alanına yalnızca "publishable" (veya eski adıyla "anon") anahtar yazılır. "secret" ya da "service_role" anahtarı buraya asla yazılmaz.
// acik: false yapılırsa giriş ve ortak lig kapanır, site yalnızca tarayıcıda çalışır.
export const supabase={
 acik:true,
 url:'https://lrtabmkmfmswvspavyeb.supabase.co',
 key:'sb_publishable_ZfmpsJHj9qaRWQFkIiBNag_dftVVrlv'
};
export const discordServer='1557757019434385538';
