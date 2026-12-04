import { useState } from "react";
import { call, setToken, type Account } from "./api";

export function Login({ onDone }: { onDone: (a: Account) => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await call<{ token: string; account: Account }>(`/${mode}`, "POST", { name, pin });
      setToken(r.token);
      onDone(r.account);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="center">
      <form className="card login" onSubmit={submit}>
        <h1>Heroes of Azeroth</h1>
        <p className="muted">{mode === "login" ? "Sign in to your account." : "Make an account for this campaign. The first account becomes the DM."}</p>
        <label>Name<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="username" required /></label>
        <label>PIN (4–8 digits)
          <input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} inputMode="numeric" type="password" autoComplete="current-password" minLength={4} maxLength={8} required />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy}>{mode === "login" ? "Sign in" : "Create account"}</button>
        <button type="button" className="link" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}>
          {mode === "login" ? "New here? Create an account" : "Have an account? Sign in"}
        </button>
        <a href="#/rules" className="link small">📖 Read the rules</a>
      </form>
    </div>
  );
}
