"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { api } from "../../../lib/client/api";

// ---- formatting -----------------------------------------------------------
export function fmtDate(value, withTime = false) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, withTime
    ? { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }
    : { year: "numeric", month: "short", day: "numeric" });
}

export function timeAgo(value) {
  if (!value) return "never";
  const seconds = Math.max(0, (Date.now() - new Date(value).getTime()) / 1000);
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`;
  return `${Math.floor(seconds / 86400)} d ago`;
}

const STATUS_TONE = {
  active: "good", approved: "good", suspended: "bad", rejected: "bad", pending: "warn",
  vacant: "info", "under-renovation": "warn", "temporarily-closed": "warn",
  admin: "bad", shopkeeper: "info", visitor: "",
};
export function Badge({ children, tone }) {
  const t = tone ?? STATUS_TONE[String(children)] ?? "";
  return <span className={`badge${t ? ` badge-${t}` : ""}`}>{String(children).replace(/-/g, " ")}</span>;
}

export function Stars({ value }) {
  const full = Math.round(value);
  return (
    <span className="stars" aria-label={`${value} out of 5`}>
      {"★".repeat(full)}<span className="off">{"★".repeat(5 - full)}</span>
    </span>
  );
}

export function StarInput({ value, onChange }) {
  return (
    <div className="star-input" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? "s" : ""}`}
          className={n <= value ? "on" : ""} onClick={() => onChange(n)}>★</button>
      ))}
    </div>
  );
}

export function Stat({ label, value, note, href, alert }) {
  const body = (<><small>{label}</small><strong>{value}</strong>{note && <em>{note}</em>}</>);
  const cls = `stat${alert ? " is-alert" : ""}`;
  return href ? <a className={cls} href={href}>{body}</a> : <div className={cls}>{body}</div>;
}

export const Empty = ({ title, children }) => (
  <div className="empty"><strong>{title}</strong>{children && <span>{children}</span>}</div>
);

export function Pager({ page, size, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / size));
  return (
    <div className="pager">
      <span>{total} result{total === 1 ? "" : "s"} · page {page} of {pages}</span>
      <div>
        <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
        <button className="btn btn-ghost btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
      </div>
    </div>
  );
}

export function Field({ label, error, hint, children, htmlFor }) {
  return (
    <div className={`field${error ? " has-error" : ""}`}>
      {label && <label htmlFor={htmlFor}>{label}</label>}
      {children}
      {error ? <p className="field-error" role="alert">{error}</p> : hint ? <p className="field-hint">{hint}</p> : null}
    </div>
  );
}

export function Button({ loading, children, className = "btn-primary", ...props }) {
  return (
    <button className={`btn ${className}`} disabled={loading || props.disabled} {...props}>
      {loading && <span className="spinner" aria-hidden="true" />}{children}
    </button>
  );
}

// ---- toasts ----------------------------------------------------------------
const ToastContext = createContext(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((text, type = "ok") => {
    const id = Math.random();
    setToasts((list) => [...list, { id, text, type }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 4200);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((t) => <div key={t.id} className={`toast ${t.type}`}>{t.text}</div>)}
      </div>
    </ToastContext.Provider>
  );
}

// ---- modal -----------------------------------------------------------------
export function Modal({ open, title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog ref={ref} className="modal" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      {open && (
        <div className="modal-body">
          <div className="modal-head">
            <h2>{title}</h2>
            <button className="modal-close" type="button" aria-label="Close" onClick={onClose}>×</button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

// Promise-style confirmation: const ok = await confirm({...})
export function useConfirm() {
  const [state, setState] = useState(null);
  const confirm = useCallback((options) => new Promise((resolve) => setState({ ...options, resolve })), []);
  const close = (value) => { state?.resolve(value); setState(null); };
  const dialog = (
    <Modal open={Boolean(state)} title={state?.title || "Are you sure?"} onClose={() => close(false)}>
      <p style={{ margin: "0 0 18px", color: "var(--soft)", lineHeight: 1.5 }}>{state?.message}</p>
      <div className="modal-actions">
        <Button className="btn-ghost" onClick={() => close(false)}>Cancel</Button>
        <Button className={state?.danger ? "btn-danger" : "btn-primary"} onClick={() => close(true)}>{state?.confirmLabel || "Confirm"}</Button>
      </div>
    </Modal>
  );
  return [confirm, dialog];
}

// ---- data loading ----------------------------------------------------------
export function useFetch(url) {
  const [state, setState] = useState({ data: null, error: "", loading: true });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true, error: "" }));
    api(url)
      .then((data) => live && setState({ data, error: "", loading: false }))
      .catch((error) => live && setState({ data: null, error: error.message, loading: false }));
    return () => { live = false; };
  }, [url, tick]);
  return { ...state, reload: () => setTick((n) => n + 1) };
}

// Wrap an async action with a toast on success/failure.
export function useAction() {
  const toast = useToast();
  return useCallback(async (fn, success) => {
    try {
      const result = await fn();
      if (success) toast(success);
      return result ?? true;
    } catch (error) {
      toast(error.message, "error");
      return false;
    }
  }, [toast]);
}

export function Loading({ error }) {
  return error
    ? <div className="alert alert-error" role="alert">{error}</div>
    : <div className="loading-line">Loading…</div>;
}
