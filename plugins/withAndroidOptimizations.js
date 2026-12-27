const {
  withAppBuildGradle,
  withDangerousMod,
  withGradleProperties,
  withProjectBuildGradle,
  withSettingsGradle,
} = require('expo/config-plugins');
const { existsSync, readFileSync, writeFileSync } = require('fs');
const { resolve } = require('path');

const MAVEN_CENTRAL_MIRROR_URL = 'https://maven-central.storage-download.googleapis.com/maven2/';
const MAVEN_MIRROR_MARKER = '// 9Paws Maven Central Mirror & Local Expo Guard';

const PROGUARD_MARKER = '# 9Paws R8 Keep Rules';
const PROGUARD_RULES = `
${PROGUARD_MARKER}
-keep class com.ninepaws.bankingappsdetector.** { *; }
-keep class com.swmansion.reanimated.** { *; }
-keep class com.facebook.hermes.** { *; }
-keep class com.google.android.gms.auth.** { *; }
-assumenosideeffects class android.util.Log {
    public static *** d(...);
    public static *** v(...);
    public static *** i(...);
}
`;

/**
 * Expo Config Plugin tối ưu hóa kích thước APK cho EAS Build (chỉ 64-bit: arm64-v8a)
 * Dành cho các máy 64-bit đời mới (Tecno Spark 20, Pixel, Samsung S-series, ...).
 * Hỗ trợ cả máy 32-bit (Galaxy A10) dùng file plugins/withAndroidOptimizations32Bit.js (GitHub Actions).
 */
