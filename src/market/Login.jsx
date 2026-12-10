import { useState } from "react";
import Icon from "./Icon.jsx";
import { api } from "./format.js";

export function Brand() {
  return <div className="brand"><span className="brand-icon"><Icon name="brand" size={23} /></span>
    <span className="wordmark">AXIOM<small>MARKET DESK</small></span></div>;
}

export default function Login({ setup, complete, recheck }) {
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const username = String(values.get("username") ?? "").trim();
    const password = String(values.get("password") ?? "");
    if (setup && password !== values.get("confirm")) {
      setError("Passwords do not match.");
      return;
    }
    setWorking(true);
    setError("");
    try {
      const session = await api(`/api/auth/${setup ? "setup" : "login"}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, password }),
      });
      complete(session);
    } catch (error) {
      setError(error.message);
      if (error.status === 409) recheck();
    } finally {
      setWorking(false);
    }
  }

  return (
    <main className="access-page">
      <section className="access-card" aria-labelledby="access-title">
        <Brand />
        <h1 id="access-title">{setup ? "Create your login" : "Sign in"}</h1>
        <p>{setup ? "Set the account that opens this dashboard on this PC." : "Enter your Axiom login to open Market Desk."}</p>
        <form className="access-form" onSubmit={submit}>
          <label>Username<input name="username" autoComplete="username" autoCapitalize="none"
            pattern="[A-Za-z0-9_.\-]{3,32}" minLength={3} maxLength={32} placeholder="Your username" required /></label>
          <label>Password<input name="password" type="password" autoComplete={setup ? "new-password" : "current-password"}
            minLength={setup ? 12 : 1} maxLength={128} placeholder={setup ? "At least 12 characters" : "Your password"} required /></label>
          {setup && <label>Confirm password<input name="confirm" type="password" autoComplete="new-password"
            minLength={12} maxLength={128} placeholder="Enter the same password" required /></label>}
          {error && <p className="error-text" role="alert">{error}</p>}
          <button type="submit" className="button primary" disabled={working}>
            {working ? "Checking…" : setup ? "Create login" : "Sign in"}<Icon name="arrow" size={16} />
          </button>
        </form>
      </section>
    </main>
  );
}
