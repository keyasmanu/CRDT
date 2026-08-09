import fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as GS from "../src/g-set.js";
import { checkMergeLaws } from "./laws.js";

const arbState = fc
  .array(fc.string(), { maxLength: 12 })
  .map((xs): GS.GSetState<string> => new Set(xs));

describe("G-Set", () => {
  it("unions on merge", () => {
    const a = GS.add(GS.add(GS.empty<string>(), "x"), "y");
    const b = GS.add(GS.empty<string>(), "z");
    expect([...GS.merge(a, b)].sort()).toEqual(["x", "y", "z"]);
  });

  it("satisfies the merge laws", () => {
    checkMergeLaws(arbState, GS.merge, (s) => JSON.stringify([...s].sort()));
  });
});
