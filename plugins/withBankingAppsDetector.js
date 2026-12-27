const {
  withAndroidManifest,
  withDangerousMod,
  withInfoPlist,
  withMainApplication,
} = require('expo/config-plugins');
const { resolve } = require('path');
const { existsSync, mkdirSync, writeFileSync } = require('fs');

const BANKING_PACKAGES = [
  // E-Wallets
  'com.mservice.momotransfer',
  'com.mservice.momo',
  'vn.com.vng.zalopay',
  'com.vng.zalopay',
  'vn.vnpay.ewallet',
  'vn.vnpay',
  'com.bplus.vtpay',
  'com.viettelpay',
  'com.beeasy.toppay',
  'com.vnpt.vnptpay',
  'com.samsung.android.spay',
  'com.sec.android.app.samsungpay',
  'com.google.android.apps.walletnfcrel',
  // Vietnamese Banks
  'com.VCB',
  'com.vietcombank',
  'vn.com.techcombank.bb.app',
  'vn.com.techcombank.business',
  'com.techcombank.mobile',
  'com.techcombank',
  'com.vnpay.bidv',
  'com.bidv',
  'com.vietinbank.ipay',
  'com.mbmobile',
  'com.mbbank',
  'com.tpb.mb.gprsandroid',
  'com.tpbank',
  'mobile.acb.com.vn',
  'com.acb',
  'com.vnpay.vpbankonline',
  'com.vpbank',
  'com.sacombank.ewallet',
  'src.com.sacombank',
  'com.sacombank',
  'com.vnpay.Agribank3g',
  'com.agribank',
  'com.vnpay.hdbank',
  'com.hdbank',
  'com.vib.myvib2',
  'com.vib.myvib',
  'com.vib',
  'vn.shb.mbanking',
  'com.shb',
  'vn.com.ocb.awe',
  'vn.com.msb.smartBanking',
  'vn.com.seabank.mb1',
  'com.seabank',
  'com.vnpay.eximbank',
  'com.eximbank',
  'ops.namabank.com.vn',
  'com.namabank',
  'io.lifestyle.plus',
  'vn.timo.app',
  'xyz.be.cake',
  'com.lpb.lienviet24h',
  'vn.com.lpb.lpbank',
  'com.shinhan.global.vn.bank',
  'com.pvcombank.pvconnect',
  'com.abbank.abditizen',
  'com.bacabank.mobile',
  'vn.banvietbank.digimi',
  'com.kienlongbank.klbplus',
  'com.ncb.izimobile',
  'com.vietbank.digital',
  'vn.com.hsbc.hsbcvietnam',
  'com.uob.mighty.vn',
  'com.wooribank.smart.vn',
];

const URL_SCHEMES = [
  'momo',
  'zalopay',
  'vnpay',
  'viettelmoney',
  'viettelpay',
  'vtpay',
  'shopeepay',
  'airpay',
  'vnptmoney',
  'vnptpay',
  'samsungpay',
  'googlepay',
  'applepay',
  'vcb',
  'vcbdigibank',
  'vietcombank',
  'tcb',
  'techcombankmobile',
  'techcombank',
  'fastmobile',
  'bidv',
  'bidvsmartbanking',
  'icb',
  'vietinbank',
  'vietinbankipay',
  'mb',
  'mbbank',
  'mbmobile',
  'tpb',
  'tpbank',
  'tpbankmobile',
  'acb',
  'acbapp',
  'acbone',
  'vpb',
  'vpbank',
  'vpbankneo',
  'stb',
  'sacombank',
  'sacombankpay',
  'vba',
  'agribank',
  'agribankplus',
  'hdb',
  'hdbank',
  'vib',
  'myvib',
  'myvib2',
  'shb',
  'shbmobile',
  'ocb',
  'ocbomni',
  'msb',
  'msbm',
  'msbmbank',
  'seab',
  'seabank',
  'seamobile',
  'eib',
  'eximbank',
  'eximbankedigi',
  'nab',
  'namabank',
  'openbanking',
  'timo',
  'timoplus',
  'cake',
  'cakebyvpbank',
  'lpb',
  'lpbank',
  'lienviet24h',
  'shinhan',
  'solvn',
  'pvcb',
  'pvcombank',
  'abb',
  'abbank',
  'bab',
  'bacabank',
  'bvb',
  'bvbank',
  'digimi',
  'klb',
  'kienlongbank',
  'ncb',
  'izimobile',
  'vietbank',
  'hsbc',
  'hsbcvn',
  'uob',
  'uobtmrw',
  'wooribank',
  'wooriwon',
];

