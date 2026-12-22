param(
  [Parameter(Mandatory=$true)][string]$BackupFile,
  [string]$Container = "sentinelvibe-postgres",
  [string]$Database = "sentinelvibe",
  [string]$User = "sentinelvibe"
)

$ErrorActionPreference = "Stop"
if (-not (Test-Path $BackupFile)) {
  throw "Backup file not found: $BackupFile"
}

Write-Host "Restoring PostgreSQL database '$Database' in container '$Container' from '$BackupFile'..."
Get-Content $BackupFile -Raw | docker exec -i $Container psql -U $User -d $Database
Write-Host "Restore complete."
