#!/usr/bin/env bash
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "Usage: $0 <backup-file.sql.gz> [container]"
  exit 1
fi

BACKUP_FILE="$1"
CONTAINER="${2:-sentinelvibe-postgres}"
DB="${POSTGRES_DB:-sentinelvibe}"
USER="${POSTGRES_USER:-sentinelvibe}"

echo "Restoring $DB in $CONTAINER from $BACKUP_FILE..."
gunzip -c "$BACKUP_FILE" | docker exec -i "$CONTAINER" psql -U "$USER" -d "$DB"
echo "Restore complete."
