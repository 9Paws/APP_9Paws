import Constants from 'expo-constants';
import packageJson from '../../package.json';

export const APP_VERSION: string =
  packageJson.version ||
  Constants.expoConfig?.version ||
  Constants.nativeAppVersion ||
  '';
