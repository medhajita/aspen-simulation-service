# Remet a zero les comptes etudiants du realm aspen et cree 5 classes (Msc Grp 1 a 5) de 5 etudiants
# fictifs, emails prenom.nom@edu.ece.fr. Les classes sont attribuees a enseignant1.
# Mots de passe temporaires aleatoires (changement obligatoire a la 1re connexion) ecrits dans
# etudiants-ece.txt (ignore par Git), jamais affiches.
# Usage : powershell -File docker/keycloak/creer-etudiants-ece.ps1   (Keycloak demarre, .env present)
$ErrorActionPreference = 'Stop'
$racine = Resolve-Path "$PSScriptRoot/../.."
$admin = (Get-Content "$racine/.env" | Where-Object { $_ -match '^KEYCLOAK_ADMIN_PASSWORD=' }) -replace '^KEYCLOAK_ADMIN_PASSWORD=', ''
$kc = 'http://localhost:8180'; $api = "$kc/admin/realms/aspen"; $organisation = 'classe-dev'
$jeton = (Invoke-RestMethod -Method Post -Uri "$kc/realms/master/protocol/openid-connect/token" -Body @{
  grant_type = 'password'; client_id = 'admin-cli'; username = 'admin'; password = $admin }).access_token
$h = @{ Authorization = "Bearer $jeton" }

function Sans-Accents([string]$t) {
  $n = $t.Normalize([Text.NormalizationForm]::FormD)
  (($n.ToCharArray() | Where-Object { [Globalization.CharUnicodeInfo]::GetUnicodeCategory($_) -ne 'NonSpacingMark' }) -join '').ToLower().Replace(' ', '-')
}
function Nouveau-MotDePasse { -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 12 | ForEach-Object { [char]$_ }) }
function Json-Utf8($o) { , [Text.Encoding]::UTF8.GetBytes(($o | ConvertTo-Json -Depth 6)) }

$groupes = [ordered]@{
  'Msc Grp 1' = @('Léa Martin', 'Hugo Bernard', 'Chloé Dubois', 'Lucas Thomas', 'Manon Robert')
  'Msc Grp 2' = @('Louis Richard', 'Camille Petit', 'Jules Durand', 'Inès Leroy', 'Nathan Moreau')
  'Msc Grp 3' = @('Sarah Simon', 'Théo Laurent', 'Emma Lefebvre', 'Maxime Michel', 'Jade Garcia')
  'Msc Grp 4' = @('Adam David', 'Lina Bertrand', 'Raphaël Roux', 'Zoé Vincent', 'Ethan Fournier')
  'Msc Grp 5' = @('Clara Morel', 'Antoine Girard', 'Alice André', 'Noah Lefèvre', 'Eva Mercier')
}

# 1. Supprimer les etudiants existants (role etudiant uniquement).
$anciens = Invoke-RestMethod -Uri "$api/roles/etudiant/users?max=1000" -Headers $h
foreach ($u in $anciens) { Invoke-RestMethod -Method Delete -Uri "$api/users/$($u.id)" -Headers $h | Out-Null }
Write-Host "Etudiants supprimes : $($anciens.Count)"

# 2. Classes de enseignant1.
$ens = (Invoke-RestMethod -Uri "$api/users?username=enseignant1&exact=true" -Headers $h)[0]
Invoke-RestMethod -Method Put -Uri "$api/users/$($ens.id)" -Headers $h -ContentType 'application/json; charset=utf-8' `
  -Body (Json-Utf8 @{ attributes = @{ organization_id = @($organisation); classes = @($groupes.Keys) } }) | Out-Null
$ens2 = (Invoke-RestMethod -Uri "$api/users?username=enseignant2&exact=true" -Headers $h)
if ($ens2.Count -gt 0) {
  Invoke-RestMethod -Method Put -Uri "$api/users/$($ens2[0].id)" -Headers $h -ContentType 'application/json; charset=utf-8' `
    -Body (Json-Utf8 @{ attributes = @{ organization_id = @($organisation) } }) | Out-Null
}

# 3. Creer les etudiants.
$role = Invoke-RestMethod -Uri "$api/roles/etudiant" -Headers $h
$map = '[{"id":"' + $role.id + '","name":"' + $role.name + '"}]'
$sortie = @()
foreach ($classe in $groupes.Keys) {
  foreach ($nomComplet in $groupes[$classe]) {
    $prenom, $nom = $nomComplet.Split(' ', 2)
    $login = (Sans-Accents $prenom) + '.' + (Sans-Accents $nom)
    $mdp = Nouveau-MotDePasse
    $corps = @{
      username = $login; email = "$login@edu.ece.fr"; firstName = $prenom; lastName = $nom
      enabled = $true; emailVerified = $true
      attributes = @{ organization_id = @($organisation); class_id = @($classe) }
      credentials = @(@{ type = 'password'; value = $mdp; temporary = $true })
    }
    Invoke-RestMethod -Method Post -Uri "$api/users" -Headers $h -ContentType 'application/json; charset=utf-8' -Body (Json-Utf8 $corps) | Out-Null
    $id = (Invoke-RestMethod -Uri "$api/users?username=$login&exact=true" -Headers $h)[0].id
    Invoke-RestMethod -Method Post -Uri "$api/users/$id/role-mappings/realm" -Headers $h -ContentType 'application/json' -Body $map | Out-Null
    $sortie += "$classe | $login@edu.ece.fr | $mdp"
  }
}
$sortie | Set-Content -Path "$PSScriptRoot/etudiants-ece.txt" -Encoding utf8
Write-Host "Etudiants crees : $($sortie.Count). Mots de passe temporaires : docker/keycloak/etudiants-ece.txt (non versionne)."
