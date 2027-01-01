# Kế hoạch triển khai – GĐ 2.3.5.2 (chưa thực hiện)

1. Review nhánh `gd-2352` (commit trong `COMMIT.txt`) và bản vá `patch/gd2352-tu-84bf18f.patch`. Bản vá áp được lên 84bf18f (đã kiểm `git apply --check`).
2. Chạy kiểm thử độc lập: không cần Emulator, rồi có Emulator. `ket-qua-tong-hop.json` phải `dat: true`.
3. Staging theo STAGING-PLAN.md → thí điểm 7 ngày.
4. Trước khi đổi Rules production:
   - quét production chỉ đọc;
   - nếu có tiền trong vùng chung: sao lưu → khôi phục vào Staging → `tach --ghi` có nhật ký và biên bản → xử lý giá trị chờ có phê duyệt → chủ doanh nghiệp duyệt;
   - **không chuyển đổi production trực tiếp**.
5. Production chỉ sau phê duyệt bằng văn bản. Claude không tự triển khai.
