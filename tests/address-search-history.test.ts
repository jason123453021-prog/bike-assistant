import { describe, expect, it } from "vitest";
import { formatNavigationDataFreshness } from "../lib/address-search-history";

describe("address search history", () => {
  it("describes routing data freshness without promising real-time road closures", () => {
    expect(formatNavigationDataFreshness(null)).toContain("重新請求道路資料");
    expect(formatNavigationDataFreshness(Date.now())).toContain("剛向線上服務");
  });
});
