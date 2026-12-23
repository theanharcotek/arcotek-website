# TEST-CHECKLIST – giai đoạn 2.2

## Quy ước (không gộp các loại kết quả)
| Trạng thái | Ý nghĩa |
|---|---|
| **PASS mô phỏng** | Chạy thật bằng trình duyệt tự động trên **bản xem trước**: Firestore và Rules **mô phỏng** bằng JavaScript, dữ liệu giả lập |
| **PASS Emulator** | Rules thật chạy trên Firebase Emulator (`preview/security`) |
| **PASS Staging** | Chạy trên dự án Firebase thử nghiệm với tài khoản thử nghiệm |
| **FAIL** | Đã chạy, không đạt |
| **CHƯA KIỂM THỬ** | Chưa chạy, hoặc chỉ mới có thiết kế |

> Ghi chú đối chiếu với bản 2.1: 39 dòng "PASS" của bản 2.1 đều là **PASS mô phỏng** (bản 2.1 không ghi rõ). Ở bản này mọi dòng đều được phân loại lại. **Không có dòng nào PASS Emulator hoặc PASS Staging.**
> Ngày chạy: 23/12/2026 · nhánh `ui-v2` · kịch bản kiểm thử nằm trong `giaoviec/preview/tests/`.

## 1. Chức năng
| # | Nội dung | Mô phỏng | Emulator | Staging | Ghi chú |
|---|---|---|---|---|---|
| 1.1 | Mở mọi trang với 8 vai trò: không lỗi JS, không tràn ngang (1366×768, 390×844) | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | Kịch bản t1, 23/12/2026 |
| 1.2 | Dự toán: nhập → chốt → khóa giá trị ban đầu | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t4 |
| 1.3 | Đề nghị điều chỉnh → BGĐ duyệt → dự toán hiện hành tăng | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t4 |
| 1.4 | Khoản mục tùy chỉnh | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | Kiểm tra bằng mắt (p5) |
| 1.5 | Ngưỡng cảnh báo 80/90/100 cấu hình được, cảnh báo hiển thị | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t4 |
| 1.6 | Xuất CSV dự toán | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | Chưa mở file tải về |
| 1.7 | Gantt: kéo dời → xem trước → xác nhận; kết quả lưu khớp xem trước | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t2 |
| 1.8 | Gantt: kéo mép đổi hạn | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |
| 1.9 | Gantt: chặn liên kết vòng | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t4 |
| 1.10 | Gantt: vẽ đúng FF / SF và lag âm | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | Chỉ có FS/SS trong dữ liệu mẫu |
| 1.11 | Mã công trình cấp qua transaction | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t4 |
| 1.12 | Màn chạy thử dữ liệu cũ chưa gắn công trình | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t1/t4 |
| 1.13 | Nhật ký phân quyền xem được trong Cài đặt | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | P02 |
| 1.14 | Cấu hình phương pháp tính giá xuất kho | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | Màn hình hiển thị; thay đổi bởi BGĐ: W30 |

## 2. Vai trò (đăng nhập và thao tác cơ bản)
| # | Nội dung | Mô phỏng | Emulator | Staging | Ghi chú |
|---|---|---|---|---|---|
| 2.1 | Ban giám đốc (+ quản trị) | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t1, t4 |
| 2.2 | Quản trị hệ thống: không thấy tài chính, giá kho, đơn của người khác | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t1, R-matrix |
| 2.3 | Quản lý công trình: chỉ CT mình tham gia; thấy dự toán / chi phí, không thấy HĐ / lợi nhuận | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t4 |
| 2.4 | NV thiết kế | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t1 |
| 2.5 | NV hồ sơ | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t1 |
| 2.6 | NV thi công | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t1 |
| 2.7 | Kế toán: thấy HĐ, dự toán, chi phí, mọi đơn; không thấy lợi nhuận; không duyệt điều chỉnh | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t4, R-matrix |
| 2.8 | Thủ kho: thấy giá nhập, lập phiếu kho | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | flows K01–K09 |

## 3. Phân quyền dữ liệu tài chính
| # | Nội dung | Mô phỏng | Emulator | Staging | Ghi chú |
|---|---|---|---|---|---|
| 3.1 | Ma trận 45 thao tác × 8 vai trò, gọi thẳng lớp dữ liệu (360/360) | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | tests/rules_matrix.py |
| 3.2 | Trình duyệt không đăng ký đọc dữ liệu ngoài quyền (window.__denied rỗng ở 8 vai trò) | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t1 |
| 3.3 | Bộ 362 phép thử trên Firestore Emulator với Rules thật | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | Môi trường làm việc bị chặn tải emulator; bộ test giao trong ZIP |
| 3.4 | Rules sinh ra khớp mô hình quyền (npm run check) | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | gen-rules --check |
| 3.5 | Apps Script kiểm tra quyền tải / xem tài liệu tài chính | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | Chưa thay đổi Apps Script |
| 3.6 | Quyền chia sẻ file trên Drive | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | Cần kiểm tra trên tài khoản Drive thật |
| 3.7 | Tài khoản bị khóa bị từ chối mọi thao tác | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | P05 |
| 3.8 | Thay đổi quyền bắt buộc có nhật ký; không tự sửa quyền | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | P01, P04, W01, W02 |

