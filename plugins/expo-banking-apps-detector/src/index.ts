import { ConfigPlugin, withAndroidManifest, withInfoPlist, withDangerousMod } from '@expo/config-plugins';
import { resolve } from 'path';
import { writeFileSync, mkdirSync, existsSync } from 'fs';

export interface BankingAppInfo {
  packageName: string;
  name: string;
  icon: string; // base64 encoded icon or scheme
  key: string;
}

interface BankingAppsDetectorProps {
  /**
   * Optional list of known banking app package names to query.
   * If not provided, a default list of Vietnamese banks/e-wallets is used.
   */
  bankingPackages?: string[];
  /**
   * Optional list of URL schemes to query on iOS.
   * If not provided, a default list is used.
   */
  urlSchemes?: string[];
}

const DEFAULT_BANKING_PACKAGES = [
  // E-Wallets
  'com.mservice.momo',
  'com.vng.zalopay',
  'vn.vnpay',
  'com.moca',
  'com.vnmart',
  'com.smartlink',
  'com.napas',
  'com.onepay',
  'com.vinid',
  'com.sec.android.app.samsungpay',
  'com.google.android.apps.walletnfcrel',
  'com.apple.passbook',
  // Banks
  'com.tpbank',
  'com.tpbank.sms',
  'com.vietcombank',
  'com.techcombank',
  'com.bidv',
  'com.mbbank',
  'com.viettelpay',
  'com.shb',
  'com.acb',
  'com.vpbank',
  'com.sacombank',
  'com.hdbank',
  'com.agribank',
  'com.scb',
  'com.seabank',
  'com.cimb',
  'com.origo',
  'com.dongabank',
  'com.eximbank',
  'com.vib',
  'com.pgbank',
  'com.ovb',
  'com.bacabank',
  'com.namabank',
  'com.saigonbank',
  'com.kienlongbank',
  'com.msvb',
  'com.gpbank',
  'com.bvbank',
  'com.kivb',
  'com.pvcb',
  'com.abbank',
  'com.bacb',
  'com.vbib',
  'com.hbvc',
  'com.ubank',
];

const DEFAULT_URL_SCHEMES = [
  // E-Wallets
  'momo',
  'zalopay',
  'vnpay',
  'moca',
  'vnmart',
  'smartlink',
  'napas',
  'onepay',
  'vinid',
  'samsungpay',
  'googlepay',
  'applepay',
  // Banks
  'tpbank',
  'tpbanksms',
  'vietcombank',
  'techcombank',
  'bidv',
  'mbbank',
  'viettelpay',
  'shb',
  'acb',
  'vpbank',
  'sacombank',
  'hdbank',
  'agribank',
  'scb',
  'seabank',
  'cimb',
  'origo',
  'dongabank',
  'eximbank',
  'vib',
  'pgbank',
  'ovb',
  'bacabank',
  'namabank',
  'saigonbank',
  'kienlongbank',
  'msvb',
  'gpbank',
  'bvbank',
  'kivb',
  'pvcb',
  'abbank',
  'bacb',
  'vbib',
  'hbvc',
  'ubank',
];

