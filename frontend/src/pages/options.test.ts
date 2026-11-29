import { describe, expect, it } from "vitest";

import { readHideHandoff } from "./options";

describe("readHideHandoff", () => {
  it.each(["password", "public_key"] as const)("reads a %s hand-off", (method) => {
    expect(readHideHandoff({ method })).toEqual({ method });
  });

  it.each([null, undefined, "public_key", {}, { method: "telepathy" }])("ignores %j", (state) => {
    expect(readHideHandoff(state)).toBeNull();
  });
});
