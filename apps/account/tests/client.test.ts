import { currentAccount, signIn, signOut, signUp } from "@rising/account";
import { describe, expect, it } from "vitest";
import { browserFetcher, freshDatabase, workerOver } from "./support.ts";

const ADA = {
  name: "Ada",
  email: "ada@example.com",
  password: "correct horse",
};

describe("the account client against the Worker", () => {
  it("knows nobody until a player signs up, then knows them until they sign out", async () => {
    const fetcher = browserFetcher(workerOver(freshDatabase()).call);
    expect(await currentAccount(fetcher)).toBeNull();

    const up = await signUp(ADA, fetcher);
    expect(up).toMatchObject({
      ok: true,
      account: { name: "Ada", email: ADA.email },
    });
    expect(await currentAccount(fetcher)).toMatchObject({ email: ADA.email });

    await signOut(fetcher);
    expect(await currentAccount(fetcher)).toBeNull();
  });

  it("signs a returning player in and says why a wrong password failed", async () => {
    const worker = workerOver(freshDatabase());
    await signUp(ADA, browserFetcher(worker.call));

    const elsewhere = browserFetcher(worker.call);
    const bad = await signIn(
      { email: ADA.email, password: "wrong horse" },
      elsewhere,
    );
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.message).toMatch(/password/i);
    expect(await currentAccount(elsewhere)).toBeNull();

    expect((await signIn(ADA, elsewhere)).ok).toBe(true);
    expect(await currentAccount(elsewhere)).toMatchObject({ name: "Ada" });
  });

  it("reports an unreachable Worker as a failure, not a throw", async () => {
    const down = async () => {
      throw new Error("offline");
    };
    expect(await currentAccount(down)).toBeNull();
    expect(
      await signIn({ email: ADA.email, password: ADA.password }, down),
    ).toEqual({
      ok: false,
      message: "Could not reach the server.",
    });
  });
});