const PACKAGE_IMPORT = 'import com.ninepaws.bankingappsdetector.BankingAppsDetectorPackage';

function ensureAndroidQueries(manifest, packages, schemes) {
  if (!Array.isArray(manifest.queries) || manifest.queries.length === 0) {
    manifest.queries = [{}];
  }

  const queryBlock = manifest.queries[0];
  const existingPackages = Array.isArray(queryBlock.package) ? queryBlock.package : [];
  const existingPackageNames = new Set(
    existingPackages.map((item) => item?.$?.['android:name']).filter(Boolean),
  );

  for (const pkg of packages) {
    if (!existingPackageNames.has(pkg)) {
      existingPackages.push({ $: { 'android:name': pkg } });
      existingPackageNames.add(pkg);
    }
  }
  queryBlock.package = existingPackages;

  const existingIntents = Array.isArray(queryBlock.intent) ? queryBlock.intent : [];
  const existingSchemes = new Set(
    existingIntents
      .map((item) => item?.data?.[0]?.$?.['android:scheme'])
      .filter(Boolean),
  );

  for (const scheme of schemes) {
    if (!existingSchemes.has(scheme)) {
      existingIntents.push({
        action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }],
        category: [{ $: { 'android:name': 'android.intent.category.BROWSABLE' } }],
        data: [{ $: { 'android:scheme': scheme } }],
      });
      existingSchemes.add(scheme);
    }
  }
  queryBlock.intent = existingIntents;
}

function generateAndroidNativeFiles(projectRoot, packages) {
  const javaDir = resolve(
    projectRoot,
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
  private static final int ICON_SIZE_PX = 96;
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
          // Continue without icon if extraction fails on OEM launcher
        }

        resultArray.pushMap(appMap);
      } catch (PackageManager.NameNotFoundException ignored) {
        // App not installed
      } catch (Exception ignored) {
        // Guard against unexpected PackageManager errors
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
}

function patchMainApplication(contents, language) {
  let updated = contents;

  if (language === 'kt') {
    if (!updated.includes(PACKAGE_IMPORT)) {
      updated = updated.replace(
        'import com.facebook.react.PackageList',
        `import com.facebook.react.PackageList\n${PACKAGE_IMPORT}`,
      );
    }
    if (!updated.includes('BankingAppsDetectorPackage()')) {
      updated = updated.replace(
        'PackageList(this).packages.apply {',
        'PackageList(this).packages.apply {\n          add(BankingAppsDetectorPackage())',
      );
    }
    return updated;
  }

  // Java fallback
  if (!updated.includes(`${PACKAGE_IMPORT};`)) {
    updated = updated.replace(
      'import com.facebook.react.PackageList;',
      `import com.facebook.react.PackageList;\n${PACKAGE_IMPORT};`,
    );
  }
  if (!updated.includes('new BankingAppsDetectorPackage()')) {
    updated = updated.replace(
      'return packages;',
      'packages.add(new BankingAppsDetectorPackage());\n        return packages;',
    );
  }
  return updated;
}

const withBankingAppsDetector = (config, props = {}) => {
  const packages = Array.isArray(props.bankingPackages)
    ? props.bankingPackages
    : BANKING_PACKAGES;
  const schemes = Array.isArray(props.urlSchemes) ? props.urlSchemes : URL_SCHEMES;

  config = withAndroidManifest(config, (modConfig) => {
    ensureAndroidQueries(modConfig.modResults.manifest, packages, schemes);
    return modConfig;
  });

  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      generateAndroidNativeFiles(modConfig.modRequest.projectRoot, packages);
      return modConfig;
    },
  ]);

  config = withMainApplication(config, (modConfig) => {
    modConfig.modResults.contents = patchMainApplication(
      modConfig.modResults.contents,
      modConfig.modResults.language,
    );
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

module.exports = withBankingAppsDetector;