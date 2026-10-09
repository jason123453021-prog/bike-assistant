import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // R54：`tests/jest/**` 已扁平化遷移到 `tests/` 並改用 vitest，故不再排除。
    exclude: [...configDefaults.exclude, ".tmp/**"],
  },
});
