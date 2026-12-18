"use client";

import { useState } from "react";
import { api } from "../../../lib/client/api";
import { Badge, Button, Empty, Field, Loading, Modal, useAction, useConfirm, useFetch } from "../../components/dashboard/ui";
import { PageTitle } from "../../components/dashboard/DashShell";

const today = () => new Date().toISOString().slice(0, 10);

function PromoForm({ promo, stores, onClose, onSaved }) {
  const [form, setForm] = useState(promo ?? { storeId: stores[0]?.id, title: "", description: "", discountLabel: "", startsOn: today(), endsOn: "", isActive: true });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function save(e) {
    e.preventDefault();
    setBusy(true); setErrors({});
    const body = { title: form.title, description: form.description, discountLabel: form.discountLabel, startsOn: form.startsOn, endsOn: form.endsOn, isActive: form.isActive };
    try {
      if (promo) await api(`/api/shop/promotions/${promo.id}`, { method: "PUT", body });
      else await api("/api/shop/promotions", { method: "POST", body: { ...body, storeId: Number(form.storeId) } });
      onSaved();
    } catch (error) { setErrors({ ...(error.fields || {}), _: error.message }); setBusy(false); }
  }

  return (
    <form onSubmit={save} noValidate>
      {errors._ && !Object.keys(errors).some((k) => k !== "_") && <div className="alert alert-error" role="alert">{errors._}</div>}
      {!promo && stores.length > 1 && (
        <Field label="Shop" htmlFor="p-store"><select id="p-store" value={form.storeId} onChange={set("storeId")}>{stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
      )}
      <Field label="Title" htmlFor="p-title" error={errors.title}><input id="p-title" value={form.title} onChange={set("title")} maxLength={100} placeholder="e.g. Winter sale" required /></Field>
      <Field label="Discount label (optional)" htmlFor="p-disc" error={errors.discountLabel}><input id="p-disc" value={form.discountLabel} onChange={set("discountLabel")} maxLength={40} placeholder="e.g. 20% off" /></Field>
      <Field label="Details" htmlFor="p-desc" error={errors.description}><textarea id="p-desc" value={form.description} onChange={set("description")} maxLength={500} style={{ minHeight: 76 }} /></Field>
      <div className="field-row">
        <Field label="Starts" htmlFor="p-start" error={errors.startsOn}><input id="p-start" type="date" value={form.startsOn} onChange={set("startsOn")} required /></Field>
        <Field label="Ends (optional)" htmlFor="p-end" error={errors.endsOn}><input id="p-end" type="date" value={form.endsOn} min={form.startsOn} onChange={set("endsOn")} /></Field>
      </div>
      <label className="check"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} /><span>Show this promotion to visitors</span></label>
      <div className="modal-actions">
        <Button className="btn-ghost" type="button" onClick={onClose}>Cancel</Button>
        <Button type="submit" loading={busy}>{promo ? "Save changes" : "Create promotion"}</Button>
      </div>
    </form>
  );
}

export default function PromotionsPage() {
  const promos = useFetch("/api/shop/promotions");
  const shops = useFetch("/api/shop/overview");
  const [editing, setEditing] = useState(null); // null | "new" | promo
  const run = useAction();
  const [confirm, confirmDialog] = useConfirm();

  if ((promos.loading && !promos.data) || (shops.loading && !shops.data)) return <><PageTitle title="Promotions" /><Loading /></>;
  if (promos.error || shops.error) return <><PageTitle title="Promotions" /><Loading error={promos.error || shops.error} /></>;
  const stores = shops.data.stores;

  async function toggle(p) {
    if (await run(() => api(`/api/shop/promotions/${p.id}`, { method: "PUT", body: { title: p.title, description: p.description, discountLabel: p.discountLabel, startsOn: p.startsOn, endsOn: p.endsOn, isActive: !p.isActive } }), p.isActive ? "Promotion hidden" : "Promotion published")) promos.reload();
  }
  async function remove(p) {
    if (!(await confirm({ title: "Delete promotion?", message: `“${p.title}” will be removed permanently.`, confirmLabel: "Delete", danger: true }))) return;
    if (await run(() => api(`/api/shop/promotions/${p.id}`, { method: "DELETE" }), "Promotion deleted")) promos.reload();
  }

  return (
    <>
      <PageTitle title="Promotions">Offers appear on your shop&apos;s details panel while they are live.</PageTitle>
      {!stores.length ? <div className="card"><Empty title="No shop assigned yet">You can create promotions once a shop is assigned to you.</Empty></div> : (
        <>
          <div className="toolbar"><Button onClick={() => setEditing("new")}>New promotion</Button></div>
          <section className="card">
            {promos.data.promotions.length ? promos.data.promotions.map((p) => (
              <div className="promo-row" key={p.id}>
                <div>
                  <h3>{p.title} {p.discountLabel && <Badge tone="warn">{p.discountLabel}</Badge>}</h3>
                  <p>{p.storeName} · {p.startsOn}{p.endsOn ? ` → ${p.endsOn}` : " → no end date"}</p>
                  {p.description && <p style={{ color: "var(--black)" }}>{p.description}</p>}
                  <Badge tone={p.live ? "good" : ""}>{p.live ? "Live" : p.isActive ? "Scheduled / ended" : "Hidden"}</Badge>
                </div>
                <div className="row-actions" style={{ alignContent: "flex-start" }}>
                  <button className="btn btn-ghost btn-sm" onClick={() => toggle(p)}>{p.isActive ? "Hide" : "Publish"}</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => setEditing(p)}>Edit</button>
                  <button className="btn btn-danger btn-sm" onClick={() => remove(p)}>Delete</button>
                </div>
              </div>
            )) : <Empty title="No promotions yet">Create a sale or special offer to attract visitors.</Empty>}
          </section>
        </>
      )}
      <Modal open={Boolean(editing)} title={editing === "new" ? "New promotion" : "Edit promotion"} onClose={() => setEditing(null)}>
        {editing && <PromoForm promo={editing === "new" ? null : editing} stores={stores} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); promos.reload(); }} />}
      </Modal>
      {confirmDialog}
    </>
  );
}