const withAndroidOptimizations = (config) => {
  // 1. Tối ưu các cờ hiệu năng trong gradle.properties
  config = withGradleProperties(config, (config) => {
    const properties = [
      // Chỉ build cho 64-bit (arm64-v8a) trên EAS để giảm ~12-18MB APK
      { type: 'property', key: 'reactNativeArchitectures', value: 'arm64-v8a' },
      // Nén các thư viện native (.so) bên trong APK để giảm mạnh dung lượng file tải về
      // Lưu ý: nếu sau này xuất AAB lên Google Play, có thể đổi lại thành 'false'
      { type: 'property', key: 'expo.useLegacyPackaging', value: 'true' },
      // Tắt bộ giải mã WebP gốc của React Native (app dùng expo-image tối ưu hơn, tiết kiệm ~5MB .so)
      { type: 'property', key: 'expo.webp.enabled', value: 'false' },
      { type: 'property', key: 'expo.webp.animated', value: 'false' },
      // Bật nén JS bundle của Hermes
      { type: 'property', key: 'android.enableBundleCompression', value: 'true' },
      // Tắt bộ giải mã GIF gốc của React Native (app dùng expo-image tối ưu hơn)
      { type: 'property', key: 'expo.gif.enabled', value: 'false' },
      // Kích hoạt dọn dẹp tài nguyên thừa (XML, drawables không dùng)
      { type: 'property', key: 'android.enableShrinkResourcesInReleaseBuilds', value: 'true' },
      // Kích hoạt thu nhỏ mã bytecode (Minify/Obfuscation)
      { type: 'property', key: 'android.enableMinifyInReleaseBuilds', value: 'true' },
      // Bật R8 Full Mode để tối ưu tree-shaking và loại bỏ dead code tối đa
      { type: 'property', key: 'android.enableR8.fullMode', value: 'true' },
      // Bật AAPT2 resource optimizations
      { type: 'property', key: 'android.enableResourceOptimizations', value: 'true' },
      // Nén ảnh PNG qua AAPT2
      { type: 'property', key: 'android.enablePngCrunchInReleaseBuilds', value: 'true' },
      // Tăng tốc biên dịch song song và cấp 4.5GB RAM cho Gradle JVM
      { type: 'property', key: 'org.gradle.parallel', value: 'true' },
      { type: 'property', key: 'org.gradle.caching', value: 'true' },
      { type: 'property', key: 'org.gradle.jvmargs', value: '-Xmx4608m -XX:MaxMetaspaceSize=1024m -XX:+UseParallelGC -Dfile.encoding=UTF-8' },
      // Tắt các build features cũ không dùng để tăng tốc Gradle & giảm overhead
      { type: 'property', key: 'android.enableJetifier', value: 'false' },
      { type: 'property', key: 'android.defaults.buildfeatures.aidl', value: 'false' },
      { type: 'property', key: 'android.defaults.buildfeatures.renderscript', value: 'false' },
      { type: 'property', key: 'android.defaults.buildfeatures.shaders', value: 'false' },
    ];

    properties.forEach(({ key, value, type }) => {
      const existing = config.modResults.find((item) => item.key === key);
      if (existing) {
        existing.value = value;
      } else {
        config.modResults.push({ type, key, value });
      }
    });

    return config;
  });

  // 2. Tối ưu app/build.gradle: resConfigs, V1/V2 signing, packagingOptions
  config = withAppBuildGradle(config, (config) => {
    let content = config.modResults.contents;

    // Giới hạn resConfigs: chỉ giữ tiếng Việt và tiếng Anh, loại bỏ hơn 80 ngôn ngữ rác từ thư viện bên thứ 3
    if (!content.includes('resConfigs "vi", "en"')) {
      content = content.replace(
        'defaultConfig {',
        'defaultConfig {\n        resConfigs "vi", "en"'
      );
    }

    // Tránh lỗi Ninja MAX_PATH (>260 ký tự) khi build CMake trên Windows
    if (!content.includes('CMAKE_OBJECT_PATH_MAX')) {
      content = content.replace(
        'defaultConfig {',
        `defaultConfig {
        if (org.gradle.internal.os.OperatingSystem.current().isWindows()) {
            externalNativeBuild {
                cmake {
                    arguments "-DCMAKE_OBJECT_PATH_MAX=250"
                }
            }
        }`
      );
    }

    if (!content.includes('.9p-cxx') && content.includes('androidResources {')) {
      content = content.replace(
        /(\s*androidResources\s*\{[\s\S]*?\n\s*\})/,
        `$1
    if (org.gradle.internal.os.OperatingSystem.current().isWindows()) {
        def driveRoot = rootDir.toPath().root?.toString() ?: "C:\\\\"
        externalNativeBuild {
            cmake {
                buildStagingDirectory new File(driveRoot, ".9p-cxx")
            }
        }
    }`
      );
    }

    // Chuyển sang proguard-android-optimize.txt để kích hoạt bytecode optimizations
    if (content.includes('getDefaultProguardFile("proguard-android.txt")')) {
      content = content.replace(
        'getDefaultProguardFile("proguard-android.txt")',
        'getDefaultProguardFile("proguard-android-optimize.txt")'
      );
    }

    // Tối ưu packagingOptions: loại bỏ debug symbols và các metadata thừa
    const targetLegacy = 'useLegacyPackaging enableLegacyPackaging.toBoolean()';
    if (content.includes(targetLegacy)) {
      const replacementPackaging = `useLegacyPackaging true
            keepDebugSymbols = []
            excludes += [
                "**/libjscexecutor.so",
                "**/libjsc.so"
            ]
        }
        resources {
            excludes += [
                "DebugProbesKt.bin",
                "kotlin-tooling-metadata.json",
                "META-INF/*.version",
                "META-INF/*.txt",
                "META-INF/*.md",
                "META-INF/AL2.0",
                "META-INF/LGPL2.1",
                "META-INF/DEPENDENCIES",
                "META-INF/NOTICE*",
                "META-INF/LICENSE*",
                "META-INF/license.txt",
                "META-INF/notice.txt",
                "META-INF/*.kotlin_module",
                "META-INF/INDEX.LIST",
                "META-INF/proguard/*",
                "META-INF/com.android.tools/**",
                "google/protobuf/*.proto",
                "**/README.txt"
            ]`;
      content = content.replace(targetLegacy, replacementPackaging);
    }

    config.modResults.contents = content;
    return config;
  });

  // 3. Đảm bảo ProGuard keep-rules cho R8 Full Mode
  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const proguardPath = resolve(modConfig.modRequest.projectRoot, 'android/app/proguard-rules.pro');
      if (existsSync(proguardPath)) {
        const current = readFileSync(proguardPath, 'utf8');
        if (!current.includes(PROGUARD_MARKER)) {
          writeFileSync(proguardPath, `${current.trimEnd()}\n${PROGUARD_RULES}`);
        }
      }
      return modConfig;
    },
  ]);

  // 4. Đảm bảo settings.gradle dùng Google GCS Maven Central mirror và loại bỏ repo.maven.apache.org
  config = withSettingsGradle(config, (modConfig) => {
    let content = modConfig.modResults.contents;
    if (content.includes(MAVEN_MIRROR_MARKER)) {
      return modConfig;
    }

    content = content.replace(
      /(pluginManagement\s*\{[\s\S]*?)mavenCentral\(\)/,
      `$1maven { url = uri("${MAVEN_CENTRAL_MIRROR_URL}") }`
    );

    const mirrorFooter = `
${MAVEN_MIRROR_MARKER}
def ninePawsCentralMirror = '${MAVEN_CENTRAL_MIRROR_URL}'
def redirectNinePawsMavenCentral = { repos ->
    repos.all { repo ->
        if (repo instanceof org.gradle.api.artifacts.repositories.MavenArtifactRepository) {
            def urlStr = repo.url?.toString() ?: ''
            if (urlStr.contains('repo.maven.apache.org') || urlStr.contains('repo1.maven.org')) {
                repo.setUrl(ninePawsCentralMirror)
                repo.content {
                    excludeGroup('host.exp.exponent')
                    excludeGroupByRegex('expo\\\\.modules\\\\..*')
                }
            }
        }
    }
}
dependencyResolutionManagement {
    redirectNinePawsMavenCentral(repositories)
}
gradle.beforeProject { proj ->
    redirectNinePawsMavenCentral(proj.buildscript.repositories)
    redirectNinePawsMavenCentral(proj.repositories)
}
`;

    modConfig.modResults.contents = `${content.trimEnd()}\n${mirrorFooter}`;
    return modConfig;
  });

  // 5. Thay thế mavenCentral() trong android/build.gradle bằng Google GCS mirror & exclude local Expo modules
  config = withProjectBuildGradle(config, (modConfig) => {
    let content = modConfig.modResults.contents;
    if (content.includes(MAVEN_CENTRAL_MIRROR_URL)) {
      return modConfig;
    }

    const replacementRepo = `maven {
        url '${MAVEN_CENTRAL_MIRROR_URL}'
        content {
            excludeGroup 'host.exp.exponent'
            excludeGroupByRegex 'expo\\\\.modules\\\\..*'
        }
    }`;

    content = content.replace(/mavenCentral\(\)/g, replacementRepo);
    modConfig.modResults.contents = content;
    return modConfig;
  });

  return config;
};

module.exports = withAndroidOptimizations;
