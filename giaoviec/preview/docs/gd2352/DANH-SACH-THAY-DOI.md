# Danh sách thay đổi – GĐ 2.3.5.2 (so với 2.3.5.1 / 84bf18f)

Nhánh `gd-2352`. Bản vá đầy đủ nằm ở `patch/gd2352-tu-84bf18f.patch`. Commit xem trong COMMIT.txt.

## Sửa P0 – chuyển đổi tài chính hợp nhất
| Tệp | Loại | Nội dung |
|---|---|---|
| `staging/scripts/tai-chinh/tach-lib.mjs` | mới | lập kế hoạch đọc nguồn và đích; hợp nhất theo khóa ổn định; lô có tiền điều kiện; xung đột có mã 10 và quyết định 2 người; nhật ký mã hóa; đối soát độc lập; biên bản HMAC; cổng mở lại |
| `tai-chinh/tach-tai-chinh.mjs` | sửa | chỉ còn CLI; thêm `--nhat-ky`, `--giai-quyet`, `--bien-ban`; mã 0 / 9 / 10 / 11 |
| `tai-chinh/cu/tach-tai-chinh-84bf18f.mjs` | mới | bản cũ giữ lại để tái hiện lỗi |
| `auth/auth-cli.mjs` | sửa | bắt buộc biên bản chuyển đổi hợp lệ (mã 15) |
| `tai-chinh/mix-tests.mjs` | mới | 18 ca MIX, chạy được `--emulator` |

## 81 giá trị và 20 chỉ tiêu nghiệp vụ
| Tệp | Nội dung |
|---|---|
| `tai-chinh/doi-chieu-gia-tri.mjs` + `gia-tri-tests.mjs` | phân loại A–G; đề xuất / duyệt / áp dụng; nhật ký mã hóa |
| `tai-chinh/doi-soat-nghiep-vu.mjs` + `nghiep-vu-tests.mjs` | 20 chỉ tiêu, từng dòng, phát hiện sai lệch bù trừ |
| `tai-chinh/quyen-tests.mjs` | mô hình quyền tài chính |
| `full-dr/du-lieu-pccc.mjs` | thêm phụ lục HĐ, phiếu hoàn trả vật tư (260 tài liệu) |

## 9 ca lỗi E1 và giới hạn biểu thức
| Tệp | Nội dung |
|---|---|
| `security/rules.taichinh.test.mjs` | TCH-R: sao lưu / khôi phục thật sang project đích riêng. W4: dựng việc bằng `taoViec` + QLCT. `tuChoiDoRules`. 3 ca đối chứng TCH-DC-* |
| `security/firestore.rules.tpl` + 4 biến thể | tách quy tắc tạo việc (ĐƠN / VIỆC), điều kiện rẻ đứng trước; không nới quyền |
| `security/tools/run-suites.mjs` | đếm 29 ca tài chính |
| `qa-emulator/sao-luu-emu.mjs` | sao lưu / khôi phục Admin trên Emulator bằng thư viện thật |

## Bộ chạy và bằng chứng
| Tệp | Nội dung |
|---|---|
| `qa-emulator/chay-e-2352.sh/.bat` | các pha E1–E5, KB200, MIX, LEGACY; môi trường, SHA, mã thoát, ngắt, thời gian chờ |
| `qa-emulator/kiem-ket-qua.mjs` | kiểm độc lập TAP và biên bản → `ket-qua-tong-hop.json` |
| `qa-emulator/e5-hai-lan.mjs` | E5 (lần 1 mã 0, lần 2 mã 3) |
| `qa-emulator/legacy-emulator.mjs` | luồng LEGACY |
| `qa-emulator/tu-kiem-bo-chay-2352.sh` + `tu-kiem/fb-gia.mjs` | tự kiểm 13 tình huống |
| `full-dr/full-dr-emulator.mjs` | biên bản riêng từng pha; đích không trống → dừng |
| `gia-lap/*` | thêm `GIA_LAP_CHI_FIRESTORE` (dùng Auth Emulator thật); `saoLuuVaKhoiPhuc` |
| `chay-hoi-quy-2352.sh` | hồi quy 30 bộ |

## Phục hồi thảm họa và miễn phí
| Tệp | Nội dung |
|---|---|
| `khoa-du-phong.mjs` + `khoa-tests.mjs` | két khóa ARCKEY01, tách 2 phần, báo cáo khi mất khóa |
| `xac-minh-gia-tang.mjs` + `xac-minh-tests.mjs` | xác minh gia tăng, `count()`, vòng xoay, con trỏ bền |
| `luu-tru/dong-bang.mjs` + `luu-tru-tests.mjs` | nguyên mẫu đóng băng công trình đã hoàn thành |
| `quan-ly/trang-thai.mjs` | các mốc RPO tách riêng |
| `performance/du-bao-2352.*` | dự báo A / B / C, ngày khôi phục |

## Tài liệu
`docs/gd2352/*` – 21 tài liệu + biểu mẫu thí điểm CSV.

## Giao diện và ứng dụng
Không đổi mã giao diện và ứng dụng. Không mở rộng chức năng.