## 4. Tạo và sửa công trình
| # | Nội dung | Mô phỏng | Emulator | Staging | Ghi chú |
|---|---|---|---|---|---|
| 4.1 | Tạo CT, hợp đồng lưu riêng project_fin | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t4 |
| 4.2 | Đổi tên CT: liên kết giữ nguyên | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t4 |
| 4.3 | Đổi tên CT: tên phòng chat cập nhật | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |
| 4.4 | Không xóa được công trình | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | W12 |
| 4.5 | Chỉ BGĐ / PM đổi nhân sự | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | W10, W11 |
| 4.6 | Đơn đã duyệt hiện "tên khi lập đơn" sau đổi tên | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |

## 5. Giao việc và cập nhật tiến độ
| # | Nội dung | Mô phỏng | Emulator | Staging | Ghi chú |
|---|---|---|---|---|---|
| 5.1 | Giao việc từ CT (chọn sẵn CT, người phối hợp) | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | GĐ 2.0 |
| 5.2 | Giao việc thuộc CT chỉ BGĐ / QLCT tham gia | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | W33 |
| 5.3 | Dời hạn việc của CT chỉ người có task.schedule | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | W34 |
| 5.4 | Không xóa việc đang có việc phụ thuộc | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |
| 5.5 | Báo cáo tiến độ, chuyển bước (hồi quy luồng cũ) | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |

## 6. Phê duyệt đơn từ
| # | Nội dung | Mô phỏng | Emulator | Staging | Ghi chú |
|---|---|---|---|---|---|
| 6.1 | Duyệt đủ bước đề nghị thanh toán → ghi sổ thanh toán và chi phí đúng | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t6, C06, C07 |
| 6.2 | Đơn đã duyệt: không sửa, không xóa | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | W31, W32 |
| 6.3 | Người lập không tự duyệt bước sau của đơn mình | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | Đã sửa code, chưa có kịch bản |
| 6.4 | 6 mẫu đơn: gửi / duyệt / từ chối / bổ sung / hủy / in (hồi quy) | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |

## 7. Nhập / xuất kho, giá vốn
| # | Nội dung | Mô phỏng | Emulator | Staging | Ghi chú |
|---|---|---|---|---|---|
| 7.1 | Bình quân gia quyền sau mỗi lần nhập | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | K01 |
| 7.2 | Đơn giá xuất tại thời điểm lập, làm tròn đồng | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | K02 |
| 7.3 | Sổ kho lưu đủ các trường | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | K03 |
| 7.4 | Chi phí CT ghi cùng giao dịch xuất kho | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | K04 |
| 7.5 | Giá nhập mới không đổi phiếu cũ | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | K05 |
| 7.6 | Hoàn trả theo đơn giá phiếu xuất gốc | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | K06 |
| 7.7 | Chặn hoàn trả vượt | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | K07 |
| 7.8 | Chặn tồn âm | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | K08 |
| 7.9 | Xuất hết → giá trị tồn 0, xử lý làm tròn | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | K09 |
| 7.10 | Chỉ BGĐ đổi phương pháp tính giá | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | K10, W30 |
| 7.11 | Phiếu kho phải có sổ giá; không sửa phiếu | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | W26–W28 |
| 7.12 | Kiểm kê thừa / thiếu theo đơn giá bình quân | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |

## 8. Chi phí, cam kết, thanh toán
| # | Nội dung | Mô phỏng | Emulator | Staging | Ghi chú |
|---|---|---|---|---|---|
| 8.1 | Mua giao thẳng duyệt → chỉ cam kết | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | C01 |
| 8.2 | Thực nhận nhiều lần → chi phí theo SL × giá xác nhận | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | C02 |
| 8.3 | Chặn nhận vượt 110% | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | C03 |
| 8.4 | Trả hàng NCC | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | C04 |
| 8.5 | Đóng đơn giải phóng cam kết | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | C05 |
| 8.6 | Thanh toán theo đơn mua (ID) không ghi chi phí lần 2 | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | C06 |
| 8.7 | Ghi lại không trùng | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | C07 |
| 8.8 | Chặn tổng phân bổ vượt giá trị chứng từ | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | C08 (phía trình duyệt) |
| 8.9 | Đảo bút toán, không đảo 2 lần | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | C09, W22, W23 |
| 8.10 | 7 chỉ tiêu tách bạch | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | C10 |
| 8.11 | Giao diện nhập phân bổ nhiều công trình / khoản mục | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | Chưa làm giao diện |
| 8.12 | Tạm ứng → hoàn ứng → tạm ứng còn lại đúng | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | Có dữ liệu mẫu, chưa kịch bản riêng |

