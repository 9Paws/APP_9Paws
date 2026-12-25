const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

const EXTRA_BLOCK_PATTERNS = [
  /[\\/]docs[\\/].*/,
  /[\\/]android[\\/].*/,
  /[\\/]ios[\\/].*/,
  /[\\/]\.github[\\/].*/,
  /[\\/]\.agents[\\/].*/,
  /[\\/]\.claude[\\/].*/,
  /[\\/]dist-analyze[\\/].*/,
  /[\\/]demo-[^\\/]*\.json$/,
];

const existingBlockList = config.resolver?.blockList;
const mergedBlockList = Array.isArray(existingBlockList)
  ? [...existingBlockList, ...EXTRA_BLOCK_PATTERNS]
  : existingBlockList instanceof RegExp
    ? [existingBlockList, ...EXTRA_BLOCK_PATTERNS]
    : EXTRA_BLOCK_PATTERNS;

config.resolver = {
  ...config.resolver,
  blockList: mergedBlockList,
};

config.transformer = {
  ...config.transformer,
  minifierConfig: {
    compress: {
      drop_console: true,
      drop_debugger: true,
      dead_code: true,
      unused: true,
      collapse_vars: true,
      reduce_vars: true,
      booleans_as_integers: true,
      pure_getters: true,
      toplevel: true,
      passes: 3,
    },
    output: {
      comments: false,
      ascii_only: true,
    },
  },
  getTransformOptions: async () => ({
    transform: {
      experimentalImportSupport: false,
      inlineRequires: true,
    },
  }),
};

module.exports = withNativeWind(config, { input: "./src/global.css" });
