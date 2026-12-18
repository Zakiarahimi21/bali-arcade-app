"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { api } from "../../../lib/client/api";
import { checkPassword } from "../../../lib/auth/policy.mjs";
import PasswordField, { StrengthMeter } from "../auth/PasswordField";
import { Badge, Button, Empty, Field, Loading, fmtDate, timeAgo, useAction, useFetch } from "./ui";
import { PageTitle } from "./DashShell";

function Profile({ user }) {
  const [form, setForm] = useState({ fullName: user.fullName, phone: user.phone || "", businessName: user.businessName || "" });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const run = useAction();
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function save(e) {
    e.preventDefault();
    setBusy(true); setErrors({});
    try { await api("/api/auth/profile", { method: "PATCH", body: form }); await run(async () => {}, "Profile updated"); }
    catch (error) { setErrors(error.fields || {}); await run(async () => { throw error; }); }
    setBusy(false);
  }

  return (
    <section className="card">
      <div className="card-head"><div><h2>Profile</h2><p className="card-sub">Signed in as {user.email} <Badge>{user.role}</Badge></p></div></div>
      <form onSubmit={save} noValidate>
        <div className="field-row">
          <Field label="Full name" htmlFor="a-name" error={errors.fullName}><input id="a-name" value={form.fullName} onChange={set("fullName")} maxLength={80} required /></Field>
          <Field label="Phone" htmlFor="a-phone" error={errors.phone}><input id="a-phone" type="tel" value={form.phone} onChange={set("phone")} maxLength={20} /></Field>
        </div>
        {user.role === "shopkeeper" && <Field label="Business name" htmlFor="a-biz" error={errors.businessName}><input id="a-biz" value={form.businessName} onChange={set("businessName")} maxLength={120} /></Field>}
        <Button type="submit" loading={busy}>Save profile</Button>
      </form>
    </section>
  );
}

function Password({ user }) {
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const run = useAction();
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const strength = useMemo(() => checkPassword(form.next, { email: user.email, name: user.fullName }), [form.next, user]);

  async function save(e) {
    e.preventDefault();
    setErrors({});
    if (!strength.ok) return setErrors({ newPassword: strength.errors[0] });
    if (form.next !== form.confirm) return setErrors({ confirm: "Passwords do not match." });
    setBusy(true);
    try {
      await api("/api/auth/change-password", { method: "POST", body: { currentPassword: form.current, newPassword: form.next } });
      setForm({ current: "", next: "", confirm: "" });
      await run(async () => {}, "Password changed. Other devices were signed out.");
    } catch (error) { setErrors(error.fields || { currentPassword: error.message }); }
    setBusy(false);
  }

  return (
    <section className="card">
      <div className="card-head"><div><h2>Change password</h2><p className="card-sub">Changing your password signs you out of all other devices.</p></div></div>
      <form onSubmit={save} noValidate style={{ maxWidth: 440 }}>
        <PasswordField id="current" label="Current password" value={form.current} onChange={set("current")} autoComplete="current-password" error={errors.currentPassword} />
        <PasswordField id="new" label="New password" value={form.next} onChange={set("next")} autoComplete="new-password" error={errors.newPassword}>
          {form.next && <><StrengthMeter score={strength.score} />{!strength.ok && !errors.newPassword && <p className="field-hint">{strength.errors[0]}</p>}</>}
        </PasswordField>
        <PasswordField id="confirm-new" label="Confirm new password" value={form.confirm} onChange={set("confirm")} autoComplete="new-password" error={errors.confirm} />
        <Button type="submit" loading={busy}>Update password</Button>
      </form>
    </section>
  );
}

function Sessions() {
  const { data, error, loading, reload } = useFetch("/api/auth/sessions");
  const run = useAction();
  const others = data?.sessions.filter((s) => !s.current).length || 0;

  async function revoke() {
    if (await run(() => api("/api/auth/sessions", { method: "DELETE" }), "Signed out of other devices")) reload();
  }
  return (
    <section className="card">
      <div className="card-head">
        <div><h2>Where you&apos;re signed in</h2><p className="card-sub">If you do not recognise a device, sign out of the others and change your password.</p></div>
        <button className="btn btn-ghost btn-sm" disabled={!others} onClick={revoke}>Sign out other devices</button>
      </div>
      {loading && !data ? <Loading error={error} /> : data?.sessions.map((s) => (
        <div className="promo-row" key={s.id}>
          <div><h3>{s.userAgent ? s.userAgent.slice(0, 70) : "Unknown device"} {s.current && <Badge tone="good">This device</Badge>}</h3>
            <p>Started {fmtDate(s.createdAt, true)} · active {timeAgo(s.lastSeenAt)}{s.ip ? ` · ${s.ip}` : ""}</p></div>
        </div>
      ))}
    </section>
  );
}

function Favorites() {
  const { data, error, loading } = useFetch("/api/favorites");
  return (
    <section className="card">
      <div className="card-head"><h2>Saved shops</h2></div>
      {loading && !data ? <Loading error={error} /> : !data?.favorites.length ? <Empty title="No saved shops yet">Open a shop on the <Link href="/" style={{ textDecoration: "underline" }}>map</Link> and choose “Save”.</Empty> : data.favorites.map((f) => (
        <div className="promo-row" key={f.storeId}><div><h3>{f.name}</h3><p>{f.storeId} · {f.floor} · {f.category}</p></div><Badge>{f.status}</Badge></div>
      ))}
    </section>
  );
}

export default function AccountPanel({ user }) {
  return (
    <>
      <PageTitle title="Profile & security">Manage your details and keep your account safe.</PageTitle>
      <Profile user={user} />
      <Password user={user} />
      <Sessions />
      {user.role !== "admin" && <Favorites />}
    </>
  );
}
