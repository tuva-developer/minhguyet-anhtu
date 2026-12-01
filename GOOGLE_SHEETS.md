# Kết nối form với Google Sheets

File đích: [Google Sheet của hai bạn](https://docs.google.com/spreadsheets/d/131K8UbSR_ef9WEpdO6Flm-b2iVF7XQH_RFvUt1z2fYY/edit?gid=1301559433).

Dùng [.env.example](.env.example) làm mẫu và điền URL triển khai vào `.env.local`. Nếu URL trả lỗi `SPREADSHEET_ID has already been declared`, thay nội dung bản `Code.gs` cũ bằng [Code.gs đã sửa](google-apps-script/Code.gs). Kiểm tra dự án chỉ có một hàm `doPost` dành cho form này. Sau khi lưu, vào **Deploy → Manage deployments**, sửa deployment hiện tại, chọn **New version** rồi **Deploy** để giữ nguyên URL `/exec`.

Code đã sẵn sàng, chưa kết nối thật cho đến khi tài khoản sở hữu Sheet triển khai Apps Script và điền hai biến môi trường. Không cần công khai file Sheet. Script tự tạo tab **Wedding Responses**; không ghi đè tab `gid=1301559433` hay nội dung hiện có.

## 1. Tạo Apps Script

1. Trong Sheet, mở **Extensions → Apps Script**.
2. Dán toàn bộ file [Code.gs](google-apps-script/Code.gs) vào trình soạn thảo, lưu lại. ID Sheet đã điền sẵn.
3. Mở **Project Settings → Script properties**, thêm `WEDDING_SECRET` với một chuỗi ngẫu nhiên dài (ít nhất 32 ký tự). Có thể tạo ở máy bằng `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Không đưa khóa vào Git hoặc mã React.
4. Chọn **Deploy → New deployment → Web app**: **Execute as: Me**, **Who has access: Anyone**. Cấp quyền truy cập Sheet khi Google yêu cầu.
5. Sao chép URL kết thúc bằng `/exec`, không dùng URL `/dev`.

Apps Script chạy bằng tài khoản sở hữu script và kiểm tra khóa bí mật cho mỗi yêu cầu. API của website giữ khóa ở máy chủ; khách không truy cập Sheet trực tiếp. Hướng dẫn gốc: [Google Apps Script Web Apps](https://developers.google.com/apps-script/guides/web).

## 2. Cấu hình Vercel

Trong dự án **Settings → Environment Variables**, thêm cho Production (và Preview nếu cần):

| Biến | Giá trị |
| --- | --- |
| `GOOGLE_APPS_SCRIPT_URL` | URL `/exec` vừa triển khai |
| `GOOGLE_APPS_SCRIPT_SECRET` | Đúng chuỗi `WEDDING_SECRET` ở bước trên |

Sau đó redeploy trên Vercel để áp dụng biến. Không đặt tiền tố `VITE_`: hai giá trị này chỉ dùng trong `/api/responses` trên máy chủ. Không gửi khóa bí mật trong chat.

**Chạy local.** Điền URL `/exec` vào `GOOGLE_APPS_SCRIPT_URL` và chép giá trị `WEDDING_SECRET` từ **Project Settings → Script properties** vào `GOOGLE_APPS_SCRIPT_SECRET` trong `.env.local`. Khởi động lại `npm run dev`. Mã `503 NOT_CONFIGURED` từ `/api/responses` báo cấu hình local còn thiếu hoặc khóa vẫn là giá trị mẫu.

## 3. Dữ liệu được lưu

| Cột | Nội dung |
| --- | --- |
| ID | Mã phản hồi, chống thêm dòng trùng khi gửi lại |
| Received at | Thời gian máy chủ nhận |
| Name | Tên khách |
| Attendance | Tham dự / Không tham dự |
| Events | Các lễ được chọn |
| Guests | Số người, bao gồm người điền form; 0 khi không tham dự |
| Wish | Lời chúc, có thể để trống |
| Show wish | TRUE nếu có lời chúc; đổi FALSE để ẩn lời chúc khỏi dữ liệu công khai |

API GET chỉ trả **ID, tên, lời chúc và ngày** của các dòng có Show wish = TRUE. Dữ liệu tham dự, lễ và số khách không đưa lên bảng lời chúc. Gửi xác nhận không kèm lời chúc vẫn được lưu Sheet và không tạo note rỗng. Dữ liệu chữ được lưu như văn bản, tránh thực thi công thức từ nội dung form.

Bảng ghim lấy lời chúc công khai trong tab **Wedding Responses** khi mở trang và tải lại sau khi gửi. Form giữ bản dự phòng và hàng chờ riêng trên trình duyệt. Nếu chưa cấu hình hoặc mạng lỗi, trang báo chưa gửi lên Sheet và có nút **Gửi lại**. Hàng chờ dùng lại ID cũ để Apps Script nhận ra phản hồi đã lưu. Các lời chúc cũ ở trình duyệt hoặc phản hồi đang chờ gửi không xuất hiện trên bảng.

## 4. Kiểm tra sau khi kết nối

1. Gửi một phản hồi có chọn lễ, hai người và lời chúc. Chỉ coi là gửi thành công khi form báo **Chúng mình đã nhận được phản hồi** và tab Wedding Responses xuất hiện dòng tương ứng.
2. Mở trang từ thiết bị khác: chỉ tên và lời chúc xuất hiện trên bảng, không có số khách/tham dự.
3. Gửi phản hồi không tham dự, không kèm lời chúc: Sheet có dòng mới, bảng không có note rỗng.
4. Thử mất mạng rồi gửi lại: giữ cùng ID, Sheet có đúng một dòng.
5. Nếu cập nhật Code.gs sau này, cập nhật deployment sang phiên bản mới.

Không có giới hạn số lời chúc đặt trong code; lưu trữ thực tế vẫn chịu dung lượng và hạn mức Google Sheets / Apps Script. Không dùng dữ liệu cá nhân thật cho các lần kiểm thử.
