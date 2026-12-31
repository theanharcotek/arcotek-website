# 15 – Kế hoạch chạy thử 7 ngày với 7 nhân sự (GĐ 2.3.5)

**Trạng thái: CHƯA THỰC HIỆN** – cần Staging và người dùng thật. Không đánh dấu hoàn thành khi chưa có người dùng thực tế. Cột "Kết quả thực tế" để trống cho người thực hiện ghi.

Tài khoản thử: BGĐ `giamdoc@arcotek.test`, QLCT `quanly@…`, Kế toán `ketoan@…`, Thủ kho `thukho@…`, Thiết kế `thietke@…`, Thi công `thicong@…`, Hồ sơ/Bảo trì `hoso@…`, kỹ thuật `kythuat@…` (sysadmin, chỉ bộ phận kỹ thuật).

## Ngày 1 – Tài khoản và phân quyền
| # | Việc | Người | Kết quả kỳ vọng | Kết quả thực tế | Lỗi / ghi chú |
|---|---|---|---|---|---|
| 1.1 | Mở liên kết đặt mật khẩu, đăng nhập | cả 7 | đăng nhập được, thấy dải MÔI TRƯỜNG THỬ NGHIỆM | | |
| 1.2 | Đổi mật khẩu | cả 7 | đổi được, đăng nhập lại bằng mật khẩu mới | | |
| 1.3 | Khóa tài khoản Thi công (BGĐ) | BGĐ | Thi công bị đăng xuất / không đăng nhập được | | |
| 1.4 | Kiểm tra quyền từng vai trò (menu, nút) | cả 7 | đúng ma trận 8 hồ sơ | | |
| 1.5 | Thiết kế / Thi công mở màn tài chính | TK, TC | không thấy giá trị hợp đồng / chi phí / lợi nhuận | | |
| 1.6 | QLCT chỉ thấy công trình được giao | QLCT | không thấy CT ngoài phạm vi | | |

## Ngày 2 – Giao việc và tiến độ
| # | Việc | Người | Kỳ vọng | Thực tế | Ghi chú |
|---|---|---|---|---|---|
| 2.1 | Tạo công trình "Thi công sprinkler nhà xưởng THỬ" | BGĐ | tạo được | | |
| 2.2 | Giao việc, chọn mẫu quy trình nghiệm thu, giao nhiều bước | QLCT | người nhận thấy việc, đúng bước | | |
| 2.3 | Gantt, dời hạn | QLCT | cập nhật đúng, có lịch sử | | |
| 2.4 | Báo cáo tiến độ, đóng việc | TK, TC | trạng thái đổi, QLCT duyệt | | |

## Ngày 3 – Dự toán và tài chính
| 3.1 | Lập dự toán, chốt | Kế toán | khóa sau chốt | | |
| 3.2 | Đề nghị điều chỉnh → phê duyệt | KT → BGĐ | điều chỉnh có người duyệt | | |
| 3.3 | Kiểm tra lợi nhuận | BGĐ | chỉ BGĐ thấy | | |
| 3.4 | Ghi chi phí vượt ngân sách | Kế toán | có cảnh báo vượt | | |

## Ngày 4 – Kho và mua hàng
| 4.1 | Đề nghị mua → duyệt đơn | TC → BGĐ | PO duyệt | | |
| 4.2 | Nhập kho giao nhiều lần, nhận thiếu, nhận vượt (có phê duyệt) | Thủ kho | lũy kế PO đúng | | |
| 4.3 | Xuất kho, hoàn trả, kiểm kê | Thủ kho | tồn đúng, bình quân gia quyền đúng | | |

## Ngày 5 – Đơn từ và thanh toán
| 5.1 | Tạm ứng → hoàn ứng | TC, KT | số dư tạm ứng đúng | | |
| 5.2 | Thanh toán phân bổ nhiều khoản mục / nhiều công trình | KT | tổng phân bổ = tổng chứng từ | | |
| 5.3 | Đảo bút toán, đối soát chứng từ | KT | bút toán đảo có liên kết | | |

## Ngày 6 – Hồ sơ và trao đổi
| 6.1 | Nhắn tin, tạo nhóm, đính kèm | cả 7 | gửi / nhận đúng nhóm | | |
| 6.2 | Tải bản vẽ DWG (≥ 50 MB), PDF, ảnh | TK, HS | tải lên / xuống được, đúng quyền | | |
| 6.3 | Người ngoài công trình mở tệp | TC (CT khác) | không mở được | | |
| 6.4 | Điện thoại + máy tính | cả 7 | dùng được trên cả hai | | |

## Ngày 7 – Diễn tập sự cố
| 7.1 | Sao lưu toàn bộ + gia tăng (Backup Manager) | Kỹ thuật | mã 0 | | |
| 7.2 | Rút mạng giữa chừng, tắt điện máy sao lưu | Kỹ thuật | chạy bù khi bật lại | | |
| 7.3 | Xóa 1 tệp thử, xóa 1 tài khoản thử, "mất" CSDL (Emulator / project tạm) | Kỹ thuật | khôi phục được | | |
| 7.4 | Khôi phục toàn hệ thống vào project tạm + đối soát | Kỹ thuật | 0 sai lệch | | |
| 7.5 | Đăng nhập sau phục hồi | cả 7 | đăng nhập lại được | | |
| 7.6 | Ghi số Usage Firebase Console 7 ngày | Kỹ thuật | ≤ mục tiêu 07-FREE-TIER | | |
