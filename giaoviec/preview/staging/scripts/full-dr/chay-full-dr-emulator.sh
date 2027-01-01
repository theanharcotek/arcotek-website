#!/usr/bin/env bash
# DIỄN TẬP MẤT TOÀN BỘ HỆ THỐNG TRÊN EMULATOR THẬT (E3) – GĐ 2.3.5.1: gọi bộ chạy chung qa-emulator/chay-e-2351.sh
# (Rules sao chép vào thư mục cấu hình + kiểm SHA-256, thư mục riêng mỗi lần chạy, nguồn lỗi → không chạy đích, mã thoát thật, chạy 2 lần độc lập).
set -uo pipefail
exec bash "$(dirname "$0")/../qa-emulator/chay-e-2351.sh" E3
