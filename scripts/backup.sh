#!/usr/bin/env bash
# Sao lưu Mongo của docker compose ra file nén trong backups/ và giữ 14 bản mới nhất.
# Chạy định kỳ bằng cron/Task Scheduler, ví dụ mỗi đêm: 0 2 * * * cd /đường/dẫn/Shoptify && scripts/backup.sh
# Khôi phục: scripts/restore.sh backups/<file>.gz   (CHỈ chạy khi chắc chắn, nó ghi đè dữ liệu hiện tại)
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p backups
f="backups/shoptify-$(date +%Y%m%d-%H%M%S).gz"
docker compose exec -T mongo mongodump --db shoptify --archive --gzip > "$f"
[ -s "$f" ] || { echo "Sao lưu rỗng, hủy" >&2; rm -f "$f"; exit 1; }
ls -1t backups/shoptify-*.gz | tail -n +15 | xargs -r rm -f
echo "Đã sao lưu: $f ($(du -h "$f" | cut -f1))"
