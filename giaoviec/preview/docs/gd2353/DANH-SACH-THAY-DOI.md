# Danh sách thay đổi – GĐ 2.3.5.3 (từ 2b3f661)

Nhánh `gd-2353`. Bản vá đầy đủ: `patch/gd2353-tu-2b3f661.patch`.

## E1 tài chính – dữ liệu thử = seed thật
| Tệp | Thay đổi |
|---|---|
| `staging/scripts/full-dr/du-lieu-pccc.mjs` | thêm `hoanThienSeed` (theo_doi batBuoc/tuLuc + `_u` máy chủ) |
| `staging-235/seed-staging.mjs`, `full-dr/full-dr-emulator.mjs` | dùng cùng hàm seed |
| `security/rules.taichinh.test.mjs` | MOI = seed thật; DC-W bắt lỗi SDK đồng bộ; +21 ca mới (TCH-DC-C, TCH-CP-* ×4, TCH-SD-M/R ×16) báo riêng; `tuChoiDoRules` dùng bộ phân loại |
| `security/lib/phan-loai-loi.mjs` | phân loại VUOT_TRAN_1000 / LOI_SDK / KET_NOI / QUYEN / QUYEN_LOI_DANH_GIA |
| `qa-emulator/tai-hien-2353.mjs` | tái hiện trước sửa (4/4) |

## Rules – trần 1.000 biểu thức
| Tệp | Thay đổi |
|---|---|
| `security/firestore.rules.tpl`, `tools/gen-rules.mjs` | mặc định theo từng khóa, `capv(k, d)`, `cap` đánh giá 1 lần, `scopesFor`; sinh lại 4 biến thể |
| `security/baseline/rules-2352/*` | bản cũ để đối chiếu |
| `security/tools/rules-tuong-duong.mjs` | chứng minh tương đương + tự kiểm đột biến |
| `security/tools/rules-cost.mjs` | ước tính chi phí tĩnh |
| `security/tools/run-suites.mjs` | bộ tài chính 50 ca |
| `qa-emulator/ma-tran-tim-kiem.mjs` + `tim-kiem-mo-phong.mjs` | tìm kiếm / Dashboard / xuất × 8 vai trò |

## P1 – bằng chứng tài chính
| Tệp | Thay đổi |
|---|---|
| `tai-chinh/xac-minh-lib.mjs` | cổng xác minh, mã lỗi + hướng dẫn, `docToanBo` |
| `tai-chinh/xac-minh-bang-chung.mjs` | CLI kiem / mo-lai / sao-ban-sao / khoi-phuc-tu-ban-sao |
| `tai-chinh/ban-sao-bang-chung.mjs` | bản sao độc lập, manifest HMAC, phục hồi nguyên tử |
| `tai-chinh/doi-chieu-gia-tri.mjs` | tách duyệt ≠ xác minh; `soChoXuLy` đếm cả chưa xác minh; kho lưu trữ có định danh + phiên bản, không ghi trùng; CLI đọc đủ đích; trang-thai mã 16 |
| `tai-chinh/tach-tai-chinh.mjs` | biên bản tính giá trị chờ trên TOÀN BỘ đích |
| `tai-chinh/tach-lib.mjs` | PHIEN_BAN 2.3.5.3 |
| `auth/auth-cli.mjs` | bắt buộc `--bao-cao` + xác minh bằng chứng (mã 16) |
| `tai-chinh/bang-chung-tests.mjs` (BC-01..18), `bang-chung-emulator.mjs` | kiểm thử |
| `tai-chinh/cu/doi-chieu-gia-tri-2b3f661.mjs` | bản cũ giữ lại để tái hiện |
| `qa-emulator/legacy-emulator.mjs` | 26 bước, gồm mất kho lưu trữ → khóa → phục hồi → mở |

## Phục hồi toàn bộ / Drive
| Tệp | Thay đổi |
|---|---|
| `doi-chieu-hai-chieu.mjs` | đối chiếu theo nhóm + tài khoản + tệp + liên kết |
| `full-dr/full-dr-emulator.mjs` | thêm đối chiếu hai chiều |
| `full-dr/dien-tap-hai-lan-mo-phong.mjs` | 2 lần mất toàn bộ + đối chứng âm |
| `full-dr/mat-tep-drive-tests.mjs` + `dr-tests.mjs` DR-31 | mất tệp Drive |
| `qa-emulator/sao-luu-emu.mjs` | thêm `docMap` |

## Bộ chạy
| Tệp | Thay đổi |
|---|---|
| `qa-emulator/chay-e-2353.sh/.bat` | pha BANG-CHUNG, DIEN-TAP, CHINH-THUC, LAP |
| `qa-emulator/kiem-ket-qua.mjs` | 1.073 gốc + 21 mới; soát MỌI log (trần 1.000 = FAIL); pha mới |
| `tu-kiem-bo-chay-2353.sh` + `tu-kiem/fb-gia.mjs` | T13 |
| `chay-hoi-quy-2353.sh`, `CHAY-KIEM-THU-2353.sh/.bat` | hồi quy và bộ chạy gốc |

## Spark
| Tệp | Thay đổi |
|---|---|
| `sao-luu.mjs --kieu xac-minh-gia-tang` | xác minh gia tăng chạy được từ dòng lệnh |
| `quan-ly/dieu-phoi.mjs` | việc hang-ngay dùng xác minh gia tăng |
| `don-dep-sao-luu.mjs` | bỏ qua thư mục trạng thái xác minh gia tăng |
| `quan-ly/xac-minh-lich-tests.mjs` (XL-01..04) | kiểm thử |
| `performance/du-bao-2353.*` | 1/3/5 năm, đọc/ghi/xóa/dung lượng/truyền ra, lô phục hồi |

## Tài liệu
`docs/gd2353/*`

Không đổi mã giao diện.
