# 9Paws Mobile App — Cozy Ledger & Split Bill

Ứng dụng di động quản lý tài chính cá nhân thông minh (**Cozy Ledger**) kết hợp trợ lý AI **Miu Miu**, quản lý ví/ngân sách, giao dịch định kỳ và chia hóa đơn nhóm kèm mã **VietQR**.

---

## Tính năng chính

- **Sổ Thu Chi & Ví Tiền**:
  - Ghi nhận thu/chi nhanh với bàn phím số, phân loại danh mục tùy chỉnh, tìm kiếm và lọc lịch sử theo tháng.
  - Quản lý đa nguồn tiền: Ngân hàng, Ví điện tử, Tiền mặt và Hũ tích lũy Heo đất.
- **Ngân sách & Giao dịch định kỳ**:
  - Thiết lập ngân sách tổng tháng hoặc theo từng danh mục, theo dõi tiến độ và cảnh báo sớm khi sắp vượt hạn mức.
  - Cấu hình giao dịch định kỳ (hàng ngày, tuần, tháng, năm) kèm thông báo nhắc xác nhận khi đến hạn.
- **Trợ lý AI Miu Miu**:
  - Trò chuyện tư vấn tài chính (RAG) và bóc tách giao dịch tự động từ ngôn ngữ tự nhiên.
- **Chia Tiền Nhóm & VietQR**:
  - Chia đều, chia theo món hoặc tùy chỉnh từng thành viên.
  - Tách riêng **nguồn tiền đã dùng để trả trước** (bao gồm Tiền mặt) và **nguồn tiền nhận lại** (chỉ Ngân hàng / Ví điện tử).
  - Đồng bộ trực tiếp với Backend `/api/v1/split-bills` để cấp `shareToken` thật, sinh mã QR có thể quét được dẫn tới Web FE (`https://app.ninepaws.dpdns.org/bill/{shareToken}`) và chia sẻ qua các ứng dụng mạng xã hội cài sẵn trên máy.
  - Chủ bill xác nhận đã nhận tiền mặt (chỉ hiện ví tiền mặt) hoặc chuyển khoản (chỉ hiện ngân hàng/ví điện tử).
- **Dữ liệu & Sao lưu**:
  - Tải bản sao lưu JSON trực tiếp về bộ nhớ máy và khôi phục dữ liệu từ file JSON theo schema 13 bảng đồng bộ với Backend.

---

## Công nghệ sử dụng

- **Framework**: Expo (SDK 55), React Native, Expo Router, TypeScript
- **State & Validation**: Zustand, Zod
- **Styling**: NativeWind (Tailwind CSS), Lucide Icons
- **Networking & Storage**: Axios (tự động gắn Bearer token & refresh token), `expo-secure-store`, `expo-file-system`, `expo-notifications`
- **QR & Media**: `qrcode`, `react-native-svg`, `expo-image-picker`, `expo-media-library`

---

## Cấu trúc thư mục

```text
APP_9Paws/
├── assets/                     # Hình ảnh, avatar Miu Miu, icon ứng dụng
├── src/
│   ├── app/
│   │   ├── (tabs)/             # Các tab chính: Tổng quan, Lịch sử, Chia tiền, Tôi
│   │   ├── create-split.tsx    # Wizard 4 bước tạo hóa đơn chia nhóm
│   │   ├── split-detail.tsx    # Chi tiết hóa đơn, QR chia sẻ & xác nhận thu tiền
│   │   ├── edit-profile.tsx    # Chỉnh sửa hồ sơ & upload avatar
│   │   └── ...                 # Các màn hình giao dịch, ngân sách, chat AI, xác thực
│   ├── components/             # UI components dùng chung (BackupModals, SocialShareSheet, StylizedBillQr...)
│   ├── lib/                    # api, api-error, local-db, vietqr, format, secure-storage
│   ├── services/               # Kết nối đầy đủ các endpoint BE (auth, user, wallet, transaction, budget, split, chat, notification...)
│   ├── stores/                 # Zustand stores (auth, finance, settings, toast, ui)
│   └── types/                  # TypeScript DTOs khớp với OpenAPI Backend & backup schema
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
