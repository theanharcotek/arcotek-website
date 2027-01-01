# ĐỌC TRƯỚC – ARCOTEK GĐ 2.3.5.3

**NO-GO cho dữ liệu thật. Chưa chuyển sang Staging.**

Nhánh `gd-2353` từ `2b3f661`. Chưa merge, chưa deploy, không bật billing, không đụng production / Firebase / Drive / Apps Script thật. Chỉ dùng dữ liệu giả.

Môi trường của Claude vẫn **không tải được Firestore Emulator** (storage.googleapis.com 403). Vì vậy mọi pha Emulator ghi **CHƯA KIỂM THỬ**. Gói này đóng gói đủ để chạy kiểm thử độc lập (HUONG-DAN-CHAY-LAI.md).

**Nhãn kết quả**
| Nhãn | Nghĩa |
|---|---|
| PASS MÔ PHỎNG | Firestore giả lập |
| PASS MÔ PHỎNG (Firestore giả lập + Auth Emulator thật) | Auth Emulator chạy thật bằng `firebase-tools` cục bộ |
| Ước tính tĩnh | mô hình chi phí Rules |
| CHƯA KIỂM THỬ | mọi pha cần Firestore Emulator |

**Đọc theo thứ tự**
1. GD2.3.5.3-BAO-CAO.md – tóm tắt, trước / sau, lỗi còn lại
2. ROOT-CAUSE-REPORT.md
3. RULES-1000-REPORT.md
4. FINANCIAL-EVIDENCE-REPORT.md
5. BACKUP-RESTORE-DR-REPORT.md
6. FREE-TIER-7-USERS.md
7. RPO-RTO-REPORT.md
8. TEST-CHECKLIST.md
9. HUONG-DAN-CHAY-LAI.md
10. HUONG-DAN-KHOI-PHUC-KHAN-CAP.md
11. SECURITY-REPORT.md
12. PRODUCTION-READINESS.md
13. DANH-SACH-THAY-DOI.md
