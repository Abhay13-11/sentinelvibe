#!/usr/bin/env bash
set -euo pipefail

CONTAINER="${1:-sentinelvibe-postgres}"
DB="${POSTGRES_DB:-sentinelvibe}"
USER="${POSTGRES_USER:-sentinelvibe}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"

mkdir -p "$BACKUP_DIR"
OUT_FILE="$BACKUP_DIR/sentinelvibe-$(date +%Y%m%d-%H%M%S).sql.gz"

echo "Backing up $DB from $CONTAINER to $OUT_FILE..."
docker exec "$CONTAINER" pg_dump -U "$USER" -d "$DB" --clean --if-exists | gzip > "$OUT_FILE"
echo "Backup complete: $OUT_FILE"
