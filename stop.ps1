$ErrorActionPreference = 'Continue'

$services = [ordered]@{
    5000 = 'Backend (dotnet run)'
    5173 = 'Frontend (npm run dev)'
}

$stoppedPorts = @()

foreach ($port in $services.Keys) {
    $connections = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue
    $owners = @($connections | Select-Object -ExpandProperty OwningProcess -Unique)

    if ($owners.Count -eq 0) {
        Write-Host "Nothing listening on port $port ($($services[$port]))."
        continue
    }

    foreach ($ownerPid in $owners) {
        if ($ownerPid -eq $PID) {
            Write-Host "Skipping current PowerShell process (PID $ownerPid) on port $port."
            continue
        }

        try {
            Stop-Process -Id $ownerPid -Force -ErrorAction Stop
            Write-Host "Stopped $($services[$port]) on port $port (PID $ownerPid)."
            $stoppedPorts += $port
        } catch {
            Write-Host "Could not stop PID $ownerPid on port $port : $($_.Exception.Message)" -ForegroundColor Yellow
        }
    }
}

# Close only Brave windows showing this app; never kill the whole browser.
$braveWindows = @(Get-Process -Name brave -ErrorAction SilentlyContinue | Where-Object {
    $_.MainWindowTitle -and ($_.MainWindowTitle -match 'Krillion|localhost:5173')
})

if ($braveWindows.Count -eq 0) {
    Write-Host 'No Brave window titled Krillion / localhost:5173 was found.'
} else {
    foreach ($window in $braveWindows) {
        try {
            if ($window.CloseMainWindow()) {
                Write-Host "Closed Brave window: $($window.MainWindowTitle)"
            } else {
                Write-Host "Could not close Brave window politely: $($window.MainWindowTitle)" -ForegroundColor Yellow
            }
        } catch {
            Write-Host "Could not close Brave window '$($window.MainWindowTitle)': $($_.Exception.Message)" -ForegroundColor Yellow
        }
    }
}

if ($stoppedPorts.Count -eq 0) {
    Write-Host 'Done. Nothing was stopped.'
} else {
    Write-Host "Done. Stopped port(s): $($stoppedPorts -join ', ')."
}