## 9. Dữ liệu cũ chưa có projectId
| # | Nội dung | Mô phỏng | Emulator | Staging | Ghi chú |
|---|---|---|---|---|---|
| 9.1 | Hiển thị bằng tên đã lưu, xếp "Không gắn công trình" | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t1 |
| 9.2 | Chạy thử chuyển đổi (chỉ đọc) | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |
| 9.3 | Chuyển đổi thật trên bản sao | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |
| 9.4 | Chuyển giá cũ sang item_costs / stock_move_costs, đối soát | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |

## 10. Giao diện điện thoại
| # | Nội dung | Mô phỏng | Emulator | Staging | Ghi chú |
|---|---|---|---|---|---|
| 10.1 | 390×844 không tràn ngang | PASS | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | t1 |
| 10.2 | Điện thoại thật iOS / Android | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |

## 11. Nhiều người cập nhật đồng thời
| # | Nội dung | Mô phỏng | Emulator | Staging | Ghi chú |
|---|---|---|---|---|---|
| 11.1 | Hai người duyệt cùng điều chỉnh | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |
| 11.2 | Hai người tạo CT cùng lúc | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |
| 11.3 | Hai thủ kho xuất cùng vật tư | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |
| 11.4 | Hai người kéo Gantt cùng lúc | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |

## 12. Hiệu năng, lượt đọc / ghi
| # | Nội dung | Mô phỏng | Emulator | Staging | Ghi chú |
|---|---|---|---|---|---|
| 12.1 | Đo lượt đọc thật theo vai trò | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | Chỉ có ước tính (FIREBASE-COST-ESTIMATE) |
| 12.2 | Gantt > 100 việc | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |

## 13. Sao lưu và khôi phục
| # | Nội dung | Mô phỏng | Emulator | Staging | Ghi chú |
|---|---|---|---|---|---|
| 13.1 | Export staging | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |
| 13.2 | Khôi phục staging + đối soát | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |
| 13.3 | Diễn tập quay lui Q1/Q2/Q3 | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ | CHƯA KIỂM THỬ |  |

## Tổng hợp
| Loại | Số dòng |
|---|---|
| PASS mô phỏng | 57 |
| PASS Emulator | 0 |
| PASS Staging | 0 |
| FAIL (tồn tại) | 0 |
| CHƯA KIỂM THỬ (mô phỏng) | 27 |
| **Tổng** | **84** |

Các lỗi phát hiện trong quá trình kiểm thử và đã sửa trước khi chốt bảng (không tính vào FAIL tồn tại):
- Rules tạo công trình chặn BGĐ (F-11).
- Kế toán không thấy đơn mua để xác nhận thực nhận (F-13).
- Kiểm tra tổng phân bổ bị bỏ qua khi thanh toán có liên kết đơn mua (C08).
- Dữ liệu mẫu thiếu đơn mua giao thẳng.

