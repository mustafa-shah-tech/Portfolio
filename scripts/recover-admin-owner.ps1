param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^[a-f0-9]{32}$')]
    [string]$AccountId,
    [switch]$Upgrade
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
$sqlFile = if ($Upgrade) { 'owner-verifier-upgrade.sql' } else { 'owner-enrollment.sql' }
$ownerWrite = [IO.File]::ReadAllText((Join-Path $PSScriptRoot "../admin-auth/$sqlFile"))
$readPrevious = "SELECT salt,password_hash,password_algorithm,iterations,version FROM owner_account WHERE id = 'portfolio-owner' AND password_algorithm = 'pbkdf2-sha256' AND iterations = 600000"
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

function Get-PrivateVerifier($Password, $Username, $Previous) {
    $start = New-Object Diagnostics.ProcessStartInfo
    $start.FileName = (Get-Command node.exe -ErrorAction Stop).Source
    $start.Arguments = '"' + (Join-Path $PSScriptRoot 'admin-owner-credential.mjs') + '"'
    $start.UseShellExecute = $false
    $start.CreateNoWindow = $true
    $start.RedirectStandardInput = $true
    $start.RedirectStandardOutput = $true
    $start.RedirectStandardError = $true
    $payload = @{ password = $Password; username = $Username; previous = $Previous } | ConvertTo-Json -Compress
    $bytes = [Text.Encoding]::UTF8.GetBytes($payload)
    $process = $null
    try {
        $process = [Diagnostics.Process]::Start($start)
        $stdin = $process.StandardInput.BaseStream
        $stdin.Write($bytes, 0, $bytes.Length)
        $stdin.Close()
        $output = $process.StandardOutput.ReadToEnd()
        $null = $process.StandardError.ReadToEnd()
        $process.WaitForExit()
        if ($process.ExitCode -ne 0) { throw 'Local password verification failed.' }
        $output | ConvertFrom-Json
    } finally {
        [Array]::Clear($bytes, 0, $bytes.Length)
        if ($process) { $process.Dispose() }
    }
}

$form = New-Object Windows.Forms.Form
$form.Text = if ($Upgrade) { 'Portfolio Admin - Repair sign-in' } else { 'Portfolio Admin - Private account recovery' }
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

if ($Upgrade) {
    $null = Add-Label 'Enter the password you chose in the private recovery window. The repair keeps your current username and password.' 16 42
    $null = Add-Label 'Your password is verified on this computer.' 68
    $null = Add-Label 'Current password' 123
} else {
    $null = Add-Label 'Choose the username and password for your existing portfolio owner account. Your password stays on this computer.' 16 42
    $null = Add-Label 'Username (3-40 letters, digits, periods, underscores or hyphens)' 68
    $usernameField = Add-Input 92 40 $false
    $null = Add-Label 'Password (at least 15 characters)' 123
}
$passwordField = Add-Input 147 256 $true
$null = Add-Label 'Confirm password' 178
$confirmationField = Add-Input 202 256 $true
$statusLabel = Add-Label '' 236 42
$save = New-Object Windows.Forms.Button
$save.Text = if ($Upgrade) { 'Repair sign-in' } else { 'Initialize owner account' }
$save.Location = New-Object Drawing.Point(20, 286)
$save.Size = New-Object Drawing.Size(185, 30)
$form.Controls.Add($save)
$form.AcceptButton = $save

$save.Add_Click({
    $username = if ($Upgrade) { '' } else { $usernameField.Text.Trim().ToLowerInvariant() }
    $password = $passwordField.Text
    if (-not $Upgrade -and $username -cnotmatch '^[a-z0-9][a-z0-9._-]{2,39}$') {
        $statusLabel.Text = 'Enter a valid username.'
        return
    }
    if (-not $password -or $password -cne $confirmationField.Text) {
        $statusLabel.Text = 'Enter the same password in both fields.'
        return
    }

    $save.Enabled = $false
    $passwordField.Clear()
    $confirmationField.Clear()
    $statusLabel.Text = 'Checking Cloudflare authorization and your password locally...'
    $form.Refresh()
    try {
        $previous = $null
        if ($Upgrade) {
            $owners = @(Invoke-RecoveryQuery $readPrevious @())
            if ($owners.Count -ne 1) {
                $statusLabel.Text = 'No old verifier found. Try signing in at Portfolio Admin.'
                return
            }
            $previous = $owners[0]
        }
        $verifier = Get-PrivateVerifier $password $username $previous
        $password = $null
        if (-not $verifier.matched) {
            $statusLabel.Text = if ($Upgrade) { 'That password did not match your existing account.' } else { 'Use a strong password of at least 15 characters.' }
            return
        }
        $parameters = if ($Upgrade) {
            @($verifier.salt, $verifier.passwordHash, [string]$previous.version)
        } else {
            @($username, $verifier.salt, $verifier.passwordHash)
        }
        $expectedVersion = if ($Upgrade) { $previous.version + 1 } else { 1 }
        $rows = @(Invoke-RecoveryQuery $ownerWrite $parameters)
        if ($rows.Count -ne 1 -or $rows[0].version -ne $expectedVersion) {
            $statusLabel.Text = 'No changes made. The account changed or has an active session.'
            return
        }
        $form.AcceptButton = $null
        $statusLabel.Text = if ($Upgrade) { 'Password upgraded. Sign in with your existing username and password.' } else { 'Account initialized. Sign in with the credentials you chose.' }
        try { Start-Process 'https://portfolio-admin.musstafashah.workers.dev/auth/login' }
        catch { $statusLabel.Text = 'Account updated. Open the Portfolio Admin sign-in page in your browser.' }
    } catch {
        $statusLabel.Text = 'Could not confirm the account update. Check Cloudflare sign-in before retrying.'
    } finally {
        $password = $null
        if ($form.AcceptButton) { $save.Enabled = $true }
    }
})

[void]$form.ShowDialog()
$form.Dispose()
