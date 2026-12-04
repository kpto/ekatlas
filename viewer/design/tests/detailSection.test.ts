import { describe, expect, it } from "vitest";

import {
  consumeDetailSection,
  requestDetailSection,
} from "../detail/view/detailSection";

describe("detail section carry", () => {
  it("hands the requested section to the next document once", () => {
    requestDetailSection("constitution");
    expect(consumeDetailSection()).toBe("constitution");
    // Taken once: the next document does not reopen on a stale section.
    expect(consumeDetailSection()).toBeNull();
  });

  it("clears a pending section when a navigation carries none", () => {
    requestDetailSection("meaning");
    requestDetailSection(undefined);
    expect(consumeDetailSection()).toBeNull();
  });
});
