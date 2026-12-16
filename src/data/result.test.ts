import { describe, expect, it } from "vitest";
import { fail, ok, parse, request } from "./result";
import { z } from "./zod";

const answer = <D>(data: D, error: { message: string } | null = null, status = 200) =>
  Promise.resolve({ data, error, status });

describe("request", () => {
  it("reads the data of a successful answer", async () => {
    expect(
      await request(
        () => answer(2),
        (n) => ok(n * 3),
      ),
    ).toEqual(ok(6));
  });

  it("is a network failure when the request throws, or never reached the server", async () => {
    expect(await request(() => Promise.reject(new Error("timeout")), ok)).toEqual(fail("network"));
    expect(await request(() => answer(null, { message: "TypeError" }, 0), ok)).toEqual(
      fail("network"),
    );
  });

  it("translates the messages the SQL functions raise, and nothing else", async () => {
    const raised = { family_full: "full" } as const;
    expect(await request(() => answer(null, { message: "family_full" }, 400), ok, raised)).toEqual(
      fail("full"),
    );
    expect(await request(() => answer(null, { message: "boom" }, 400), ok, raised)).toEqual(
      fail("unknown"),
    );
    // Not one of the object's own keys.
    expect(await request(() => answer(null, { message: "toString" }, 400), ok, raised)).toEqual(
      fail("unknown"),
    );
  });
});

describe("parse", () => {
  it("keeps data of the expected shape, and fails on any other", () => {
    const schema = z.object({ id: z.number() });
    expect(parse(schema, { id: 1 })).toEqual(ok({ id: 1 }));
    expect(parse(schema, { id: "1" })).toEqual(fail("unknown"));
  });
});
