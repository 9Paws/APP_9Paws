# 9Paws Mobile App — Cozy Ledger & Split Bill

Ứng dụng di động quản lý tài chính cá nhân thông minh (**Cozy Ledger**) kết hợp trợ lý AI **Miu Miu**, đồng bộ dữ liệu hai chiều với server kèm hàng đợi offline, quản lý đa ví/ngân sách, giao dịch định kỳ và chia hóa đơn nhóm với mã **VietQR**.

---

## Tính năng chính

- **Đồng bộ Server Hai Chiều & Hàng Đợi Offline**:
  - **Tự động kéo dữ liệu khi đăng nhập**: Khi đăng nhập thành công, ứng dụng tự động đồng bộ ngầm dữ liệu từ server về máy kèm **thông báo thanh tiến trình (Progress Bar)** trực quan.
  - **Tự động tải lên theo thời gian thực**: Mọi thao tác thêm/sửa/xóa giao dịch, ví tiền, danh mục, ngân sách, giao dịch định kỳ đều tự động đồng bộ lên server ngay lập tức; nếu mất kết nối mạng, dữ liệu được đưa vào **hàng đợi offline** và tự động đẩy lên server ngay khi có mạng trở lại.
  - **Đồng bộ dữ liệu lên server thủ công**: Mục *Đồng bộ dữ liệu lên server* trong trang Hồ sơ mở **Pop-up Progress Bar** hiển thị chi tiết tiến độ đẩy dữ liệu từ điện thoại lên server.
- **Sổ Thu Chi & Ví Tiền**:
  - Ghi nhận thu/chi nhanh với bàn phím số, phân loại danh mục tùy chỉnh, tìm kiếm và lọc lịch sử theo tháng.
  - Quản lý đa nguồn tiền: Ngân hàng, Ví điện tử, Tiền mặt và Hũ tích lũy Heo đất.
- **Ngân sách & Giao dịch định kỳ**:
  - Thiết lập ngân sách tổng tháng hoặc theo từng danh mục, theo dõi tiến độ và cảnh báo sớm khi sắp vượt hạn mức.
  - Cấu hình giao dịch định kỳ (hàng ngày, tuần, tháng, năm) kèm thông báo nhắc xác nhận khi đến hạn.
- **Trợ lý AI Miu Miu (Rich Markdown)**:
  - Trò chuyện tư vấn tài chính (RAG) và bóc tách giao dịch tự động từ ngôn ngữ tự nhiên.
  - Hỗ trợ hiển thị **Markdown chuẩn** (in đậm, danh sách bullet/số, tiêu đề, trích dẫn, code block, liên kết).
- **Chia Tiền Nhóm & VietQR**:
  - Chia đều, chia theo món hoặc tùy chỉnh từng thành viên.
  - Sinh mã QR dẫn tới Web FE (`https://app.ninepaws.dpdns.org/bill/{shareToken}`) và chia sẻ nhanh qua mạng xã hội.
  - Chủ bill xác nhận đã nhận tiền mặt hoặc chuyển khoản, tự động ghi nhận giao dịch thu tương ứng.
- **Dữ liệu & Sao lưu JSON**:
  - Xuất bản sao lưu JSON trực tiếp về bộ nhớ máy và khôi phục dữ liệu từ file JSON theo schema đồng bộ với Backend.

---

## Tải & Cài đặt ứng dụng Android (APK)

