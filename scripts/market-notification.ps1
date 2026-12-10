param([Parameter(Mandatory)][string]$Payload, [switch]$Verify)

$ErrorActionPreference = 'Stop'
$message = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($Payload)) | ConvertFrom-Json
$appId = 'Axiom.MarketDesk'
$registration = "HKCU:\Software\Classes\AppUserModelId\$appId"
if (-not (Test-Path -LiteralPath $registration)) {
    New-Item -Path $registration -Force | Out-Null
    New-ItemProperty -LiteralPath $registration -Name DisplayName -Value 'Axiom Market Desk' -PropertyType String -Force | Out-Null
}

[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null
[Windows.UI.Notifications.ToastNotification, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null
[Windows.UI.Notifications.ToastNotifier, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null
[Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null
$notifier = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($appId)
if ($null -ne $notifier.Setting -and [string]$notifier.Setting -ne 'Enabled') { throw "Windows notifications are $($notifier.Setting)." }
if ($message.Probe) { return }

$title = [Security.SecurityElement]::Escape([string]$message.Title)
$body = [Security.SecurityElement]::Escape([string]$message.Message)
$launch = 'http://localhost:4175/'
if ($message.Symbol) { $launch += '?symbol=' + [uri]::EscapeDataString([string]$message.Symbol) }
$document = [Windows.Data.Xml.Dom.XmlDocument]::new()
$document.LoadXml("<toast activationType='protocol' launch='$launch'><visual><binding template='ToastGeneric'><text>$title</text><text>$body</text></binding></visual></toast>")
$toast = [Windows.UI.Notifications.ToastNotification]::new($document)
$toast.Tag = [string]$message.Tag
$toast.Group = 'AxiomMarket'
if ($message.Expires) { $toast.ExpirationTime = [DateTimeOffset]::FromUnixTimeMilliseconds([long]$message.Expires) }
$notifier.Show($toast)

if ($Verify) {
    Start-Sleep -Milliseconds 800
    $found = @([Windows.UI.Notifications.ToastNotificationManager]::History.GetHistory($appId) | Where-Object Tag -EQ $toast.Tag).Count
    if (-not $found) { throw 'The test notification is not in Windows notification history.' }
    Write-Output 'Windows stored the test notification.'
}
