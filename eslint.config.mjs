// https://docs.expo.dev/guides/using-eslint/
import { defineConfig } from "eslint/config";
import expoConfig from "eslint-config-expo/flat.js";
import globals from "globals";

export default defineConfig([
  expoConfig,
  {
    // R54：`.tmp/` 為建置產物與一次性腳本目錄（不上版控），不納入 lint；
    // `.expo-export-web/` 為 `expo export --platform web` 產物，同樣排除。
    ignores: [
      "dist/*",
      ".tmp/**",
      "android/**",
      "docs/**",
      ".expo-export-web/**",
      ".expo/**",
    ],
  },
  {
    // R54：CommonJS 工具腳本（`scripts/*.cjs`）需要 Node 全域變數（`__dirname` 等）。
    files: ["**/*.cjs"],
    languageOptions: {
      globals: { ...globals.node },
    },
  },
  {
    rules: {
      // 本專案未啟用 React Compiler。SDK 57 新增的編譯器專屬資料流推斷規則
      // 會把既有、已測試的 GPS 計時器與 Animated mutable-ref state machine 視為錯誤；
      // 仍保留 Expo、TypeScript 與 react-hooks 的其餘正確性規則。
      "react-hooks/immutability": "off",
      "react-hooks/purity": "off",
      "react-hooks/refs": "off",
      "react-hooks/preserve-manual-memoization": "off",
      "react-hooks/set-state-in-effect": "off",
    },
  },
]);
