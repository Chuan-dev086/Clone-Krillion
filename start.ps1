$ErrorActionPreference = 'Stop'

# Resolve repo root from this script's location so it works from any cwd.
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendPort = 5000
$frontendPort = 5173
$frontendUrl = 'http://localhost:5173'

function Test-Port([int]$Port) {
    try {
        $null = Invoke-WebRequest -Uri "http://localhost:$Port" -UseBasicParsing -TimeoutSec 1 -ErrorAction Stop
        return $true
    } catch {
        # Even a 404/405 HTTP response means the server is listening and up.
        if ($_.Exception.Response) {
            return $true
        }
        return $false
    }
}

# Start backend if its port is not already listening.
if (Test-Port $backendPort) {
    Write-Host "Backend already running on port $backendPort - skipping."
} else {
    Write-Host "Starting backend (dotnet run) on port $backendPort..."
    Start-Process powershell -WindowStyle Minimized -ArgumentList '-Command', "Set-Location -LiteralPath '$root\server'; dotnet run"
}

# Start frontend if its port is not already listening.
if (Test-Port $frontendPort) {
    Write-Host "Frontend already running on port $frontendPort - skipping."
} else {
    Write-Host "Starting frontend (npm run dev) on port $frontendPort..."
    Start-Process powershell -WindowStyle Minimized -ArgumentList '-Command', "Set-Location -LiteralPath '$root\client'; npm run dev"
}

# Wait up to 30s for both ports to respond.
Write-Host "Waiting for backend ($backendPort) and frontend ($frontendPort) to respond (30s timeout)..."
$deadline = (Get-Date).AddSeconds(30)
$backendUp = $false
$frontendUp = $false
while ((Get-Date) -lt $deadline) {
    $backendUp = Test-Port $backendPort
    $frontendUp = Test-Port $frontendPort
    if ($backendUp -and $frontendUp) { break }
    Start-Sleep -Seconds 1
}

if (-not ($backendUp -and $frontendUp)) {
    $missing = @()
    if (-not $backendUp) { $missing += "backend (port $backendPort)" }
    if (-not $frontendUp) { $missing += "frontend (port $frontendPort)" }
    Write-Host "Timed out waiting for: $($missing -join ', '). Check the server/client windows for errors." -ForegroundColor Red
    exit 1
}

Write-Host "Both services are up. Opening $frontendUrl ..."
$bravePaths = @(
    "$env:ProgramFiles\BraveSoftware\Brave-Browser\Application\brave.exe",
    "${env:ProgramFiles(x86)}\BraveSoftware\Brave-Browser\Application\brave.exe",
    "$env:LOCALAPPDATA\BraveSoftware\Brave-Browser\Application\brave.exe"
)
$braveExe = $bravePaths | Where-Object { Test-Path $_ } | Select-Object -First 1

if ($braveExe) {
    Start-Process -FilePath $braveExe -ArgumentList '--new-window', '--start-maximized',$frontendUrl

    # Brave ignores --start-maximized when forwarding to a running instance, so maximize the new window directly.
    if (-not ('Win32.NativeMethods' -as [type])) {
        Add-Type -Namespace Win32 -Name NativeMethods -MemberDefinition '[DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);'
    }
    $braveDeadline = (Get-Date).AddSeconds(5)
    while ((Get-Date) -lt $braveDeadline) {
        $braveWindow = Get-Process -Name brave -ErrorAction SilentlyContinue | Where-Object {
            $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -and ($_.MainWindowTitle -match 'Krillion|localhost:5173')
        } | Select-Object -First 1
        if ($braveWindow) {
            [void][Win32.NativeMethods]::ShowWindow($braveWindow.MainWindowHandle, 3)
            break
        }
        Start-Sleep -Milliseconds 200
    }
} else {
    Start-Process $frontendUrl
}
