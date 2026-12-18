"use client";

import { useState } from "react";
import { api } from "../../../lib/client/api";
import { Badge, Button, Empty, Field, Loading, Modal, Pager, fmtDate, useAction, useFetch } from "../../components/dashboard/ui";
import { PageTitle } from "../../components/dashboard/DashShell";

export default function ClaimsPage() {
  const [status, setStatus] = useState("pending");
  const [page, setPage] = useState(1);
  const size = 10;
  const { data, error, loading, reload } = useFetch(`/api/admin/claims?status=${status}&page=${page}&size=${size}`);
  const run = useAction();
  const [decision, setDecision] = useState(null); // { claim, kind }
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    const ok = await run(
      () => api(`/api/admin/claims/${decision.claim.id}`, { method: "PATCH", body: { decision: decision.kind, note } }),
      decision.kind === "approve" ? "Shop assigned to the applicant" : "Claim rejected",
    );
    setBusy(false);
    if (ok) { setDecision(null); setNote(""); reload(); }
  }

  return (
    <>
      <PageTitle title="Shop claims">Shopkeepers must be approved before they can manage a shop.</PageTitle>
      <div className="tabs" role="tablist">
        {["pending", "approved", "rejected"].map((s) => (
          <button key={s} role="tab" aria-selected={status === s} onClick={() => { setStatus(s); setPage(1); }} style={{ textTransform: "capitalize" }}>{s}</button>
        ))}
      </div>

      {loading && !data ? <Loading error={error} /> : error ? <Loading error={error} /> : !data.claims.length ? <div className="card"><Empty title={`No ${status} claims`} /></div> : (
        <>
          {data.claims.map((c) => (
            <section className="card" key={c.id}>
              <div className="card-head">
                <div><h2>{c.store.name} <span className="mono" style={{ color: "var(--soft)" }}>({c.store.storeId})</span></h2>
                  <p className="card-sub">Requested {fmtDate(c.createdAt, true)}</p></div>
                <Badge>{c.status}</Badge>
              </div>
              <div className="field-row" style={{ fontSize: 13.5, lineHeight: 1.6 }}>
                <div><strong>{c.applicant.name}</strong><br />{c.applicant.email}<br />{c.applicant.phone || "No phone given"}</div>
                <div><span style={{ color: "var(--soft)" }}>Business</span><br /><strong>{c.applicant.businessName || "—"}</strong>
                  {c.message && <><br /><span style={{ color: "var(--soft)" }}>Note: </span>{c.message}</>}</div>
              </div>
              {c.status === "pending" ? (
                <div className="row-actions" style={{ marginTop: 16 }}>
                  {c.store.alreadyOwned && <span className="alert alert-warn" style={{ margin: 0 }}>This shop already has an owner.</span>}
                  <button className="btn btn-ghost btn-sm" onClick={() => setDecision({ claim: c, kind: "reject" })}>Reject</button>
                  <button className="btn btn-primary btn-sm" disabled={c.store.alreadyOwned} onClick={() => setDecision({ claim: c, kind: "approve" })}>Approve</button>
                </div>
              ) : (
                <p className="card-sub" style={{ marginTop: 12 }}>Reviewed {fmtDate(c.reviewedAt)}{c.reviewer ? ` by ${c.reviewer}` : ""}{c.reviewNote ? ` — “${c.reviewNote}”` : ""}</p>
              )}
            </section>
          ))}
          <Pager page={page} size={size} total={data.total} onPage={setPage} />
        </>
      )}

      <Modal open={Boolean(decision)} title={decision?.kind === "approve" ? "Approve claim" : "Reject claim"} onClose={() => setDecision(null)}>
        <p style={{ margin: "0 0 14px", color: "var(--soft)", lineHeight: 1.5 }}>
          {decision?.kind === "approve"
            ? `${decision?.claim.applicant.name} will become the manager of ${decision?.claim.store.name}. Other pending claims for this shop are closed.`
            : `${decision?.claim.applicant.name} will be told the claim was not approved.`}
        </p>
        <Field label="Note (optional, visible to the applicant)" htmlFor="note">
          <textarea id="note" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} style={{ minHeight: 70 }} />
        </Field>
        <div className="modal-actions">
          <Button className="btn-ghost" onClick={() => setDecision(null)}>Cancel</Button>
          <Button className={decision?.kind === "approve" ? "btn-primary" : "btn-danger"} loading={busy} onClick={submit}>
            {decision?.kind === "approve" ? "Approve" : "Reject"}
          </Button>
        </div>
      </Modal>
    </>
  );
}
