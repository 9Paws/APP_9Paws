import {
  ConfigPlugin,
  withAndroidManifest,
  withDangerousMod,
  withInfoPlist,
  withMainApplication,
} from '@expo/config-plugins';
import { existsSync, mkdirSync, writeFileSync } from 'fs';
import { resolve } from 'path';
import { BANKING_APP_CATALOG } from './BankingAppsDetector';

export interface BankingAppsDetectorProps {
  bankingPackages?: string[];
  urlSchemes?: string[];
}

const DEFAULT_BANKING_PACKAGES = BANKING_APP_CATALOG.flatMap((entry) => entry.androidPackages);
const DEFAULT_URL_SCHEMES = BANKING_APP_CATALOG.flatMap((entry) => entry.urlSchemes);

const withBankingAppsDetector: ConfigPlugin<BankingAppsDetectorProps> = (config, props) => {
  const packages = props?.bankingPackages ?? DEFAULT_BANKING_PACKAGES;
  const schemes = props?.urlSchemes ?? DEFAULT_URL_SCHEMES;

  config = withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest as {
      queries?: Array<{
        package?: Array<{ $: { 'android:name': string } }>;
        intent?: Array<{
          action?: Array<{ $: { 'android:name': string } }>;
          category?: Array<{ $: { 'android:name': string } }>;
          data?: Array<{ $: { 'android:scheme': string } }>;
        }>;
      }>;
    };

    if (!Array.isArray(manifest.queries) || manifest.queries.length === 0) {
      manifest.queries = [{}];
    }

    const queryBlock = manifest.queries[0];
    const existingPackages = queryBlock.package ?? [];
    const seenPackages = new Set(existingPackages.map((item) => item.$['android:name']));

    for (const pkg of packages) {
      if (!seenPackages.has(pkg)) {
        existingPackages.push({ $: { 'android:name': pkg } });
        seenPackages.add(pkg);
      }
    }
    queryBlock.package = existingPackages;

    const existingIntents = queryBlock.intent ?? [];
    const seenSchemes = new Set(
      existingIntents.map((item) => item.data?.[0]?.$?.['android:scheme']).filter(Boolean),
    );

    for (const scheme of schemes) {
      if (!seenSchemes.has(scheme)) {
        existingIntents.push({
          action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }],
          category: [{ $: { 'android:name': 'android.intent.category.BROWSABLE' } }],
          data: [{ $: { 'android:scheme': scheme } }],
        });
        seenSchemes.add(scheme);
      }
    }
    queryBlock.intent = existingIntents;

    return modConfig;
  });

  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const javaDir = resolve(
        modConfig.modRequest.projectRoot,
        'android/app/src/main/java/com/ninepaws/bankingappsdetector',
      );
      if (!existsSync(javaDir)) {
        mkdirSync(javaDir, { recursive: true });
      }

      const moduleCode = `package com.ninepaws.bankingappsdetector;

import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.util.Base64;
import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.WritableArray;
import com.facebook.react.bridge.WritableMap;
import java.io.ByteArrayOutputStream;

public class BankingAppsDetectorModule extends ReactContextBaseJavaModule {
  private static final int ICON_SIZE_PX = 144;
  private static final String[] BANKING_PACKAGES = {
${packages.map((pkg) => `    "${pkg}"`).join(',\n')}
  };

  public BankingAppsDetectorModule(ReactApplicationContext reactContext) {
    super(reactContext);
  }

  @Override
  public String getName() {
    return "BankingAppsDetector";
  }

  private String drawableToBase64(Drawable drawable) {
    if (drawable == null) {
      return null;
    }
    Bitmap bitmap = Bitmap.createBitmap(ICON_SIZE_PX, ICON_SIZE_PX, Bitmap.Config.ARGB_8888);
    Canvas canvas = new Canvas(bitmap);
    drawable.setBounds(0, 0, canvas.getWidth(), canvas.getHeight());
    drawable.draw(canvas);
    ByteArrayOutputStream stream = new ByteArrayOutputStream();
    bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream);
    return Base64.encodeToString(stream.toByteArray(), Base64.NO_WRAP);
  }

  @ReactMethod
  public void getInstalledBankingApps(Promise promise) {
    PackageManager pm = getReactApplicationContext().getPackageManager();
    WritableArray resultArray = Arguments.createArray();

    for (String packageName : BANKING_PACKAGES) {
      try {
        ApplicationInfo appInfo = pm.getApplicationInfo(packageName, PackageManager.GET_META_DATA);
        if (appInfo == null) {
          continue;
        }
        WritableMap appMap = Arguments.createMap();
        appMap.putString("packageName", packageName);
        appMap.putString("name", pm.getApplicationLabel(appInfo).toString());
        appMap.putString("key", packageName);

        try {
          Drawable icon = pm.getApplicationIcon(packageName);
          String base64Icon = drawableToBase64(icon);
          if (base64Icon != null) {
            appMap.putString("iconBase64", base64Icon);
          }
        } catch (Exception ignored) {
        }

        resultArray.pushMap(appMap);
      } catch (PackageManager.NameNotFoundException ignored) {
      } catch (Exception ignored) {
      }
    }

    promise.resolve(resultArray);
  }
}
`;

      const packageCode = `package com.ninepaws.bankingappsdetector;

import com.facebook.react.ReactPackage;
import com.facebook.react.bridge.NativeModule;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.uimanager.ViewManager;
import java.util.Collections;
import java.util.List;

public class BankingAppsDetectorPackage implements ReactPackage {
  @Override
  public List<NativeModule> createNativeModules(ReactApplicationContext reactContext) {
    return Collections.singletonList(new BankingAppsDetectorModule(reactContext));
  }

  @Override
  public List<ViewManager> createViewManagers(ReactApplicationContext reactContext) {
    return Collections.emptyList();
  }
}
`;

      writeFileSync(resolve(javaDir, 'BankingAppsDetectorModule.java'), moduleCode);
      writeFileSync(resolve(javaDir, 'BankingAppsDetectorPackage.java'), packageCode);
      return modConfig;
    },
  ]);

  config = withMainApplication(config, (modConfig) => {
    const pkgImport = 'import com.ninepaws.bankingappsdetector.BankingAppsDetectorPackage';
    let contents = modConfig.modResults.contents;

    if (modConfig.modResults.language === 'kt') {
      if (!contents.includes(pkgImport)) {
        contents = contents.replace(
          'import com.facebook.react.PackageList',
          `import com.facebook.react.PackageList\n${pkgImport}`,
        );
      }
      if (!contents.includes('BankingAppsDetectorPackage()')) {
        contents = contents.replace(
          'PackageList(this).packages.apply {',
          'PackageList(this).packages.apply {\n          add(BankingAppsDetectorPackage())',
        );
      }
    } else {
      if (!contents.includes(`${pkgImport};`)) {
        contents = contents.replace(
          'import com.facebook.react.PackageList;',
          `import com.facebook.react.PackageList;\n${pkgImport};`,
        );
      }
      if (!contents.includes('new BankingAppsDetectorPackage()')) {
        contents = contents.replace(
          'return packages;',
          'packages.add(new BankingAppsDetectorPackage());\n        return packages;',
        );
      }
    }

    modConfig.modResults.contents = contents;
    return modConfig;
  });

  config = withInfoPlist(config, (modConfig) => {
    const existingSchemes = Array.isArray(modConfig.modResults.LSApplicationQueriesSchemes)
      ? modConfig.modResults.LSApplicationQueriesSchemes
      : [];
    modConfig.modResults.LSApplicationQueriesSchemes = [
      ...new Set([...existingSchemes, ...schemes]),
    ];
    return modConfig;
  });

  return config;
};

export default withBankingAppsDetector;