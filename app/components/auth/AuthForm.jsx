"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api } from "../../../lib/client/api";
import { checkPassword } from "../../../lib/auth/policy.mjs";
import { Button, Field } from "../dashboard/ui";
import PasswordField, { StrengthMeter } from "./PasswordField";

const EMPTY = { fullName: "", email: "", password: "", confirm: "", phone: "", businessName: "", storeId: "", message: "", company: "" };

export default function AuthForm({ next, initialTab }) {
  const [tab, setTab] = useState(initialTab);
  const [role, setRole] = useState("visitor");
  const [form, setForm] = useState(EMPTY);
  const [agree, setAgree] = useState(false);
  const [stores, setStores] = useState([]);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: typeof value === "string" ? value : value.target.value }));
  const signup = tab === "signup";
  const strength = useMemo(() => checkPassword(form.password, { email: form.email, name: form.fullName }), [form.password, form.email, form.fullName]);

  // Shops that nobody has claimed yet, for the shopkeeper form.
  useEffect(() => {
    if (!signup || role !== "shopkeeper" || stores.length) return;
    api("/api/auth/available-stores").then((d) => setStores(d.stores)).catch(() => {});
  }, [signup, role, stores.length]);

  function switchTab(value) {
    setTab(value); setErrors({}); setMessage("");
  }

  async function submit(event) {
    event.preventDefault();
    setErrors({}); setMessage("");

    if (signup) {
      const local = {};
      if (!strength.ok) local.password = strength.errors[0];
      if (form.password !== form.confirm) local.confirm = "Passwords do not match.";
      if (!agree) local.agree = "Please accept the terms to continue.";
      if (Object.keys(local).length) return setErrors(local);
    }

    setBusy(true);
    try {
      const body = signup
        ? { role, fullName: form.fullName, email: form.email, password: form.password, phone: form.phone,
            businessName: role === "shopkeeper" ? form.businessName : undefined,
            storeId: role === "shopkeeper" && form.storeId ? Number(form.storeId) : undefined,
            message: role === "shopkeeper" ? form.message : undefined, company: form.company }
        : { email: form.email, password: form.password, next };
      const result = await api(signup ? "/api/auth/signup" : "/api/auth/login", { method: "POST", body });
      // Full page load so the server renders with the new session cookie.
      window.location.assign(result.redirect || "/");
    } catch (error) {
      setErrors(error.fields || {});
      setMessage(error.message);
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <aside className="auth-aside">
        <Link className="auth-brand" href="/"><span aria-hidden="true">●</span><span>BALI - ARCADE</span></Link>
        <div style={{ position: "relative", zIndex: 1 }}>
          <h2>Find your way around the mall.</h2>
          <p>Browse the indoor map, discover shops and offers, and keep your own shop up to date.</p>
          <ul className="auth-points">
            <li><b>1</b><span><strong>Visitors</strong> save favourite shops and leave reviews.</span></li>
            <li><b>2</b><span><strong>Shopkeepers</strong> manage their shop page, promotions and customer reviews.</span></li>
            <li><b>3</b><span><strong>Administrators</strong> sign in with accounts created by the mall team.</span></li>
          </ul>
        </div>
        <div className="auth-secure"><span aria-hidden="true">🔒</span>Encrypted passwords · protected sessions · activity monitoring</div>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <h1>{signup ? "Create your account" : "Welcome back"}</h1>
          <p className="auth-sub">{signup ? "Join BALI - ARCADE as a visitor or a shopkeeper." : "Sign in to continue to BALI - ARCADE."}</p>

          <div className="auth-tabs" role="tablist" aria-label="Sign in or create account">
            <button role="tab" type="button" aria-selected={!signup} onClick={() => switchTab("signin")}>Sign in</button>
            <button role="tab" type="button" aria-selected={signup} onClick={() => switchTab("signup")}>Create account</button>
          </div>

          {message && <div className="alert alert-error" role="alert">{message}</div>}

          <form onSubmit={submit} noValidate>
            {signup && (
              <>
                <div className="role-switch" role="group" aria-label="Account type">
                  <button type="button" className="role-option" aria-pressed={role === "visitor"} onClick={() => setRole("visitor")}>
                    <strong>Visitor</strong><span>Explore, save favourites and review shops</span>
                  </button>
                  <button type="button" className="role-option" aria-pressed={role === "shopkeeper"} onClick={() => setRole("shopkeeper")}>
                    <strong>Shopkeeper</strong><span>Manage your shop in the mall</span>
                  </button>
                </div>
                <Field label="Full name" htmlFor="fullName" error={errors.fullName}>
                  <input id="fullName" value={form.fullName} onChange={set("fullName")} autoComplete="name" maxLength={80} required />
                </Field>
              </>
            )}

            <Field label="Email" htmlFor="email" error={errors.email}>
              <input id="email" type="email" value={form.email} onChange={set("email")} autoComplete="email" maxLength={100} required />
            </Field>

            {signup && role === "shopkeeper" && (
              <>
                <Field label="Business name" htmlFor="businessName" error={errors.businessName}>
                  <input id="businessName" value={form.businessName} onChange={set("businessName")} maxLength={120} required />
                </Field>
                <Field label="Your shop unit" htmlFor="storeId" error={errors.storeId}
                  hint="The mall administrator confirms your claim before you get access to the shop.">
                  <select id="storeId" value={form.storeId} onChange={set("storeId")} required>
                    <option value="">Select your shop…</option>
                    {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </Field>
                <Field label="Note to the administrator (optional)" htmlFor="message" error={errors.message}>
                  <input id="message" value={form.message} onChange={set("message")} maxLength={300} />
                </Field>
              </>
            )}

            {signup && (
              <Field label="Phone (optional)" htmlFor="phone" error={errors.phone}>
                <input id="phone" type="tel" value={form.phone} onChange={set("phone")} autoComplete="tel" maxLength={20} />
              </Field>
            )}

            <PasswordField id="password" label="Password" value={form.password} onChange={set("password")}
              autoComplete={signup ? "new-password" : "current-password"} error={errors.password}
              hint={signup && !form.password ? "At least 12 characters. A short phrase works well." : undefined}>
              {signup && form.password && (
                <>
                  <StrengthMeter score={strength.score} />
                  {!strength.ok && !errors.password && <p className="field-hint">{strength.errors[0]}</p>}
                </>
              )}
            </PasswordField>

            {signup && (
              <>
                <PasswordField id="confirm" label="Confirm password" value={form.confirm} onChange={set("confirm")}
                  autoComplete="new-password" error={errors.confirm} />
                {/* Honeypot: hidden from people, tempting for bots. */}
                <div className="hp" aria-hidden="true">
                  <label>Company<input tabIndex={-1} autoComplete="off" value={form.company} onChange={set("company")} /></label>
                </div>
                <label className="check">
                  <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                  <span>I agree to use my account responsibly and to the mall&apos;s terms of use.</span>
                </label>
                {errors.agree && <p className="field-error" role="alert" style={{ marginTop: -8, marginBottom: 12 }}>{errors.agree}</p>}
              </>
            )}

            <Button className="btn-primary btn-block" type="submit" loading={busy}>
              {signup ? "Create account" : "Sign in"}
            </Button>
          </form>

          <p className="auth-foot">
            {signup ? "Already have an account? " : "New here? "}
            <button className="link-button" type="button" onClick={() => switchTab(signup ? "signin" : "signup")}>
              {signup ? "Sign in" : "Create an account"}
            </button>
            <br /><br />
            <Link href="/">← Back to the map</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
