"use client";

import { useState } from "react";
import { api } from "../../../lib/client/api";
import { Badge, Button, Empty, Field, Loading, Modal, Pager, useAction, useFetch } from "../../components/dashboard/ui";
import { PageTitle } from "../../components/dashboard/DashShell";

const STATUSES = ["active", "vacant", "under-renovation", "temporarily-closed"];

function EditStore({ store, onClose, onSaved }) {
  const owners = useFetch("/api/admin/users?role=shopkeeper&status=active&size=100");
  const [form, setForm] = useState({ name: store.name, category: store.category || "", status: store.status, ownerId: store.owner?.id ?? "" });
  const [busy, setBusy] = useState(false);
  const run = useAction();

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    const body = { name: form.name, category: form.category, status: form.status };
    if (store.type === "shop") body.ownerId = form.ownerId === "" ? null : Number(form.ownerId);
    const ok = await run(() => api(`/api/admin/stores/${store.id}`, { method: "PATCH", body }), "Store updated");
    setBusy(false);
    if (ok) onSaved();
  }
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <form onSubmit={save}>
      <Field label="Name" htmlFor="s-name"><input id="s-name" value={form.name} onChange={set("name")} maxLength={100} required /></Field>
      <div className="field-row">
        <Field label="Category" htmlFor="s-cat"><input id="s-cat" value={form.category} onChange={set("category")} maxLength={50} required /></Field>
        <Field label="Status" htmlFor="s-status">
          <select id="s-status" value={form.status} onChange={set("status")}>
            {[...new Set([...STATUSES, store.status])].map((s) => <option key={s} value={s}>{s.replace(/-/g, " ")}</option>)}
          </select>
        </Field>
      </div>
      {store.type === "shop" && (
        <Field label="Owner" htmlFor="s-owner" hint="Only active shopkeeper accounts can own a shop.">
          <select id="s-owner" value={form.ownerId} onChange={set("ownerId")}>
            <option value="">No owner</option>
            {store.owner && !owners.data?.users?.some((u) => u.id === store.owner.id) && <option value={store.owner.id}>{store.owner.name}</option>}
            {owners.data?.users?.map((u) => <option key={u.id} value={u.id}>{u.fullName} ({u.email})</option>)}
          </select>
        </Field>
      )}
      <div className="modal-actions">
        <Button className="btn-ghost" type="button" onClick={onClose}>Cancel</Button>
        <Button type="submit" loading={busy}>Save changes</Button>
      </div>
    </form>
  );
}

export default function StoresPage() {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [owner, setOwner] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const size = 20;
  const { data, error, loading, reload } = useFetch(`/api/admin/stores?page=${page}&size=${size}&q=${encodeURIComponent(query)}&type=${type}&status=${status}&owner=${owner}`);
  const filter = (setter) => (e) => { setter(e.target.value); setPage(1); };

  return (
    <>
      <PageTitle title="Stores">Edit any shop or facility and assign shop owners.</PageTitle>
      <form className="toolbar" onSubmit={(e) => { e.preventDefault(); setQuery(q.trim()); setPage(1); }}>
        <input className="input search" type="search" placeholder="Search name, unit or category…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search stores" />
        <select className="input" value={type} onChange={filter(setType)} aria-label="Type"><option value="">Shops &amp; facilities</option><option value="shop">Shops</option><option value="facility">Facilities</option></select>
        <select className="input" value={status} onChange={filter(setStatus)} aria-label="Status"><option value="">Any status</option>{STATUSES.map((s) => <option key={s} value={s}>{s.replace(/-/g, " ")}</option>)}</select>
        <select className="input" value={owner} onChange={filter(setOwner)} aria-label="Owner"><option value="">Any owner</option><option value="assigned">Has owner</option><option value="none">No owner</option></select>
        <button className="btn btn-primary" type="submit">Search</button>
      </form>

      {loading && !data ? <Loading error={error} /> : error ? <Loading error={error} /> : !data.stores.length ? <div className="card"><Empty title="No stores match" /></div> : (
        <>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Space</th><th>Type</th><th>Status</th><th>Owner</th><th>Rating</th><th /></tr></thead>
              <tbody>
                {data.stores.map((s) => (
                  <tr key={s.id}>
                    <td><span className="cell-main">{s.name}</span><span className="cell-sub">{s.storeId} · {s.category} · {s.floor}</span></td>
                    <td style={{ textTransform: "capitalize" }}>{s.type}</td>
                    <td><Badge>{s.status}</Badge></td>
                    <td>{s.type !== "shop" ? "—" : s.owner ? <><span className="cell-main">{s.owner.name}</span><span className="cell-sub">{s.owner.email}</span></> : <span style={{ color: "var(--soft)" }}>Unassigned</span>}</td>
                    <td>{s.rating === null ? "—" : `${s.rating} (${s.reviewCount})`}</td>
                    <td><div className="row-actions"><button className="btn btn-ghost btn-sm" onClick={() => setEditing(s)}>Edit</button></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={page} size={size} total={data.total} onPage={setPage} />
        </>
      )}

      <Modal open={Boolean(editing)} title={`Edit ${editing?.name || ""}`} onClose={() => setEditing(null)}>
        {editing && <EditStore store={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      </Modal>
    </>
  );
}