## Kết quả chi tiết – luồng nghiệp vụ (mô phỏng)
| Mã | Nội dung | Kết quả | Ghi chú |
|---|---|---|---|
| K01 | Nhập 10 @60.000: đơn giá bình quân = (giá trị tồn + giá trị nhập)/(SL tồn + SL nhập) | PASS mô phỏng | tồn đầu 180 / 8100000 → BQ 45789.47 (kỳ vọng 45789.47) |
| K02 | Xuất 3: đơn giá xuất = BQ tại thời điểm lập phiếu, giá trị làm tròn đồng | PASS mô phỏng | vOut 137368 (3 × 45789.47) |
| K03 | Sổ kho lưu đủ: tồn đầu, giá trị tồn đầu, SL/giá trị nhập, BQ, SL/đơn giá/giá trị xuất, tồn cuối, giá trị tồn cuối | PASS mô phỏng | ['itemId', 'qOpen', 'vOpen', 'qIn', 'vIn', 'pIn', 'qOut', 'pOut', 'vOut', 'round', 'qClose', 'vClose', 'avgClose'] |
| K04 | Xuất cho công trình ghi chi phí vật tư CÙNG giao dịch, đúng giá trị xuất | PASS mô phỏng | chi phí 137368 |
| K05 | Giá nhập mới KHÔNG làm thay đổi giá trị phiếu xuất cũ | PASS mô phỏng | {"same":true} |
| K06 | Hoàn trả liên kết phiếu xuất gốc, dùng đúng đơn giá xuất gốc, giảm chi phí công trình | PASS mô phỏng | {"pIn":45789.333333333336,"pOut":45789.333333333336,"vIn":91579,"e":-91579,"returned":{"it1":2}} |
| K07 | Chặn hoàn trả vượt số lượng đã xuất (3 xuất, đã trả 2, trả thêm 2) | PASS mô phỏng | EXC  "Đầu phun sprinkler hướng xuống 68°C": chỉ còn hoàn trả tối đa 1 (đã xuất 3). |
| K08 | Chặn tồn âm (xuất nhiều hơn tồn) | PASS mô phỏng | EXC  Không đủ hàng trong kho (không cho tồn âm):
Đầu phun sprinkler hướng xuống 68°C: tồn 194, cần 195 |
| K09 | Xuất hết: giá trị tồn về 0, chênh lệch làm tròn được ghi lại (không để giá trị “treo”) | PASS mô phỏng | {"q":194,"vOpen":9104211,"vOut":9104211,"round":0,"qClose":0,"vClose":0,"val":0} |
| K10 | Thủ kho không đổi được phương pháp tính giá | PASS mô phỏng | EXC permission-denied Missing or insufficient permissions. |
| C01 | Mua giao thẳng đã duyệt: chỉ ghi CAM KẾT (chưa phải chi phí thực tế) | PASS mô phỏng | {"commit":["commit:3180000"],"nh":"Giao thẳng công trình"} |
| C02 | Xác nhận thực nhận (giao nhiều lần): ghi chi phí thực tế theo SL × giá xác nhận | PASS mô phỏng | {"ok":true,"amt":75000,"kind":"actual","total":75000} |
| C03 | Chặn nhận vượt 110% số lượng đặt | PASS mô phỏng | EXC  "Giấy A4": nhận 100.018 vượt quá 110% số lượng đặt (20). |
| C04 | Trả hàng NCC: thực nhận âm, giảm chi phí | PASS mô phỏng | {"id":"nvjidx9bjrngb9","total":-75000} |
| C05 | Đóng đơn / hủy phần còn lại: giải phóng cam kết bằng bút toán âm, không xóa | PASS mô phỏng | {"cx":-967500,"kind":"commit"} |
| C06 | Thanh toán cho đơn mua (liên kết bằng ID): KHÔNG ghi chi phí lần 2, chỉ ghi sổ thanh toán | PASS mô phỏng | {"n0":0,"refpo":"f6","tx":true} |
| C07 | Duyệt lại / gọi lại ghi nhận: không sinh bút toán trùng (id theo chứng từ) | PASS mô phỏng | {"n":1} |
| C08 | Phân bổ nhiều công trình / khoản mục: chặn tổng phân bổ vượt giá trị chứng từ | PASS mô phỏng | EXC Tổng phân bổ 1.100 đ vượt giá trị chứng từ 1.000 đ. |
| C09 | Đảo bút toán: ghi âm đúng bằng gốc, giữ bản gốc; không đảo 2 lần | PASS mô phỏng | {"orig":42400000,"rev":-42400000,"again":"EXC permission-denied"} |
| C10 | Tách 7 chỉ tiêu: dự toán, cam kết còn lại, thực tế, đã thanh toán, công nợ NCC, tạm ứng, hoàn ứng | PASS mô phỏng | {"estimate":1031770000,"commitOpen":0,"actual":592012500,"paid":0,"ap":2212500,"adv":0,"settled":0,"advOpen":0} |
| P01 | Thay đổi quyền qua giao diện: ghi nhật ký trước/sau, người thực hiện, lý do (cùng giao dịch) | PASS mô phỏng | {"g":{"fin.estimate.view":"assigned"},"audit":true,"reason":"Thử cấp quyền xem dự toán","before":{},"by":"u1"} |
| P02 | Xem nhật ký phân quyền trong Cài đặt | PASS mô phỏng | Mọi thay đổi hồ sơ quyền, ngoại lệ quyền, khóa / mở khóa đều phải ghi kèm một dòng nhật ký trong cùng giao dịch (Rules b |
| P03 | Quản trị kỹ thuật mở tài khoản Kế toán: mọi ô quyền và ô khóa bị vô hiệu | PASS mô phỏng | {"locked":true,"allDis":true,"lockDis":true} |
| P04 | Không tự sửa quyền của chính mình | PASS mô phỏng | {"selfDis":true,"prof":true} |
| P05 | Tài khoản bị khóa: Rules từ chối mọi thao tác (kể cả đọc việc của mình) | PASS mô phỏng | permission-denied |
| Z01 | Không có lỗi JavaScript trong toàn bộ kịch bản | PASS mô phỏng | [] |

## Kết quả chi tiết – ma trận phân quyền (mô phỏng)
Xem PERMISSION-COMPLIANCE.md mục 5 (360 phép thử).
