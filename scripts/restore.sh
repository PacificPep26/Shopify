#!/usr/bin/env bash
# Khôi phục từ file sao lưu. Dùng --drop nên ghi đè dữ liệu hiện tại của DB shoptify.
# Tham số 2 (tuỳ chọn): tên DB đích để thử khôi phục mà không đụng dữ liệu thật, ví dụ: scripts/restore.sh file.gz shoptify_test
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f "${1:-}" ] || { echo "Dùng: $0 <file.gz> [db-đích]" >&2; exit 1; }
target="${2:-shoptify}"
docker compose exec -T mongo mongorestore --archive --gzip --drop --nsFrom 'shoptify.*' --nsTo "${target}.*" < "$1"
echo "Đã khôi phục vào DB: $target"