const withAndroidNativeModule: ConfigPlugin<BankingAppsDetectorProps> = (config, props) => {
  const packages = props?.bankingPackages || DEFAULT_BANKING_PACKAGES;

  // Add PackageManager queries to AndroidManifest.xml
  config = withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;
    const queries = manifest.queries || [];

    const packageQueries = packages.map((pkg) => ({
      package: [{ $: { 'android:name': pkg } }],
    }));

    const newQueries = [
      ...queries,
      ...packageQueries,
      {
        intent: [
          {
            action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }],
            category: [{ $: { 'android:name': 'android.intent.category.LAUNCHER' } }],
          },
        ],
      },
    ];

    manifest.queries = newQueries;
    return config;
  });

  // Generate the native module code
  config = withDangerousMod(config, [
    'android',
    async (config) => {
      const { modRequest, modResults } = config;
      const projectRoot = modRequest.projectRoot;

      const javaDir = resolve(projectRoot, 'android/app/src/main/java/com/ninepaws/bankingappsdetector');
      if (!existsSync(javaDir)) {
        mkdirSync(javaDir, { recursive: true });
      }

      // BankingAppsDetectorModule.java
      const moduleCode = `package com.ninepaws.bankingappsdetector;

import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.drawable.Drawable;
import android.util.Base64;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.WritableArray;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.bridge.Arguments;
import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.List;

public class BankingAppsDetectorModule extends ReactContextBaseJavaModule {
  private static final String[] BANKING_PACKAGES = {
${packages.map((p) => `    "${p}"`).join(',\n')}
  };

  public BankingAppsDetectorModule(ReactApplicationContext reactContext) {
    super(reactContext);
  }

  @Override
  public String getName() {
    return "BankingAppsDetector";
  }

  @ReactMethod
  public void getInstalledBankingApps(Promise promise) {
    PackageManager pm = getReactApplicationContext().getPackageManager();
    List<WritableMap> result = new ArrayList<>();

    for (String packageName : BANKING_PACKAGES) {
      try {
        ApplicationInfo appInfo = pm.getApplicationInfo(packageName, PackageManager.GET_META_DATA);
        if (appInfo != null) {
          WritableMap appMap = Arguments.createMap();
          appMap.putString("packageName", packageName);
          appMap.putString("name", pm.getApplicationLabel(appInfo).toString());
          appMap.putString("key", packageName);

          // Try to get icon as base64
          try {
            Drawable icon = pm.getApplicationIcon(packageName);
            if (icon != null) {
              Bitmap bitmap = ((android.graphics.drawable.BitmapDrawable) icon).getBitmap();
              ByteArrayOutputStream stream = new ByteArrayOutputStream();
              bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream);
              byte[] byteArray = stream.toByteArray();
              String base64Icon = Base64.encodeToString(byteArray, Base64.DEFAULT);
              appMap.putString("iconBase64", base64Icon);
            }
          } catch (Exception e) {
            // Icon extraction failed, continue without icon
          }

          result.add(appMap);
        }
      } catch (PackageManager.NameNotFoundException e) {
        // App not installed, skip
      }
    }

    WritableArray resultArray = Arguments.createArray();
    for (WritableMap map : result) {
      resultArray.pushMap(map);
    }
    promise.resolve(resultArray);
  }
}
`;

      writeFileSync(resolve(javaDir, 'BankingAppsDetectorModule.java'), moduleCode);

      // BankingAppsDetectorPackage.java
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

      writeFileSync(resolve(javaDir, 'BankingAppsDetectorPackage.java'), packageCode);

      return config;
    },
  ]);

  // Add the package to MainApplication.java
  config = withDangerousMod(config, [
    'android',
    async (config) => {
      const { modRequest, modResults } = config;
      const projectRoot = modRequest.projectRoot;
      const mainApplicationPath = resolve(projectRoot, 'android/app/src/main/java/com/ninepaws/app/MainApplication.java');

      if (existsSync(mainApplicationPath)) {
        let content = (modResults as { contents: string }).contents;

        // Add import
        if (!content.includes('com.ninepaws.bankingappsdetector.BankingAppsDetectorPackage')) {
          content = content.replace(
            'import com.facebook.react.PackageList;',
            'import com.facebook.react.PackageList;\nimport com.ninepaws.bankingappsdetector.BankingAppsDetectorPackage;'
          );
        }

        // Add package to getPackages()
        if (!content.includes('new BankingAppsDetectorPackage()')) {
          content = content.replace(
            'return packages;',
            'packages.add(new BankingAppsDetectorPackage());\n        return packages;'
          );
        }

        (modResults as { contents: string }).contents = content;
      }

      return config;
    },
  ]);

  return config;
};

