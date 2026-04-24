import { describe, expect, it } from "vitest";
import { Ok, Err, isOk, isErr, map, unwrap } from "@/lib/result";

describe("Result", () => {
  it("Ok constructs an ok variant", () => {
    const r = Ok(42);
    expect(r.ok).toBe(true);
    expect(isOk(r)).toBe(true);
    expect(isErr(r)).toBe(false);
    if (r.ok) expect(r.value).toBe(42);
  });

  it("Err constructs an err variant", () => {
    const r = Err("nope");
    expect(r.ok).toBe(false);
    expect(isErr(r)).toBe(true);
    if (!r.ok) expect(r.error).toBe("nope");
  });

  it("map transforms Ok values", () => {
    expect(map(Ok(2), (x) => x * 3)).toEqual({ ok: true, value: 6 });
  });

  it("map passes through Err unchanged", () => {
    expect(map(Err("bad"), (x: number) => x * 3)).toEqual({ ok: false, error: "bad" });
  });

  it("unwrap returns value or throws", () => {
    expect(unwrap(Ok("hello"))).toBe("hello");
    expect(() => unwrap(Err("oops"))).toThrowError("oops");
  });
});
