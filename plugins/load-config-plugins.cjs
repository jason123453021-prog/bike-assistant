const { createRequire } = require("node:module");

/**
 * 以 pnpm 安裝時，`@expo/config-plugins` 可能只存在於 `.pnpm` 虛擬商店而未被提升到
 * 專案根目錄的 `node_modules`，此時 config plugin 內直接 `require("@expo/config-plugins")`
 * 會得到 MODULE_NOT_FOUND，導致 `expo prebuild` 失敗。
 * 這裡改以 `expo` 套件自身的實際位置解析，讓 config plugin 在任何安裝配置下都能載入。
 */
function loadConfigPlugins() {
  try {
    return require("@expo/config-plugins");
  } catch (error) {
    if (error && error.code !== "MODULE_NOT_FOUND") throw error;
    const expoRequire = createRequire(require.resolve("expo/package.json"));
    return expoRequire("@expo/config-plugins");
  }
}

module.exports = { loadConfigPlugins };
