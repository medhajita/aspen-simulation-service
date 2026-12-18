# Cree le client confidentiel "security-annuaire" (compte de service, view-users, view-realm, manage-users)
# utilise par le Security Service pour lister les comptes d'une classe.
# Le secret est genere, ecrit dans ASPEN-SECURITY\.env (ignore par Git) et jamais affiche.
param([string]$Keycloak = 'http://localhost:8180', [string]$Realm = 'aspen',
      [string]$EnvSecurity = '..\..\..\ASPEN-SECURITY\.env')
$ErrorActionPreference = 'Stop'
$racine = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$admin = (Get-Content (Join-Path $racine '.env') | Where-Object { $_ -match '^KEYCLOAK_ADMIN_PASSWORD=' }) -replace '^KEYCLOAK_ADMIN_PASSWORD=', ''
$jeton = (Invoke-RestMethod -Method Post -Uri "$Keycloak/realms/master/protocol/openid-connect/token" `
  -Body @{ grant_type = 'password'; client_id = 'admin-cli'; username = 'admin'; password = $admin }).access_token
$h = @{ Authorization = "Bearer $jeton" }
$api = "$Keycloak/admin/realms/$Realm"
$secret = -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 32 | ForEach-Object { [char]$_ })

$existant = Invoke-RestMethod -Uri "$api/clients?clientId=security-annuaire" -Headers $h
if ($existant.Count -gt 0) { Invoke-RestMethod -Method Delete -Uri "$api/clients/$($existant[0].id)" -Headers $h | Out-Null }
$corps = '{"clientId":"security-annuaire","publicClient":false,"serviceAccountsEnabled":true,"standardFlowEnabled":false,"directAccessGrantsEnabled":false,"secret":"' + $secret + '"}'
Invoke-RestMethod -Method Post -Uri "$api/clients" -Headers $h -ContentType 'application/json' -Body $corps | Out-Null
$id = (Invoke-RestMethod -Uri "$api/clients?clientId=security-annuaire" -Headers $h)[0].id
$sa = (Invoke-RestMethod -Uri "$api/clients/$id/service-account-user" -Headers $h).id
$rm = (Invoke-RestMethod -Uri "$api/clients?clientId=realm-management" -Headers $h)[0].id
# view-users et view-realm (lecture), manage-users (creation de comptes etudiants).
$roles = foreach ($n in 'view-users', 'view-realm', 'manage-users') { Invoke-RestMethod -Uri "$api/clients/$rm/roles/$n" -Headers $h }
$map = '[' + (($roles | ForEach-Object { '{"id":"' + $_.id + '","name":"' + $_.name + '"}' }) -join ',') + ']'
Invoke-RestMethod -Method Post -Uri "$api/users/$sa/role-mappings/clients/$rm" -Headers $h -ContentType 'application/json' -Body $map | Out-Null

$cible = Join-Path $PSScriptRoot $EnvSecurity
$lignes = @(); if (Test-Path $cible) { $lignes = Get-Content $cible | Where-Object { $_ -notmatch '^SECURITY_ANNUAIRE_SECRET=' } }
# UTF-8 sans BOM : un BOM en tete du fichier casse la lecture de la 1re variable (grep, docker compose).
[IO.File]::WriteAllLines($cible, [string[]]($lignes + "SECURITY_ANNUAIRE_SECRET=$secret"), (New-Object Text.UTF8Encoding($false)))
"Client security-annuaire pret ; secret ecrit dans $cible"
