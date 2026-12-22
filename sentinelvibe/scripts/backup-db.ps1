param(
  [string]$Container = "sentinelvibe-postgres",
  [string]$Database = "sentinelvibe",
  [string]$User = "sentinelvibe",
  [string]$BackupDir = ".\backups"
)

$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$outFile = Join-Path $BackupDir "sentinelvibe-$timestamp.sql"

Write-Host "Backing up PostgreSQL database '$Database' from container '$Container' to '$outFile'..."
docker exec $Container pg_dump -U $User -d $Database --clean --if-exists > $outFile
Write-Host "Backup complete: $outFile"
