# release.mjs ile ayni isi Node kurmadan yapar: tum yerel modul ve stillere ortak surum damgasi basar.
$ErrorActionPreference = 'Stop'
$kok = Split-Path $PSScriptRoot -Parent
$utf = New-Object Text.UTF8Encoding $false
function Read-Source([string]$ad) { [IO.File]::ReadAllText((Join-Path $kok $ad)) }
$html = Read-Source 'index.html'
$eski = [long][regex]::Match($html, 'name="fpl-release" content="(\d+)"').Groups[1].Value
$simdi = [long]([DateTime]::UtcNow - [DateTime]'1970-01-01').TotalMilliseconds
$surum = [Math]::Max($eski + 1, $simdi)
$moduller = New-Object System.Collections.Specialized.OrderedDictionary
function Add-Module([string]$ad) {
  if ($moduller.Contains($ad)) { return }
  $moduller[$ad] = "${ad}?v=$surum"
  foreach ($m in [regex]::Matches((Read-Source $ad), '(?:\bfrom\s*|\bimport\()[''"](\./[\w-]+\.js)[''"]')) { Add-Module $m.Groups[1].Value }
}
$html = [regex]::Replace($html, 'name="fpl-release" content="\d+"', "name=`"fpl-release`" content=`"$surum`"")
$html = [regex]::Replace($html, '(src|href)="([\w-]+\.(?:js|css))(?:\?v=\d+)?"', {
  param($m) $f = $m.Groups[2].Value
  if ($f.EndsWith('.js')) { Add-Module "./$f" } elseif (-not (Test-Path (Join-Path $kok $f))) { throw "Dosya yok: $f" }
  "$($m.Groups[1].Value)=`"$f`?v=$surum`""
})
$satirlar = ($moduller.Keys | ForEach-Object { "    `"$_`": `"$($moduller[$_])`"" }) -join ",`n"
$harita = "<script type=`"importmap`">{`n  `"imports`": {`n$satirlar`n  }`n}</script>"
$html = [regex]::Replace($html, '(?s)<script type="importmap">.*?</script>', { param($m) $harita })
[IO.File]::WriteAllText((Join-Path $kok 'index.html'), $html, $utf)
Write-Host "$surum - $($moduller.Count) modul"
