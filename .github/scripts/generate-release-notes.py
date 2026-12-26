import argparse
import json
import os
import re
import subprocess
import sys
import urllib.request

# Đảm bảo mã hóa UTF-8 cho stdout trên mọi hệ điều hành
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")


def get_commits_for_release() -> str:
    """Lấy danh sách commit từ tag trước đó tới HEAD (tránh lặp lại log cũ)."""
    try:
        prev_tag = subprocess.check_output(
            ["git", "describe", "--tags", "--abbrev=0", "HEAD^"],
            encoding="utf-8",
            stderr=subprocess.DEVNULL,
        ).strip()
        if prev_tag:
            log = subprocess.check_output(
                ["git", "log", f"{prev_tag}..HEAD", "--no-merges", "--pretty=format:- %s (%h)"],
                encoding="utf-8",
            ).strip()
            if log:
                return log
    except Exception:
        pass

    try:
        log = subprocess.check_output(
            ["git", "log", "-n", "15", "--no-merges", "--pretty=format:- %s (%h)"],
            encoding="utf-8",
        ).strip()
        if log:
            return log
    except Exception:
        pass

    return "- Cập nhật tính năng, tối ưu hiệu năng và sửa lỗi hệ thống."


def call_gemini_ai(gemini_key: str, version: str, commits_text: str) -> str | None:
    prompt = f"""
Bạn là Technical Writer kiêm Senior Release Manager cho ứng dụng di động **9Paws** (ứng dụng quản lý chi tiêu cá nhân và chia tiền nhóm phong cách ấm cúng).
Hãy viết một bản Release Description (Ghi chú phát hành) thật chuyên nghiệp, súc tích, chính xác theo các thay đổi thực tế bằng tiếng Việt cho phiên bản **{version}**.

Danh sách các commit / thay đổi thực tế trong phiên bản {version}:
{commits_text}

Cấu trúc bản Release Description yêu cầu (viết chuẩn Markdown GitHub):
### 🐾 9Paws Mobile App — Bản Phát Hành {version}

#### 🌟 Tổng Quan Phiên Bản
(Đoạn văn ngắn 2-3 câu tóm tắt đúng trọng tâm các thay đổi của phiên bản {version} dựa trên danh sách commit ở trên)

#### 🚀 Điểm Mới & Cải Tiến Nổi Bật
(Gạch đầu dòng các tính năng mới hoặc nâng cấp UI/UX có trong commit)

#### ⚡ Tối Ưu Hóa & Sửa Lỗi
(Gạch đầu dòng các lỗi đã sửa, tối ưu hiệu năng, dung lượng hoặc bảo mật)

#### 📲 Hướng Dẫn Tải & Cài Đặt
- **`9Paws_x64.apk`**: Dành cho hầu hết điện thoại Android 64-bit đời mới (`arm64-v8a`, khuyên dùng, dung lượng nhẹ nhất).
- **`9Paws_x32.apk`**: Dành cho các thiết bị Android 32-bit đời cũ (`armeabi-v7a`).
- Mở tệp `.apk` vừa tải trong mục **Assets** bên dưới và cho phép *Cài đặt ứng dụng từ nguồn không xác định* nếu được hỏi.

Lưu ý quan trọng:
- Tuyệt đối KHÔNG bịa đặt tính năng không có trong danh sách commit và KHÔNG lặp lại nội dung của các phiên bản cũ.
- Chỉ trả về nội dung Markdown thuần túy, không bọc trong ```markdown hoặc bất kỳ thẻ nào khác.
"""

    models = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash"]
    if gemini_key.startswith("AQ."):
        urls = [
            f"https://aiplatform.googleapis.com/v1/publishers/google/models/{m}:generateContent?key={gemini_key}"
            for m in models
        ]
    else:
        urls = [
            f"https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent?key={gemini_key}"
            for m in models
        ]

    payload = json.dumps({"contents": [{"parts": [{"text": prompt}]}]}).encode("utf-8")
    headers = {"Content-Type": "application/json"}

    for url in urls:
        try:
            req = urllib.request.Request(url, data=payload, headers=headers)
            with urllib.request.urlopen(req, timeout=30) as response:
                res_data = json.loads(response.read().decode("utf-8"))
                text = res_data["candidates"][0]["content"]["parts"][0]["text"].strip()
                clean_text = re.sub(r"^```(markdown)?\s*", "", text, flags=re.IGNORECASE)
                clean_text = re.sub(r"\s*```$", "", clean_text)
                if clean_text.strip():
                    return clean_text.strip()
        except Exception as e:
            print(f"⚠️ Thử endpoint thất bại ({e}), chuyển fallback tiếp theo...")

    return None


def build_dynamic_fallback(version: str, commits_text: str) -> str:
    return f"""### 🐾 9Paws Mobile App — Bản Phát Hành {version}

#### 🌟 Tổng Quan Phiên Bản
Phiên bản **{version}** cập nhật các tính năng mới, tối ưu hóa hiệu năng và cải thiện độ ổn định của ứng dụng **9Paws**.

#### 📝 Chi Tiết Thay Đổi
{commits_text}

#### 📲 Hướng Dẫn Tải & Cài Đặt
- **`9Paws_x64.apk`**: Dành cho điện thoại Android 64-bit đời mới (`arm64-v8a`, khuyên dùng).
- **`9Paws_x32.apk`**: Dành cho thiết bị Android 32-bit đời cũ (`armeabi-v7a`).
- Mở tệp `.apk` vừa tải trong mục **Assets** bên dưới và cho phép *Cài đặt ứng dụng từ nguồn không xác định* nếu được hỏi.
"""


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--version", required=True, help="Version tag (e.g. v4.1.0)")
    parser.add_argument("--output", default="release_notes.md", help="Output file path")
    args = parser.parse_args()

    version = args.version if args.version.startswith("v") else f"v{args.version}"
    gemini_key = os.environ.get("GEMINI_API_KEY", "").strip()
    commits = get_commits_for_release()

    content = None
    if gemini_key:
        print(f"🤖 Đang gọi Gemini AI để tạo mô tả chi tiết cho release {version}...")
        content = call_gemini_ai(gemini_key, version, commits)
        if content:
            print("✨ Gemini AI đã tạo thành công Release Description!")

    if not content:
        print(f"📋 Tạo mô tả phát hành động từ commit log cho {version}...")
        content = build_dynamic_fallback(version, commits)

    with open(args.output, "w", encoding="utf-8") as f:
        f.write(content.strip() + "\n")

    print(f"✅ Đã ghi thành công ghi chú phát hành ra file: {args.output}")


if __name__ == "__main__":
    main()
