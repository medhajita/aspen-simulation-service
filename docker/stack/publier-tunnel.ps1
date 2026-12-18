# Publie toute la pile (Keycloak, Security Service, backend, front) sur Internet via un tunnel
# Cloudflare gratuit. L'adresse https://xxx.trycloudflare.com est temporaire : elle change a
# chaque lancement. Le PC doit rester allume. Seul le front est expose (il relaie /api et le realm aspen).
#
# Usage : powershell -File docker/stack/publier-tunnel.ps1            (premier lancement : cree les comptes)
#         powershell -File docker/stack/publier-tunnel.ps1 -SansComptes  (comptes deja crees dans le volume)
# Arret : powershell -File docker/stack/publier-tunnel.ps1 -Arreter
# Prerequis : Docker, .env a la racine, docker/stack/outils/cloudflared.exe (non versionne).
param([switch]$SansComptes, [switch]$Arreter)
$ErrorActionPreference = 'Stop'
$racine = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$compose = Join-Path $PSScriptRoot 'compose.yml'
$cf = Join-Path $PSScriptRoot 'outils\cloudflared.exe'
$pidFichier = Join-Path $env:TEMP 'aspen-tunnel.pid'
$journal = Join-Path $env:TEMP 'aspen-tunnel.err'

function Arreter-Tunnel {
  if (Test-Path $pidFichier) {
    $p = Get-Process -Id ([int](Get-Content $pidFichier)) -ErrorAction SilentlyContinue
    if ($p -and $p.ProcessName -eq 'cloudflared') { Stop-Process -Id $p.Id -Force }
    Remove-Item $pidFichier -ErrorAction SilentlyContinue
  }
}

if ($Arreter) {
  Arreter-Tunnel
  docker compose --env-file (Join-Path $racine '.env') -f $compose down
  return
}

if (-not (Test-Path $cf)) { throw "cloudflared.exe absent : le telecharger depuis github.com/cloudflare/cloudflared/releases vers docker/stack/outils/." }
if (-not (Test-Path (Join-Path $racine '.env'))) { throw '.env absent a la racine (voir .env.example).' }

# 1) Tunnel : l'adresse publique est connue avant de demarrer la pile (elle sert d'emetteur des jetons).
Arreter-Tunnel
Remove-Item $journal -ErrorAction SilentlyContinue
$tunnel = Start-Process -FilePath $cf -ArgumentList 'tunnel', '--url', 'http://localhost:5173', '--no-autoupdate' `
  -RedirectStandardError $journal -RedirectStandardOutput (Join-Path $env:TEMP 'aspen-tunnel.log') -PassThru -WindowStyle Hidden
$tunnel.Id | Set-Content $pidFichier
$url = $null
for ($i = 0; $i -lt 40 -and -not $url; $i++) {
  Start-Sleep -Seconds 2
  if (Test-Path $journal) {
    $m = [regex]::Match((Get-Content $journal -Raw), 'https://[a-z0-9-]+\.trycloudflare\.com')
    if ($m.Success) { $url = $m.Value }
  }
}
if (-not $url) { Arreter-Tunnel; throw "Adresse du tunnel introuvable (voir $journal)." }
"Adresse publique : $url"

# 2) Pile Docker avec cette adresse publique (secret de l'annuaire lu dans security/.env, jamais affiche).
$env:PUBLIC_URL = $url
$envSecurity = Join-Path $racine 'security\.env'
if (Test-Path $envSecurity) {
  $l = Get-Content $envSecurity | Where-Object { $_ -match '^SECURITY_ANNUAIRE_SECRET=' } | Select-Object -First 1
  if ($l) { $env:SECURITY_ANNUAIRE_SECRET = $l -replace '^SECURITY_ANNUAIRE_SECRET=', '' }
}
docker compose --env-file (Join-Path $racine '.env') -f $compose up -d --build
if ($LASTEXITCODE -ne 0) { throw 'docker compose up a echoue.' }

# 3) Attente de Keycloak.
$kc = 'http://localhost:8180'
for ($i = 0; $i -lt 60; $i++) {
  try { Invoke-RestMethod -Uri "$kc/realms/aspen/.well-known/openid-configuration" -TimeoutSec 3 | Out-Null; break } catch { Start-Sleep -Seconds 3 }
}

# 4) Comptes (premier lancement) : etudiants, enseignants, client de l'annuaire. Mots de passe dans des fichiers ignores par Git.
if (-not $SansComptes) {
  & (Join-Path $racine 'docker\keycloak\creer-utilisateurs.ps1')
  & (Join-Path $racine 'docker\keycloak\creer-etudiants-ece.ps1')
  & (Join-Path $racine 'docker\keycloak\creer-client-annuaire.ps1')
  # Le Security Service relit le secret au demarrage : on le recree avec le nouveau secret.
  $l = Get-Content $envSecurity | Where-Object { $_ -match '^SECURITY_ANNUAIRE_SECRET=' } | Select-Object -First 1
  $env:SECURITY_ANNUAIRE_SECRET = $l -replace '^SECURITY_ANNUAIRE_SECRET=', ''
  docker compose --env-file (Join-Path $racine '.env') -f $compose up -d --force-recreate security
}

# 5) Le client public aspen-front accepte l'adresse du tunnel (redirection apres connexion).
$admin = ((Get-Content (Join-Path $racine '.env') | Where-Object { $_ -match '^KEYCLOAK_ADMIN_PASSWORD=' }) -replace '^KEYCLOAK_ADMIN_PASSWORD=', '')
$jeton = (Invoke-RestMethod -Method Post -Uri "$kc/realms/master/protocol/openid-connect/token" -Body @{
  grant_type = 'password'; client_id = 'admin-cli'; username = 'admin'; password = $admin }).access_token
$h = @{ Authorization = "Bearer $jeton" }
$client = (Invoke-RestMethod -Uri "$kc/admin/realms/aspen/clients?clientId=aspen-front" -Headers $h)[0]
$client.redirectUris = @('http://localhost:5173/*', "$url/*")
$client.webOrigins = @('http://localhost:5173', $url)
Invoke-RestMethod -Method Put -Uri "$kc/admin/realms/aspen/clients/$($client.id)" -Headers $h -ContentType 'application/json; charset=utf-8' `
  -Body ([Text.Encoding]::UTF8.GetBytes(($client | ConvertTo-Json -Depth 10))) | Out-Null

"Pret : $url"
"Arret : powershell -File docker/stack/publier-tunnel.ps1 -Arreter"
