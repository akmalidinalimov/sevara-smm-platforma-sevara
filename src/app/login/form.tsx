"use client";
import { useActionState } from "react";
import { login } from "../actions";

export default function LoginForm() {
  const [state, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="card">
      <div className="brandmark" style={{ marginBottom: 4 }}>
        <span className="mono">SS</span>
        <div>
          <b>Sevara Shuhratbekovna SMM agentligi</b>
          <div className="muted small">AI SMM Studio</div>
        </div>
      </div>
      <div className="field">
        <label htmlFor="login">Login</label>
        <input className="input" id="login" name="login" autoComplete="username" required />
      </div>
      <div className="field">
        <label htmlFor="password">Parol</label>
        <input className="input" id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      {state?.error && <div className="err">{state.error}</div>}
      <button className="btn" disabled={pending}>{pending ? "Kirilmoqda…" : "Kirish"}</button>
      <div className="muted small">Login va parolni administrator beradi.</div>
    </form>
  );
}
