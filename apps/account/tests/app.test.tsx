// @vitest-environment happy-dom
import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../ui/App.tsx";
import { browserFetcher, freshDatabase, workerOver } from "./support.ts";

let root: HTMLElement | undefined;

afterEach(() => {
  if (root) render(null, root);
  root?.remove();
});

function open() {
  const fetcher = browserFetcher(workerOver(freshDatabase()).call);
  root = document.body.appendChild(document.createElement("div"));
  render(<App fetcher={fetcher} />, root);
  return root;
}

async function until(done: () => boolean) {
  for (let i = 0; i < 200 && !done(); i++)
    await new Promise((r) => setTimeout(r, 10));
  expect(done()).toBe(true);
}

const text = (el: Element) => el.textContent ?? "";
const button = (el: HTMLElement, name: string) =>
  [...el.querySelectorAll("button")].find((b) => text(b).includes(name));

function fill(el: HTMLElement, values: Record<string, string>) {
  for (const [name, value] of Object.entries(values))
    el.querySelector<HTMLInputElement>(`input[name=${name}]`)!.value = value;
}

function submit(el: HTMLElement) {
  el.querySelector("form")!.dispatchEvent(
    new Event("submit", { bubbles: true, cancelable: true }),
  );
}

const ADA = {
  name: "Ada",
  email: "ada@example.com",
  password: "correct horse",
};

async function createAdaThenSignOut(page: HTMLElement) {
  await until(() => button(page, "Create an account") !== undefined);
  button(page, "Create an account")!.click();
  await until(() => text(page).includes("Name"));
  fill(page, ADA);
  submit(page);
  await until(() => text(page).includes("Signed in as ada@example.com"));
  button(page, "Sign out")!.click();
  await until(() => button(page, "Sign in") !== undefined);
}

describe("the account page", () => {
  it("lets a visitor create an account, sign out and sign back in", async () => {
    const page = open();
    await createAdaThenSignOut(page);

    fill(page, { email: ADA.email, password: ADA.password });
    submit(page);
    await until(() => text(page).includes("Signed in as ada@example.com"));
    expect(text(page)).toContain("Ada");
  });

  it("shows the reason when the password is wrong", async () => {
    const page = open();
    await createAdaThenSignOut(page);

    fill(page, { email: ADA.email, password: "wrong horse" });
    submit(page);
    await until(() => page.querySelector("[role=alert]") !== null);
    expect(text(page.querySelector("[role=alert]")!)).toMatch(/password/i);
    expect(text(page)).not.toContain("Signed in as");
  });
});
