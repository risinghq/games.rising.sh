// The Worker sets its session cookie on a Response, which happy-dom hides, so
// the test runs under node and borrows only a document from happy-dom.
import { mountAccountChip, signUp } from "@rising/account";
import { Window } from "happy-dom";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { browserFetcher, freshDatabase, workerOver } from "./support.ts";

let host: HTMLElement | undefined;
beforeAll(() => {
  Object.assign(globalThis, { document: new Window().document });
});
afterEach(() => host?.remove());

async function until(done: () => boolean) {
  for (let i = 0; i < 200 && !done(); i++)
    await new Promise((r) => setTimeout(r, 10));
  expect(done()).toBe(true);
}

const link = () => host?.shadowRoot?.querySelector("a");

describe("the account chip on a game screen", () => {
  it("offers sign-in to a visitor and names a signed-in player", async () => {
    const worker = workerOver(freshDatabase());
    const visitor = browserFetcher(worker.call);
    host = mountAccountChip({ fetcher: visitor });
    await new Promise((r) => setTimeout(r, 50));
    expect(link()?.textContent).toBe("Sign in");
    expect(link()?.getAttribute("href")).toBe("/account");
    host.remove();

    await signUp(
      { name: "Ada", email: "ada@example.com", password: "correct horse" },
      visitor,
    );
    host = mountAccountChip({ fetcher: visitor });
    await until(() => link()?.textContent === "Ada");
  });
});
