# Crée les comptes de test du realm aspen (étudiants et enseignants de la classe de test).
# Les mots de passe sont générés au hasard et écrits dans utilisateurs-test.txt (ignoré par Git).
# Usage : powershell -File docker/keycloak/creer-utilisateurs.ps1   (Keycloak démarré, .env présent)
$ErrorActionPreference = 'Stop'
$racine = Resolve-Path "$PSScriptRoot/../.."
$admin = (Get-Content "$racine/.env" | Where-Object { $_ -match '^KEYCLOAK_ADMIN_PASSWORD=' }) -replace '^KEYCLOAK_ADMIN_PASSWORD=', ''
$kc = 'http://localhost:8180'
$classe = 'classe-dev'

$jeton = (Invoke-RestMethod -Method Post -Uri "$kc/realms/master/protocol/openid-connect/token" -Body @{
  grant_type = 'password'; client_id = 'admin-cli'; username = 'admin'; password = $admin }).access_token
$h = @{ Authorization = "Bearer $jeton" }

function Nouveau-MotDePasse { -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 14 | ForEach-Object { [char]$_ }) }

$comptes = @(
  @{ u = 'etudiant1'; role = 'etudiant';   prenom = 'Étudiant'; nom = 'Un' },
  @{ u = 'etudiant2'; role = 'etudiant';   prenom = 'Étudiant'; nom = 'Deux' },
  @{ u = 'etudiant3'; role = 'etudiant';   prenom = 'Étudiant'; nom = 'Trois' },
  @{ u = 'enseignant1'; role = 'enseignant'; prenom = 'Enseignant'; nom = 'Un' },
  @{ u = 'enseignant2'; role = 'enseignant'; prenom = 'Enseignant'; nom = 'Deux' }
)
$sortie = @()
foreach ($c in $comptes) {
  $mdp = Nouveau-MotDePasse
  $corps = @{
    username = $c.u; email = "$($c.u)@aspen.local"; firstName = $c.prenom; lastName = $c.nom
    enabled = $true; emailVerified = $true
    attributes = @{ organization_id = @($classe) }
    credentials = @(@{ type = 'password'; value = $mdp; temporary = $false })
  } | ConvertTo-Json -Depth 5
  try {
    Invoke-RestMethod -Method Post -Uri "$kc/admin/realms/aspen/users" -Headers $h -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($corps)) | Out-Null
  } catch {
    if ($_.Exception.Response.StatusCode.value__ -eq 409) { Write-Host "$($c.u) existe déjà, ignoré"; continue } else { throw }
  }
  $id = (Invoke-RestMethod -Uri "$kc/admin/realms/aspen/users?username=$($c.u)&exact=true" -Headers $h)[0].id
  $role = Invoke-RestMethod -Uri "$kc/admin/realms/aspen/roles/$($c.role)" -Headers $h
  Invoke-RestMethod -Method Post -Uri "$kc/admin/realms/aspen/users/$id/role-mappings/realm" -Headers $h -ContentType 'application/json' -Body ('[{"id":"' + $role.id + '","name":"' + $role.name + '"}]') | Out-Null
  $sortie += "$($c.u) ($($c.role)) : $mdp"
}
if ($sortie.Count -gt 0) { $sortie | Add-Content -Path "$PSScriptRoot/utilisateurs-test.txt" -Encoding utf8 }
Write-Host "Comptes créés : $($sortie.Count). Mots de passe dans docker/keycloak/utilisateurs-test.txt (non versionné)."
