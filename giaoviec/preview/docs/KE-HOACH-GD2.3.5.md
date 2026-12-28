# Kế hoạch GĐ 2.3.5 – Thử nội bộ 7–14 ngày (CHƯA triển khai, chờ phê duyệt)

> Điều kiện vào GĐ 2.3.5: mục 1–9 của PRODUCTION-READINESS (GĐ 2.3.4.1) phải ĐẠT trên **Emulator**, nhất là 1.044 phép thử Rules và kịch bản đầu-cuối 35 bước.
> Trong suốt đợt thử, hệ thống đang chạy (arcotek.vn/giaoviec) **giữ nguyên, chạy song song**. Không chuyển dữ liệu thật khi chưa có phê duyệt.

## 1. Môi trường
- Project Firebase **riêng** (Spark, không thẻ), đường dẫn web riêng (ví dụ `arcotek.vn/giaoviec-thu/`) hoặc Firebase Hosting miễn phí của project thử.
- Apps Script + thư mục Drive **thử nghiệm** riêng. Email thông báo chỉ gửi tới 7 tài khoản thử.
- Dữ liệu: dữ liệu giả lập, hoặc bản sao đã ẩn danh. Không dùng hợp đồng / giá thật nếu chưa được phép.

## 2. 7 tài khoản thử và vai trò
| Tài khoản | Hồ sơ quyền | Việc chính trong đợt thử |
|---|---|---|
| BGĐ | bgd | Duyệt đơn, xem tổng quan, tài chính, chốt sổ, xem Tài nguyên / Sao lưu |
| Quản lý công trình | qlct | Lập công trình, giao việc, tiến độ, Gantt |
| Kế toán | kt | Xác nhận chi phí, đối soát, số dư đầu kỳ |
| Thủ kho | kho | Phiếu nhập / xuất, nhận hàng theo dòng, kiểm kê |
| Kỹ sư thiết kế PCCC | tk | Việc thiết kế, hồ sơ, tệp lớn |
| Chỉ huy trưởng | tc + vai trò chỉ huy trong đội công trình | Tiến độ hiện trường, nhận hàng giao thẳng trên điện thoại |
| Nhân viên kỹ thuật / thi công | tc | Việc được giao, báo cáo, ảnh hiện trường, tin nhắn |

## 3. Kịch bản hằng ngày (mỗi người ≥ 1 lần / ngày)
Công việc → công trình → tiến độ → kho → đơn từ → tài chính → nhận hàng (kể cả mất mạng giữa chừng) → tin nhắn. Ngoài ra:
- Sao lưu gia tăng 12:05 mỗi ngày; chu kỳ toàn bộ 1 lần / tuần.
- **Diễn tập khôi phục 2 lần** (ngày 4 và ngày 11) vào Emulator / Staging phụ, kèm đối soát nghiệp vụ, ghi bằng `--ghi-dien-tap`.

## 4. Theo dõi hạn mức Spark (mỗi ngày, 15:30 giờ VN, sau khi đặt lại)
- Ghi vào sổ vận hành: số đọc / ghi / xóa / lưu trữ thật trên Console (Usage), và số ƯỚC TÍNH trên màn Tài nguyên.
- Lệch > 30% → chỉnh `du-bao-2341.mjs` (GIẢ ĐỊNH) rồi chạy lại. Ngưỡng dừng thử: > 35.000 đọc / ngày 2 ngày liên tiếp.

## 5. Báo lỗi
- Mẫu báo lỗi (Google Form hoặc đơn từ loại "Báo lỗi hệ thống"): người báo, vai trò, thiết bị (máy tính / điện thoại), thời điểm, màn hình, thao tác, kết quả mong đợi / thực tế, ảnh chụp, mức độ (chặn công việc / gây sai số liệu / khó dùng).
- Phân loại hằng ngày. Lỗi sai số liệu tài chính / kho = **dừng thử** và đối soát.

## 6. Tiêu chí đạt đợt thử
1. 0 lỗi sai số liệu tài chính / kho / chứng từ chưa giải thích.
2. 0 mất dữ liệu sau 2 lần diễn tập khôi phục; đối soát nghiệp vụ 0 sai lệch hoặc mọi sai lệch đã giải thích.
3. Đọc thật trên Console: ngày thường < 15.000, cao điểm < 20.000, ngày sao lưu / đối soát ≤ 25.000; ghi < 5.000; xóa < 1.000.
4. 0 lỗi JS chặn thao tác; mọi lỗi mức "chặn công việc" đã sửa và kiểm lại.
5. 7/7 người hoàn thành kịch bản vai trò ít nhất 5 ngày.
6. Quay lui (Q1-R + web cũ) được diễn tập 1 lần trên môi trường thử.
