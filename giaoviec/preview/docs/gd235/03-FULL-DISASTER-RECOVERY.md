# 03 – ARCOTEK FULL DISASTER RECOVERY TEST (GĐ 2.3.5)

## 1. Hai bản kiểm thử
| Bản | Tệp | Môi trường | Trạng thái |
|---|---|---|---|
| Mô phỏng | `staging/scripts/full-dr/full-dr-sim.mjs` | Firestore giả lập + Auth giả lập + Drive giả lập (trên đĩa) + Rules / cấu hình thật của repo + **mô hình quyền thật** | **16/16 PASS MÔ PHỎNG** |
| Emulator | `full-dr/full-dr-emulator.mjs`, `chay-full-dr-emulator.sh/.bat` (2 phiên `emulators:exec` – **tắt hẳn Emulator nguồn** rồi mở Emulator **mới, trống**) | Firestore Emulator + Auth Emulator + Rules thật + SDK máy khách; Drive giả lập | **CHƯA CHẠY** (môi trường Claude không tải được Emulator – 403). Lệnh và kết quả kỳ vọng ở mục 5 |

**Không ghi "PASS TOÀN HỆ THỐNG"**: Firestore/Auth Emulator, Firebase Staging, Google Drive thật, Microsoft 365 và Windows thật **chưa được xác minh**.

## 2. Dữ liệu thử (`full-dr/du-lieu-pccc.mjs`)
8 tài khoản (7 nhân sự + kỹ thuật, đủ 8 hồ sơ) + 1 tài khoản nghỉ việc (khóa); 6 công trình PCCC (thiết kế nhà xưởng, sprinkler, báo cháy, bảo trì, nghiệm thu, cung cấp vật tư…); 36 công việc nhiều bước; 16 mã vật tư PCCC; 3 PO × 2 lần giao (nhận thiếu / nhận vượt), phiếu nhập kho và giao thẳng công trình, xuất kho; dự toán + điều chỉnh; chi phí cam kết / thực tế; công nợ; tạm ứng, hoàn ứng, thanh toán phân bổ nhiều công trình, đảo bút toán; số dư đầu kỳ có 3 chữ ký; nhóm chat + tin nhắn có đính kèm; 19 tệp (DWG, DXF, PDF, DOCX, XLSX, ZIP, JPG, MP4 + 1 Google Sheet), 1 tệp nhiều đối tượng cùng tham chiếu; nhật ký quyền; cấu hình hệ thống; **cha ảo** (chứng từ dưới dòng phiếu đã xóa). Tổng ≈ 243 tài liệu tại mốc. Không có thông tin khách hàng thật.

## 3. 12 bước và kết quả (bản mô phỏng)
| Bước | Nội dung | Kết quả |
|---|---|---|
| 1–4 | Dựng hệ thống → kiểm kê độc lập trước sự cố → toàn bộ (mã hóa) + nghiệp vụ tiếp diễn + gia tăng + Drive + tài khoản (mã hóa) + cấu hình / Rules (SHA) → xác minh chuỗi | Drive 19/19 tệp, 0 lỗi; điểm gia tăng VERIFIED_NHOM → VERIFIED (kiểm kê cây) |
| 5–7 | Hủy sạch nguồn (CSDL, tài khoản, Drive) → đích mới trống → khôi phục tài khoản (giữ UID) + Firestore + tệp (ánh xạ ID) + sửa liên kết File ID + cấu hình | Firestore mã 0 (243 ghi); 9 tài khoản (khóa giữ 1); 19 tệp; 0 liên kết ID cũ; cấu hình đúng SHA |
| 8 | Đối chiếu độc lập **tại mốc**: đường dẫn, nội dung, kiểu; 9 chỉ tiêu (tổng vật tư, giá trị tồn, dự toán, cam kết, thực tế, đã thanh toán, công nợ, tạm ứng, hoàn ứng); số / dung lượng / SHA tệp; quyền; liên kết | **0 sai lệch**; `system/sao_luu` (vận hành, đổi sau mốc) tách riêng – **không bỏ trường nghiệp vụ nào** |
| 9 | Đăng nhập 7 + 1 tài khoản sau phục hồi | 8/8 (sau khi tự đặt mật khẩu qua liên kết); không mật khẩu mặc định; tài khoản nghỉ việc bị chặn |
| 10 | Nghiệp vụ lại theo quyền thật | QLCT giao việc, thủ kho xuất kho, kế toán ghi chi phí: **được**; thiết kế xuất kho / xem lợi nhuận: **từ chối**; chỉ tiêu kho / chi phí đổi đúng số |
| 11 | Khôi phục lần hai | (a) cùng đích: từ chối có kiểm soát, **0 ghi**, 0 tệp tải lại, 0 tài khoản thêm; (b) đích mới: 0 sai lệch; (c) sau khi có nghiệp vụ mới: **không ghi đè** |
| 12 | Biên bản | `bien-ban-full-dr-mo-phong.md` + JSON |