const withIOSNativeModule: ConfigPlugin<BankingAppsDetectorProps> = (config, props) => {
  const urlSchemes = props?.urlSchemes || DEFAULT_URL_SCHEMES;

  // Add LSApplicationQueriesSchemes to Info.plist
  config = withInfoPlist(config, (config) => {
    const infoPlist = config.modResults;
    const existingSchemes = infoPlist.LSApplicationQueriesSchemes || [];
    const newSchemes = [...new Set([...existingSchemes, ...urlSchemes])];
    infoPlist.LSApplicationQueriesSchemes = newSchemes;
    return config;
  });

  // Generate iOS native module
  config = withDangerousMod(config, [
    'ios',
    async (config) => {
      const { modRequest, modResults } = config;
      const projectRoot = modRequest.projectRoot;

      const iosDir = resolve(projectRoot, 'ios/BankingAppsDetector');
      if (!existsSync(iosDir)) {
        mkdirSync(iosDir, { recursive: true });
      }

      // BankingAppsDetector.h
      const headerCode = `#import <Foundation/Foundation.h>
#import <React/RCTBridgeModule.h>

@interface BankingAppsDetector : NSObject <RCTBridgeModule>
@end
`;

      writeFileSync(resolve(iosDir, 'BankingAppsDetector.h'), headerCode);

      // BankingAppsDetector.m
      const schemesList = urlSchemes.map((s) => `@"${s}"`).join(', ');
      const implementationCode = `#import "BankingAppsDetector.h"
#import <UIKit/UIKit.h>

@implementation BankingAppsDetector

RCT_EXPORT_MODULE();

RCT_EXPORT_METHOD(getInstalledBankingApps:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject) {
  NSArray<NSString *> *schemes = @[${schemesList}];
  NSMutableArray *result = [NSMutableArray array];

  for (NSString *scheme in schemes) {
    NSURL *url = [NSURL URLWithString:[NSString stringWithFormat:@"%@://", scheme]];
    if (url && [[UIApplication sharedApplication] canOpenURL:url]) {
      // App is installed, try to get more info
      NSDictionary *appInfo = @{
        @"packageName": scheme,
        @"name": [self displayNameForScheme:scheme],
        @"key": scheme
      };
      [result addObject:appInfo];
    }
  }

  resolve(result);
}

- (NSString *)displayNameForScheme:(NSString *)scheme {
  // Map known schemes to display names
  NSDictionary *nameMap = @{
    // E-Wallets
    @"momo": @"MoMo",
    @"zalopay": @"ZaloPay",
    @"vnpay": @"VNPay",
    @"moca": @"MoCa",
    @"vnmart": @"VNMART",
    @"smartlink": @"SmartLink",
    @"napas": @"NAPAS",
    @"onepay": @"OnePay",
    @"vinid": @"VinID",
    @"samsungpay": @"Samsung Pay",
    @"googlepay": @"Google Pay",
    @"applepay": @"Apple Pay",
    // Banks
    @"tpbank": @"TPBank",
    @"tpbanksms": @"TPBank SMS",
    @"vietcombank": @"Vietcombank",
    @"techcombank": @"Techcombank",
    @"bidv": @"BIDV",
    @"mbbank": @"MBBank",
    @"viettelpay": @"ViettelPay",
    @"shb": @"SHB",
    @"acb": @"ACB",
    @"vpbank": @"VPBank",
    @"sacombank": @"Sacombank",
    @"hdbank": @"HDBank",
    @"agribank": @"Agribank",
    @"scb": @"SCB",
    @"seabank": @"SeaBank",
    @"cimb": @"CIMB",
    @"origo": @"Origo",
    @"dongabank": @"DongA Bank",
    @"eximbank": @"Eximbank",
    @"vib": @"VIB",
    @"pgbank": @"PG Bank",
    @"ovb": @"OVB",
    @"bacabank": @"Bac A Bank",
    @"namabank": @"Nam A Bank",
    @"saigonbank": @"Saigon Bank",
    @"kienlongbank": @"Kien Long Bank",
    @"msvb": @"MSVB",
    @"gpbank": @"GP Bank",
    @"bvbank": @"BVB",
    @"kivb": @"KIVB",
    @"pvcb": @"PVcomBank",
    @"abbank": @"AB Bank",
    @"bacb": @"BACB",
    @"vbib": @"VBIB",
    @"hbvc": @"HBVC",
    @"ubank": @"U Bank",
  };

  return nameMap[scheme] ?: [scheme capitalizedString];
}

@end
`;

      writeFileSync(resolve(iosDir, 'BankingAppsDetector.m'), implementationCode);

      // Add to Podspec
      const podspecCode = `Pod::Spec.new do |s|
  s.name         = 'BankingAppsDetector'
  s.version      = '1.0.0'
  s.summary      = 'Detect installed banking apps on iOS'
  s.license      = 'MIT'
  s.homepage     = 'https://github.com/9Paws/APP_9Paws'
  s.author       = { '9Paws' => 'team@9paws.app' }
  s.platform     = :ios, '13.0'
  s.source       = { :path => '.' }
  s.source_files = '*.{h,m}'
  s.requires_arc = true
  s.dependency 'React-Core'
end
`;

      writeFileSync(resolve(iosDir, 'BankingAppsDetector.podspec'), podspecCode);

      // Update Podfile to include the local pod
      const podfilePath = resolve(projectRoot, 'ios/Podfile');
      if (existsSync(podfilePath)) {
        let podfileContent = (modResults as { contents: string }).contents;
        if (!podfileContent.includes('BankingAppsDetector')) {
          podfileContent = podfileContent.replace(
            'target \'' + (config.modResults as { name: string }).name + '\' do',
            'target \'' + (config.modResults as { name: string }).name + '\' do\n  pod \'BankingAppsDetector\', :path => \'../plugins/expo-banking-apps-detector/ios/BankingAppsDetector\''
          );
          (modResults as { contents: string }).contents = podfileContent;
        }
      }

      return config;
    },
  ]);

  return config;
};

const withBankingAppsDetector: ConfigPlugin<BankingAppsDetectorProps> = (config, props) => {
  config = withAndroidNativeModule(config, props);
  config = withIOSNativeModule(config, props);
  return config;
};

export default withBankingAppsDetector;
export { BankingAppsDetectorProps };