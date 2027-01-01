# Bằng chứng tài chính – cổng xác minh trước khi mở lại (GĐ 2.3.5.3, P1)

## Hai trạng thái tách riêng cho mỗi giá trị
| Trạng thái | Giá trị | Nguồn |
|---|---|---|
| **Duyệt** | cho · cho-duyet · da-duyet-cho-ap-dung · bi-tu-choi · xong | nhật ký xử lý |
| **Xác minh** | DA_XAC_MINH · LOI (kèm mã lỗi) · CHUA_XU_LY | đọc lại bằng chứng **hiện có**, không tin nhật ký |

`soChoXuLy` nay = số giá trị chưa duyệt xong **hoặc** chưa xác minh. Nếu `D` rỗng thì ném `DICH_CHUA_DOC`, không bao giờ trả 0.

## Cổng xác minh (`tai-chinh/xac-minh-lib.mjs` + CLI `tai-chinh/xac-minh-bang-chung.mjs`)
Chạy bắt buộc trước: kết thúc phục hồi, mở tài khoản (`auth-cli`, mã **16**), và cho phép ghi (`mo-lai`: chỉ tắt bảo trì khi đạt). Các bước:

1. Giải mã báo cáo tách (`BC_KHONG_GIAI_MA`) và nhật ký (`NK_HONG`).
2. **56 giá trị đã chuyển**: băm từng giá trị tại tài liệu riêng của đích (`TC_MAT`, `TC_SAI_NOI_DUNG`).
3. **18 giá trị tính lại**: tìm chứng từ **hiện hành** (dòng phiếu nhận / sổ giá) và so số tiền (`CT_MAT`, `CT_DOI_SO_TIEN`).
4. **7 giá trị lịch sử**: kho `.luu-tru.enc` phải tồn tại và giải mã được từng dòng. Mỗi mục kiểm định danh báo cáo, phiên bản, nguồn, băm và nội dung (`LT_MAT`, `LT_HONG`, `LT_THIEU_MUC`, `LT_SAI_DINH_DANH`, `LT_SAI_PHIEN_BAN`, `LT_SAI_NOI_DUNG`, `LT_TRUNG_KHAC`).
5. **Liên kết** `doc_links` (`LK_GAY`).
6. Mỗi lỗi có mã, **đường dẫn cần sửa** và **hướng dẫn phục hồi**. Không bao giờ in số tiền hay khóa (BC-17).

## Bản sao độc lập (`tai-chinh/ban-sao-bang-chung.mjs`)
- `sao-ban-sao` chép báo cáo + nhật ký + kho lưu trữ sang ổ ngoại tuyến hoặc SharePoint, kèm manifest SHA-256 + HMAC.
- `khoi-phuc-tu-ban-sao`:
  - kiểm HMAC và SHA, chỉ chép tệp thiếu / hỏng (ghi tạm rồi đổi tên → gián đoạn không để lại tệp dở);
  - chạy lại không nhân đôi dòng;
  - lệch không xác định được (tại chỗ có dòng mới + dòng hỏng) → `BS_XUNG_DOT`, **không tự chọn**.

## Kết quả kiểm thử
**BC-01..18 – PASS MÔ PHỎNG 18/18**
| Ca | Nội dung |
|---|---|
| BC-01 | đủ bằng chứng → đạt 56 / 18 / 7 |
| BC-02 | mất `.luu-tru.enc`: bản cũ 0, bản mới 7 + `LT_MAT` |
| BC-03 | mất chứng từ: bản cũ 0, bản mới 18 + `CT_MAT` |
| BC-04 | kho lưu trữ hỏng |
| BC-05 | sai khóa |
| BC-06 | thiếu 1 giá trị lịch sử |
| BC-07 | sai phiên bản / sai định danh |
| BC-08 | chứng từ đổi số tiền |
| BC-09 | giá trị đã chuyển bị sửa / mất |
| BC-10 | liên kết gãy |
| BC-11 | `D` rỗng |
| BC-12 | phục hồi từ bản sao độc lập + chạy lại |
| BC-13 | gián đoạn phục hồi rồi chạy tiếp |
| BC-14 | bản sao lệch / sai HMAC |
| BC-15 | mở lại đúng quyền: thiếu → giữ bảo trì; sửa xong → mở, quyền không đổi; production bị từ chối |
| BC-16 | không ghi trùng |
| BC-17 | không lộ khóa / số tiền |
| BC-18 | mục định dạng 2.3.5.2 có cảnh báo |

**Các luồng khác**
| Luồng | Kết quả |
|---|---|
| LEGACY (CLI thật, Firestore giả lập + Auth Emulator thật) | 26/26, gồm: mất kho lưu trữ → auth mã 16 / `mo-lai` 16 giữ bảo trì → phục hồi từ bản sao → xác minh 56/56 · 18/18 · 7/7 → auth 0 → `mo-lai` 0 |
| `bang-chung-emulator.mjs` (Admin SDK thật trên Emulator) | chạy với Firestore giả lập 6/6 (PASS MÔ PHỎNG); trên Emulator: **CHƯA KIỂM THỬ** |
