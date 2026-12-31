# 09 – Tận dụng Microsoft 365 / SharePoint / OneDrive (GĐ 2.3.5)

## 1. So sánh 3 phương án
| Tiêu chí | PA1: Drive dùng chính + Windows sao lưu + SharePoint/OneDrive **dự phòng độc lập** | PA2: SharePoint lưu hồ sơ chính, Drive giữ chức năng hiện có | PA3: Drive cho việc đang làm, SharePoint cho hồ sơ đã hoàn thành + dự phòng |
|---|---|---|---|
| Chi phí phát sinh | 0 đ (đã có Business Basic) | 0 đ dịch vụ; **nhiều công chuyển đổi** | 0 đ; công chuyển hồ sơ định kỳ |
| Dung lượng | SharePoint 1 TB + 10 GB/giấy phép cho bản sao mã hóa | đủ | đủ |
| Dùng DWG | mở từ Drive như hiện tại | SharePoint/OneDrive tải về mở bằng AutoCAD (không xem trực tuyến DWG) | như PA1 / PA2 |
| Đồng bộ | ứng dụng OneDrive đồng bộ thư mục dự phòng | ứng dụng phải gọi Graph → **sửa mã ứng dụng + Apps Script** | 2 nơi, dễ nhầm |
| Lịch sử phiên bản | Drive (tệp nhị phân) + SharePoint (phiên bản bản sao) | SharePoint mạnh | trộn |
| Khôi phục khi xóa nhầm | 3 lớp: Drive thùng rác, kho mã hóa trên máy, SharePoint thùng rác 93 ngày (bản sao) | SharePoint | 2 lớp |
| Phân quyền | không đổi | phải dựng lại toàn bộ theo công trình | 2 mô hình |
| Xung đột tệp | thấp (bản sao chỉ một máy ghi) | trung bình | trung bình |
| Rủi ro mã độc / đồng bộ xóa nhầm | bản sao **mã hóa + manifest SHA** → phát hiện bị mã hóa đè / xóa; nguồn không bao giờ bị xóa theo | cao hơn (dữ liệu chính trên thư mục đồng bộ) | trung bình |
| Tích hợp hiện tại | **giữ nguyên** | thay đổi lớn | thay đổi vừa |
| Độ phức tạp vận hành | thấp | cao | trung bình |

**Chọn PA1** (giữ nguyên kiến trúc, thêm lớp dự phòng độc lập). PA2/PA3 cần thay đổi nghiệp vụ và chuyển dữ liệu thật → **danh sách chủ doanh nghiệp quyết định**, không tự chuyển.

## 2. Cấu trúc thư mục đề xuất
```
ARCOTEK/ (SharePoint site "ARCOTEK" – thư viện Documents)
  01-CONG-TRINH/ACT-2027-001/01-HOP-DONG … 12-BAO-HANH-BAO-TRI   (dùng khi chủ DN chọn PA2/PA3)
  02-HO-SO-NOI-BO/  03-TAI-CHINH-KE-TOAN/  04-NHAN-SU/  05-THU-VIEN-KY-THUAT/  06-LUU-TRU/
  99-BACKUP-HE-THONG/   ← thư mục DỰ PHÒNG (chỉ tài khoản quản trị sao lưu có quyền)
      (nội dung là bản chép nguyên kho mã hóa: các thư mục bản Firestore, DRIVE/, AUTH/, CONFIG/, QUAN-LY/, MANIFEST-DU-PHONG.json)
```
Ánh xạ với yêu cầu `FIRESTORE/ AUTH/ DRIVE/ CONFIG/ MANIFEST/ LOGS/ RESTORE-TEST/ REPORTS/`: kho hiện có `DRIVE/`, `AUTH/`, `CONFIG/`, `QUAN-LY/` (lịch sử + báo cáo), `nhat-ky/` (LOGS – không chép sang dự phòng), các thư mục bản Firestore ở gốc kho (tương đương `FIRESTORE/`), `MANIFEST-DU-PHONG.json` (MANIFEST), `dien-tap-gan-nhat.json` (RESTORE-TEST), `DRIVE/bao-cao` + `QUAN-LY` (REPORTS). Giữ bố cục này để **không làm mất liên kết** các công cụ GĐ 2.3.4.x. Đường dẫn Drive hiện có (`DRIVE_ROOT_ID/<mã CT>/…`) **không đổi**.

## 3. Phân quyền
Nhân viên chỉ thư mục được cấp; QLCT theo công trình; kế toán chứng từ tài chính; thủ kho hồ sơ kho; BGĐ toàn quyền theo vai trò. `99-BACKUP-HE-THONG` **tách riêng**: chỉ tài khoản quản trị sao lưu + 1 người BGĐ; không chia sẻ ra ngoài; **không** dùng thư mục đồng bộ chung của toàn bộ nhân viên làm bản sao duy nhất.

## 4. Công cụ tích hợp (đã làm – không cần quyền Graph)
`quan-ly/du-phong.mjs`: chép kho mã hóa sang thư mục OneDrive/SharePoint **đồng bộ cục bộ** (hoặc ổ ngoài), kiểm SHA-256 sau chép, kiểm tồn tại, phát hiện **đồng bộ dở** (manifest đang ghi), tệp **0 byte** (Files On-Demand chưa tải về), tệp **xung đột** (`-TEN-MAY-1`, `(1)`, `~$`, `.tmp`), tệp hỏng / bị sửa (SHA). Khôi phục từ bản dự phòng: FDR-X01/X02/X03/X07 (PASS MÔ PHỎNG). Phạm vi quyền Graph: **0** (không đăng ký ứng dụng Azure). Không kết nối M365 thật, không tự đồng bộ SharePoint thật.

**Lưu ý OneDrive Files On-Demand:** đặt thư mục `99-BACKUP-HE-THONG` ở chế độ **"Always keep on this device"** trên máy sao lưu, để bản kiểm SHA đọc được nội dung thật (nếu không, tệp chỉ là chỗ giữ chỗ → báo 0 byte / thiếu).

## 5. Hạn mức (kiểm 01/01/2027)
Business Basic: SharePoint 1 TB / tổ chức + 10 GB / giấy phép; OneDrive 1 TB / người. Graph không dùng. Nguồn: Microsoft Modern Work Plan Comparison – SMB; OneDrive service description (learn.microsoft.com).
