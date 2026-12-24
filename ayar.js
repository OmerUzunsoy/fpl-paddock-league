// Ortak lig için Supabase bağlantısı. İki alan boşken site veritabanı olmadan, yalnızca bu tarayıcıda çalışır.
// key alanına yalnızca "publishable" (veya eski adıyla "anon") anahtar yazılır. "secret" ya da "service_role" anahtarı buraya asla yazılmaz.
// acik: Discord girişi Supabase'de açılana kadar false kalır, site o zamana kadar yalnızca tarayıcıda çalışır.
export const supabase={
 acik:false,
 url:'https://lrtabmkmfmswvspavyeb.supabase.co',
 key:'sb_publishable_ZfmpsJHj9qaRWQFkIiBNag_dftVVrlv'
};
export const discordServer='1557757019434385538';
