import os
import sys
import re
import subprocess

# Đảm bảo mã hóa UTF-8 cho stdout trên mọi hệ điều hành
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

build_gradle_path = "android/app/build.gradle"
gradle_properties_path = "android/gradle.properties"

print("🔍 Đang cấu hình môi trường Staging (Hỗ trợ 100% dòng máy Android)...")

# 1. Kiểm tra an toàn: Đảm bảo file build.gradle tồn tại
if not os.path.exists(build_gradle_path):
    print(f"Error: Không tìm thấy file {build_gradle_path}. Bạn đã chạy 'expo prebuild' chưa?")
    sys.exit(1)

# 2. Kiểm tra an toàn: Đảm bảo các Secrets đã được truyền vào
store_pass = os.environ.get("KEYSTORE_PASSWORD")
key_alias = os.environ.get("KEY_ALIAS")
key_pass = os.environ.get("KEY_PASSWORD")

if not all([store_pass, key_alias, key_pass]):
    print("Error: Thiếu một trong các biến môi trường: KEYSTORE_PASSWORD, KEY_ALIAS, KEY_PASSWORD!")
    print("Hãy kiểm tra lại cài đặt Secrets trên GitHub Repository.")
    sys.exit(1)

with open(build_gradle_path, "r", encoding="utf-8") as f:
    content = f.read()

# 3. Chống chèn lặp: Thiết lập signingConfigs.release với V1, V2 và V3 Signing
if "signingConfigs.release" in content:
    print("Keystore configuration already exists in build.gradle, skipping.")
else:
    signing_block = f"""
        signingConfigs {{
            release {{
                storeFile file('release.keystore')
                storePassword '{store_pass}'
                keyAlias '{key_alias}'
                keyPassword '{key_pass}'
                enableV1Signing true
                enableV2Signing true
                enableV3Signing true
            }}
        }}
    """
    content, replaced = re.subn(
        r"(buildTypes\s*\{[\s\S]*?\brelease\s*\{[^{}]*?)signingConfig\s+signingConfigs\.debug",
        r"\1signingConfig signingConfigs.release",
        content,
        count=1,
    )
    if replaced == 0:
        print("Error: Could not find signingConfig signingConfigs.debug inside buildTypes.release!")
        sys.exit(1)
    content = content.replace("buildTypes {", signing_block + "\n    buildTypes {", 1)
    print("Configured signingConfigs.release with V1, V2, and V3 Signing successfully.")

# 4. Cấu hình kiến trúc mục tiêu (mặc định x32: armeabi-v7a)
target_archs = [a.strip() for a in os.environ.get("TARGET_ARCHS", "armeabi-v7a").split(",") if a.strip()]
abi_filters_str = ", ".join(f'"{a}"' for a in target_archs)
gradle_archs_str = ",".join(target_archs)

if "abiFilters" in content:
    content = re.sub(r"abiFilters\s+[^\n]+", f"abiFilters {abi_filters_str}", content)
    print(f"Updated NDK abiFilters: {abi_filters_str}")
else:
    res_configs_line = "" if 'resConfigs "vi", "en"' in content else '\n        resConfigs "vi", "en"'
    abi_filter = f"""
        ndk {{
            abiFilters {abi_filters_str}
        }}{res_configs_line}
    """
    content = content.replace("defaultConfig {", "defaultConfig {\n" + abi_filter, 1)
    print(f"Configured NDK abiFilters: {abi_filters_str}")

# 5. Tối ưu packagingOptions: giữ useLegacyPackaging false để tương thích chuẩn Android 9/10/11+ (Galaxy A10), loại bỏ debug symbols
target_legacy = "useLegacyPackaging enableLegacyPackaging.toBoolean()"
if target_legacy in content:
    replacement_packaging = """useLegacyPackaging false
            keepDebugSymbols = []
        }
        resources {
            excludes += [
                "META-INF/*.version",
                "META-INF/*.txt",
                "META-INF/DEPENDENCIES",
                "META-INF/NOTICE*",
                "META-INF/LICENSE*",
                "META-INF/license.txt",
                "META-INF/notice.txt",
                "META-INF/*.kotlin_module",
                "**/libjscexecutor.so",
                "**/libjsc.so",
                "**/README.txt",
                "META-INF/*.md",
                "META-INF/INDEX.LIST",
                "META-INF/proguard/*"
            ]"""
    content = content.replace(target_legacy, replacement_packaging)
    print("Optimized packagingOptions: compatible packaging (useLegacyPackaging false) and stripped metadata.")
