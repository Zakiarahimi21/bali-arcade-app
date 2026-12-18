"use client";

import { useState } from "react";
import { Field } from "../dashboard/ui";

export function StrengthMeter({ score }) {
  return (
    <div className="strength" data-score={score} aria-hidden="true">
      <span /><span /><span /><span />
    </div>
  );
}

export default function PasswordField({ id, label, value, onChange, error, autoComplete, hint, children }) {
  const [show, setShow] = useState(false);
  return (
    <Field label={label} htmlFor={id} error={error} hint={hint}>
      <div className="password-wrap">
        <input id={id} name={id} type={show ? "text" : "password"} value={value} autoComplete={autoComplete}
          onChange={(e) => onChange(e.target.value)} maxLength={128} required
          aria-invalid={Boolean(error)} />
        <button type="button" className="password-toggle" onClick={() => setShow((v) => !v)}
          aria-label={show ? "Hide password" : "Show password"}>{show ? "Hide" : "Show"}</button>
      </div>
      {children}
    </Field>
  );
}