## 4. Tình huống bổ sung
| Mã | Tình huống | Kết quả |
|---|---|---|
| X01/X02 | Mất máy sao lưu chính / mất thư mục chính | Khôi phục từ dự phòng độc lập (kiểm không cần máy chính): CSDL 0 sai lệch, 19 tệp đúng SHA |
| X03/X07 | Bản trên ổ ngoài hỏng → dự phòng thứ hai | dự phòng 1 phát hiện sai SHA, nạp bị từ chối; dự phòng 2 khôi phục mã 0 |
| X04/X05/X06 | Mất Drive / mất toàn bộ tài khoản / mất đồng thời CSDL + tệp | đã bao trong bước 5–7 (nguồn xóa sạch cả ba) |
| X08 | Mất mạng giữa lúc phục hồi | Firestore dừng (mã 4) → chạy lại mã 0, 0 sai lệch; Drive đứt sau 3 tệp → chạy lại 16, bỏ qua 3, không trùng |
| X09/X10 | Khóa phục hồi hết hạn / hai tiến trình đồng thời | tiếp quản khóa cũ; tiến trình thứ hai mã 10 |
| X11 | Có tiến trình ghi chen | mã 6, dữ liệu ghi chen giữ nguyên |
| X12/X13 | Mất một bản gia tăng / sai khóa | từ chối dựng chuỗi; từ chối giải mã (Firestore, Drive, tài khoản) |
| X14 | Cha ảo | khôi phục đúng, cha vẫn không tồn tại như nguồn |
| X15 | Vượt ngân sách giữa xác minh | tạm dừng, không cấp VERIFIED; khôi phục từ điểm chưa xác minh mã 3, đích không bị ghi |

## 5. Chạy bản Emulator (bên kiểm thử độc lập)
```bash
cd giaoviec/preview/staging/scripts && npm ci
bash full-dr/chay-full-dr-emulator.sh /tmp/full-dr-235     # Windows: full-dr\chay-full-dr-emulator.bat C:\temp\full-dr-235
```
Kỳ vọng `bien-ban-emulator.json`: mọi dòng ĐẠT gồm – sao lưu quet-cau-truc/full/quet/incr/kiem-nhom/quet mã 0 hoặc 6; kiểm kê tài khoản; Drive giả lập 19/19; **đích trống**; khôi phục tài khoản mã 0; Firestore mã 0; tệp 19; liên kết 0 cũ; cấu hình đúng SHA; đối chiếu 0 thiếu / thừa / khác; chỉ tiêu khớp; đối soát nội tại 0; tệp 18/18 SHA (Google Sheet xuất .xlsx không so SHA gốc); đăng nhập 8/8, nghỉ việc bị chặn; Rules: tk đọc hồ sơ mình = doc, tk đọc `project_fin` = permission-denied, BGĐ đọc `project_fin` = doc, QLCT đọc việc CT1 = doc; QLCT tạo việc qua SDK = ghi được; khôi phục lần hai mã ≠ 0 và CSDL không đổi. Dòng nào KHÔNG ĐẠT → ghi nguyên văn, không sửa kỳ vọng.

## 6. Các ràng buộc giữ nguyên
Chỉ project `demo-*`; dữ liệu giả; không chạm production; khóa không vào repo / ZIP.
