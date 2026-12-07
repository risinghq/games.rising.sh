import {
  currentAccount,
  signIn,
  signOut,
  signUp,
  type Account,
  type Fetcher,
  type Outcome,
} from "@rising/account";
import { useEffect, useState } from "preact/hooks";

type Mode = "sign-in" | "sign-up";

const COPY: Record<Mode, { title: string; submit: string; switchTo: string }> =
  {
    "sign-in": {
      title: "Sign in",
      submit: "Sign in",
      switchTo: "Create an account",
    },
    "sign-up": {
      title: "Create an account",
      submit: "Create account",
      switchTo: "I already have an account",
    },
  };

function SignedIn(props: { account: Account; onSignOut: () => void }) {
  return (
    <section>
      <h1>{props.account.name}</h1>
      <p class="muted">Signed in as {props.account.email}</p>
      <button type="button" onClick={props.onSignOut}>
        Sign out
      </button>
    </section>
  );
}

function Credentials(props: {
  mode: Mode;
  message: string;
  busy: boolean;
  onSubmit: (form: FormData) => void;
  onSwitch: () => void;
}) {
  const copy = COPY[props.mode];
  return (
    <section>
      <h1>{copy.title}</h1>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          props.onSubmit(new FormData(event.currentTarget));
        }}
      >
        {props.mode === "sign-up" && (
          <label>
            Name
            <input name="name" type="text" autocomplete="name" required />
          </label>
        )}
        <label>
          Email
          <input name="email" type="email" autocomplete="email" required />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            autocomplete={
              props.mode === "sign-up" ? "new-password" : "current-password"
            }
            required
          />
        </label>
        {props.message && <p role="alert">{props.message}</p>}
        <button type="submit" disabled={props.busy}>
          {copy.submit}
        </button>
      </form>
      <button type="button" class="link" onClick={props.onSwitch}>
        {copy.switchTo}
      </button>
    </section>
  );
}

function field(form: FormData, name: string): string {
  return String(form.get(name) ?? "");
}

export function App(props: { fetcher?: Fetcher }) {
  const { fetcher } = props;
  // undefined: asking the Worker who this is.
  const [account, setAccount] = useState<Account | null | undefined>(undefined);
  const [mode, setMode] = useState<Mode>("sign-in");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void currentAccount(fetcher).then(setAccount);
  }, [fetcher]);

  async function submit(form: FormData) {
    setBusy(true);
    setMessage("");
    const email = field(form, "email");
    const password = field(form, "password");
    const result: Outcome =
      mode === "sign-up"
        ? await signUp({ name: field(form, "name"), email, password }, fetcher)
        : await signIn({ email, password }, fetcher);
    setBusy(false);
    if (result.ok) setAccount(result.account);
    else setMessage(result.message);
  }

  if (account === undefined) return <p class="muted">Loading…</p>;
  if (account)
    return (
      <SignedIn
        account={account}
        onSignOut={() =>
          void signOut(fetcher).then(() => {
            setMode("sign-in");
            setAccount(null);
          })
        }
      />
    );
  return (
    <Credentials
      mode={mode}
      message={message}
      busy={busy}
      onSubmit={(form) => void submit(form)}
      onSwitch={() => {
        setMessage("");
        setMode(mode === "sign-in" ? "sign-up" : "sign-in");
      }}
    />
  );
}