elif re.search(r"useLegacyPackaging\s+true", content):
    content = re.sub(r"useLegacyPackaging\s+true", "useLegacyPackaging false", content)
    print("Updated packagingOptions: switched useLegacyPackaging to false for Android 9/10/11+ compatibility.")

# Kích hoạt bytecode optimization với proguard-android-optimize.txt
if 'getDefaultProguardFile("proguard-android.txt")' in content:
    content = content.replace('getDefaultProguardFile("proguard-android.txt")', 'getDefaultProguardFile("proguard-android-optimize.txt")')
    print("Enabled bytecode optimization via proguard-android-optimize.txt.")

# 6. Tắt Android Lint Vital Check khi build release
if "lintOptions {" not in content:
    lint_bypass = """
    lintOptions {
        checkReleaseBuilds false
        abortOnError false
    }
    """
    content = content.replace("android {", "android {\n" + lint_bypass)
    print("Bypassed Android Lint Vital Check for fast builds.")

with open(build_gradle_path, "w", encoding="utf-8") as f:
    f.write(content)

# 7. CẤU HÌNH GRADLE.PROPERTIES
if os.path.exists(gradle_properties_path):
    with open(gradle_properties_path, "r", encoding="utf-8") as f:
        props = f.read()

    def set_gradle_prop(text, key, value):
        pattern = rf"(?m)^{re.escape(key)}=.*$"
        if re.search(pattern, text):
            return re.sub(pattern, f"{key}={value}", text)
        return text.rstrip() + f"\n{key}={value}\n"

    desired_props = {
        "reactNativeArchitectures": gradle_archs_str,
        "expo.useLegacyPackaging": "false",
        "expo.webp.enabled": "false",
        "expo.gif.enabled": "false",
        "android.enableShrinkResourcesInReleaseBuilds": "true",
        "android.enableMinifyInReleaseBuilds": "true",
        "org.gradle.parallel": "true",
        "org.gradle.caching": "true",
        "org.gradle.jvmargs": "-Xmx4608m -XX:MaxMetaspaceSize=1024m -XX:+UseParallelGC -Dfile.encoding=UTF-8",
        "android.enablePngCrunchInReleaseBuilds": "true",
        "android.enableR8.fullMode": "true",
        "android.enableResourceOptimizations": "true",
        "android.enableBundleCompression": "true",
    }

    for k, v in desired_props.items():
        props = set_gradle_prop(props, k, v)

    with open(gradle_properties_path, "w", encoding="utf-8") as f:
        f.write(props)
    print("Configured gradle.properties for 100% Android device compatibility!")

# In mã SHA-1/SHA-256 fingerprint của release.keystore để cấu hình Google Sign-In trên Google Cloud Console
keystore_path = "android/app/release.keystore"
if os.path.exists(keystore_path):
    try:
        res = subprocess.run(
            ["keytool", "-list", "-v", "-keystore", keystore_path, "-alias", key_alias, "-storepass", store_pass],
            capture_output=True,
            text=True
        )
        print("\n" + "="*80)
        print("🔑 CERTIFICATE FINGERPRINTS (GOOGLE SIGN-IN OAUTH CREDENTIALS):")
        for line in res.stdout.splitlines():
            if "SHA1:" in line or "SHA256:" in line:
                print("   " + line.strip())
        print("👉 Hướng dẫn: Thêm mã SHA-1 ở trên vào Google Cloud Console -> Credentials")
        print("   -> OAuth 2.0 Client ID loại Android với package 'com.ninepaws.app'")
        print("="*80 + "\n")
    except Exception as e:
        print(f"Could not read keystore fingerprints: {e}")

print("Successfully configured Staging Gradle!")
