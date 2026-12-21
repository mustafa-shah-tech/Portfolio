param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^[a-f0-9]{32}$')]
    [string]$AccountId
)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$hostedConfig = Get-Content -LiteralPath (Join-Path $PSScriptRoot '../admin-auth/wrangler.hosted.jsonc') -Raw | ConvertFrom-Json
$database = @($hostedConfig.d1_databases | Where-Object { $_.binding -eq 'DB' -and $_.database_name -eq 'portfolio-admin' })
if ($hostedConfig.name -ne 'portfolio-admin' -or $database.Count -ne 1 -or
    $database[0].database_id -notmatch '^[a-f0-9-]{36}$') {
    throw 'The hosted admin database binding could not be verified.'
}
$enrollment = [IO.File]::ReadAllText((Join-Path $PSScriptRoot '../admin-auth/owner-enrollment.sql'))
$endpoint = "https://api.cloudflare.com/client/v4/accounts/$AccountId/d1/database/$($database[0].database_id)/query"

function Invoke-RecoveryQuery($Statement, $Parameters) {
    $credential = $env:CLOUDFLARE_API_TOKEN
    if (-not $credential) {
        $cloudflareCli = Get-Command cf.cmd -ErrorAction Stop
        $previousErrorAction = $ErrorActionPreference
        try {
            # cf writes successful pagination notices to stderr. Check its exit code.
            $ErrorActionPreference = 'Continue'
            & $cloudflareCli.Source accounts list *> $null
            $refreshExitCode = $LASTEXITCODE
        } finally {
            $ErrorActionPreference = $previousErrorAction
        }
        if ($refreshExitCode -ne 0) { throw 'Cloudflare sign-in required.' }
        $profilePath = Join-Path $env:APPDATA 'xdg.config/cloudflare/config/default.json'
        $credential = (Get-Content -LiteralPath $profilePath -Raw | ConvertFrom-Json).oauth_token
    }
    if (-not $credential) { throw 'Cloudflare sign-in required.' }
    $payload = @{ sql = $Statement; params = $Parameters } | ConvertTo-Json -Compress
    $response = Invoke-RestMethod -Uri $endpoint -Method Post -Headers @{ Authorization = "Bearer $credential" } `
        -ContentType 'application/json; charset=utf-8' -Body $payload -TimeoutSec 25
    if (-not $response.success -or -not $response.result[0].success) { throw 'Cloudflare rejected the operation.' }
    $response.result[0].results
}

$form = New-Object Windows.Forms.Form
$form.Text = 'Portfolio Admin - Private account recovery'
$form.ClientSize = New-Object Drawing.Size(470, 330)
$form.StartPosition = 'CenterScreen'
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
$form.MinimizeBox = $false
$form.TopMost = $true

function Add-Label([string]$Text, [int]$Y, [int]$Height = 24) {
    $label = New-Object Windows.Forms.Label
    $label.Text = $Text
    $label.Location = New-Object Drawing.Point(20, $Y)
    $label.Size = New-Object Drawing.Size(430, $Height)
    $form.Controls.Add($label)
    $label
}

function Add-Input([int]$Y, [int]$MaxLength, [bool]$Masked) {
    $inputBox = New-Object Windows.Forms.TextBox
    $inputBox.Location = New-Object Drawing.Point(20, $Y)
    $inputBox.Size = New-Object Drawing.Size(430, 24)
    $inputBox.MaxLength = $MaxLength
    $inputBox.UseSystemPasswordChar = $Masked
    $form.Controls.Add($inputBox)
    $inputBox
}

$null = Add-Label 'Choose the username and password for your existing portfolio owner account. Passwords stay in this window and are not sent to Cloudflare.' 16 42
$null = Add-Label 'Username (3-40 letters, digits, periods, underscores or hyphens)' 68
$usernameField = Add-Input 92 40 $false
$null = Add-Label 'Password (at least 15 characters)' 123
$passwordField = Add-Input 147 256 $true
$null = Add-Label 'Confirm password' 178
$confirmationField = Add-Input 202 256 $true
$statusLabel = Add-Label '' 236 42
$save = New-Object Windows.Forms.Button
$save.Text = 'Initialize owner account'
$save.Location = New-Object Drawing.Point(20, 286)
$save.Size = New-Object Drawing.Size(185, 30)
$form.Controls.Add($save)
$form.AcceptButton = $save

$save.Add_Click({
    $username = $usernameField.Text.Trim().ToLowerInvariant()
    $password = $passwordField.Text
    if ($username -cnotmatch '^[a-z0-9][a-z0-9._-]{2,39}$') {
        $statusLabel.Text = 'Enter a valid username.'
        return
    }
    $length = [Globalization.StringInfo]::ParseCombiningCharacters($password).Length
    if ($length -lt 15 -or -not $password.Trim() -or $password -ieq $username -or
        $password -match '^(password|1234567890|qwerty|letmein|admin)+[\d!._-]*$' -or $password -cne $confirmationField.Text) {
        $statusLabel.Text = 'Use a strong password of at least 15 characters and confirm it.'
        return
    }

    $save.Enabled = $false
    $passwordField.Clear()
    $confirmationField.Clear()
    $statusLabel.Text = 'Checking Cloudflare authorization and initializing the account...'
    $form.Refresh()
    $salt = New-Object byte[] 16
    $passwordBytes = [Text.Encoding]::UTF8.GetBytes($password)
    $password = $null
    $keyDerivation = $null
    $verifier = $null
    try {
        $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
        try { $rng.GetBytes($salt) } finally { $rng.Dispose() }
        $iterations = 600000
        $keyDerivation = [Security.Cryptography.Rfc2898DeriveBytes]::new($passwordBytes, $salt, $iterations, [Security.Cryptography.HashAlgorithmName]::SHA256)
        $verifier = $keyDerivation.GetBytes(32)
        $saltHex = [BitConverter]::ToString($salt).Replace('-', '').ToLowerInvariant()
        $verifierHex = [BitConverter]::ToString($verifier).Replace('-', '').ToLowerInvariant()
        $rows = @(Invoke-RecoveryQuery $enrollment @($username, $saltHex, $verifierHex, [string]$iterations))
        if ($rows.Count -ne 1 -or $rows[0].version -ne 1) {
            $statusLabel.Text = 'No changes made. The account already exists or has an active session.'
            return
        }
        $form.AcceptButton = $null
        $statusLabel.Text = 'Account initialized. Sign in to Portfolio Admin with the credentials you chose.'
        try { Start-Process 'https://portfolio-admin.musstafashah.workers.dev/auth/login' }
        catch { $statusLabel.Text = 'Account initialized. Open the Portfolio Admin sign-in page in your browser.' }
    } catch {
        $statusLabel.Text = 'Could not confirm initialization. Check Cloudflare sign-in and owner status before retrying.'
    } finally {
        [Array]::Clear($passwordBytes, 0, $passwordBytes.Length)
        if ($verifier) { [Array]::Clear($verifier, 0, $verifier.Length) }
        if ($keyDerivation) { $keyDerivation.Dispose() }
        if ($form.AcceptButton) { $save.Enabled = $true }
    }
})

[void]$form.ShowDialog()
$form.Dispose()