Tải trực tiếp tệp cài đặt APK chính thức từ [GitHub Releases](https://github.com/9Paws/APP_9Paws/releases/latest) theo kiến trúc thiết bị của bạn:

| Phiên bản APK | Kiến trúc hỗ trợ | Phù hợp với | Link tải trực tiếp |
| --- | --- | --- | --- |
| **9Paws_x64.apk** *(Khuyên dùng)* | `arm64-v8a` (64-bit) | Hầu hết điện thoại Android đời mới (2018+) | [Tải 9Paws_x64.apk](https://github.com/9Paws/APP_9Paws/releases/latest/download/9Paws_x64.apk) |
| **9Paws_x32.apk** | `armeabi-v7a` (32-bit) | Các dòng máy Android 32-bit đời cũ | [Tải 9Paws_x32.apk](https://github.com/9Paws/APP_9Paws/releases/latest/download/9Paws_x32.apk) |

**Hướng dẫn cài đặt nhanh:**
1. Nhấn vào link tải **`9Paws_x64.apk`** (hoặc **`9Paws_x32.apk`** nếu dùng máy 32-bit cũ).
2. Mở tệp `.apk` vừa tải về trong trình quản lý tệp hoặc thông báo trình duyệt.
3. Nếu Android hỏi quyền bảo mật, chọn **Cài đặt** → bật **Cho phép cài đặt ứng dụng từ nguồn này** và hoàn tất cài đặt.

---

## Giao diện ứng dụng (Screenshots)

> Đặt các ảnh chụp màn hình vào thư mục `docs/screenshots/` với đúng tên file bên dưới để hiển thị trực tiếp trong README.

| Tổng quan (Dashboard) | Lịch sử giao dịch | Thêm giao dịch nhanh | Ngân sách & Định kỳ |
| :---: | :---: | :---: | :---: |
| ![Tổng quan](docs/screenshots/01-overview.png) | ![Lịch sử](docs/screenshots/02-history.png) | ![Thêm giao dịch](docs/screenshots/03-add-transaction.png) | ![Ngân sách](docs/screenshots/04-budget-recurring.png) |

| Trợ lý AI Miu Miu (Markdown) | Chia hóa đơn & VietQR | Hồ sơ & Sao lưu | Pop-up Đồng bộ Server |
| :---: | :---: | :---: | :---: |
| ![Miu Miu AI](docs/screenshots/05-miumiu-chat.png) | ![Chia bill](docs/screenshots/06-split-bill.png) | ![Hồ sơ](docs/screenshots/07-profile-sync.png) | ![Đồng bộ Server](docs/screenshots/08-sync-progress.png) |

---

## Công nghệ sử dụng

- **Framework**: Expo (SDK 58), React Native, Expo Router, TypeScript
- **State & Validation**: Zustand, Zod
- **Styling & Animation**: NativeWind (Tailwind CSS), React Native Reanimated, Lucide Icons
- **Networking & Offline**: Axios (Bearer token & auto-refresh), `expo-network`, `expo-secure-store`, `expo-file-system`, `expo-notifications`
- **QR & Media**: `qrcode`, `react-native-svg`, `expo-image-picker`, `expo-media-library`

---

## Cấu trúc thư mục

```text
APP_9Paws/
├── assets/                     # Hình ảnh, avatar Miu Miu, icon ứng dụng
├── docs/screenshots/           # Ảnh chụp màn hình hiển thị trong README
├── src/
│   ├── app/
│   │   ├── (tabs)/             # Các tab chính: Tổng quan, Lịch sử, Chia tiền, Tôi
│   │   ├── create-split.tsx    # Wizard 4 bước tạo hóa đơn chia nhóm
│   │   ├── split-detail.tsx    # Chi tiết hóa đơn, QR chia sẻ & xác nhận thu tiền
│   │   ├── miumiu-chat.tsx     # Trợ lý AI Miu Miu (hỗ trợ Markdown)
│   │   └── ...                 # Các màn hình giao dịch, ngân sách, xác thực
│   ├── components/             # UI components (SyncProgressBanner, ServerSyncModal, MarkdownText...)
│   ├── lib/                    # api, cloud-sync, sync-queue, local-db, vietqr, format
│   ├── services/               # Kết nối đầy đủ các endpoint BE
│   ├── stores/                 # Zustand stores (auth, finance, settings, sync, toast, ui)
│   └── types/                  # TypeScript DTOs khớp với Backend OpenAPI
├── .env.example                # Mẫu biến môi trường
└── package.json
```

---

## Biến môi trường

Sao chép `.env.example` thành `.env`:

```bash
cp .env.example .env
```

| Biến | Mô tả | Ví dụ |
| --- | --- | --- |
| `EXPO_PUBLIC_API_BASE_URL` | URL gốc của Backend API (`/api/v1`) | `https://ninepaws.dpdns.org/api/v1` |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Google OAuth 2.0 Web Client ID | `...apps.googleusercontent.com` |

---

## Cài đặt & Chạy dự án

```bash
# Cài đặt dependencies
pnpm install

# Khởi động Expo Dev Server
npx expo start

# Chạy trên Android / iOS
npx expo run:android
npx expo run:ios

# Kiểm tra lint & TypeScript
npm run lint
npx tsc --noEmit
```
