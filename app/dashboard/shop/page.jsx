"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "../../../lib/client/api";
import { Button, Empty, Field, Loading, useAction, useFetch } from "../../components/dashboard/ui";
import { PageTitle } from "../../components/dashboard/DashShell";

function TagInput({ id, value, onChange, placeholder }) {
  const [text, setText] = useState("");
  function commit() {
    const clean = text.trim().replace(/,$/, "").trim();
    if (clean && !value.includes(clean) && value.length < 30) onChange([...value, clean.slice(0, 40)]);
    setText("");
  }
  return (
    <div className="tag-input">
      {value.map((tag) => (
        <span className="tag" key={tag}>{tag}<button type="button" aria-label={`Remove ${tag}`} onClick={() => onChange(value.filter((t) => t !== tag))}>×</button></span>
      ))}
      <input id={id} value={text} placeholder={value.length ? "" : placeholder} maxLength={40}
        onChange={(e) => setText(e.target.value)} onBlur={commit}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); commit(); } else if (e.key === "Backspace" && !text && value.length) onChange(value.slice(0, -1)); }} />
    </div>
  );
}

// Shrink the chosen photo in the browser so it stays well under the 300 KB limit.
function resizeImage(file) {
  return new Promise((resolve, reject) => {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return reject(new Error("Use a PNG, JPEG or WebP image."));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 800 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      let quality = 0.85, out = canvas.toDataURL("image/jpeg", quality);
      while (out.length > 300_000 && quality > 0.4) { quality -= 0.1; out = canvas.toDataURL("image/jpeg", quality); }
      out.length > 400_000 ? reject(new Error("Image is too large. Try a smaller photo.")) : resolve(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("That image could not be read.")); };
    img.src = url;
  });
}

function ShopForm({ shop, onSaved }) {
  const [form, setForm] = useState(shop);
  const [imageChanged, setImageChanged] = useState(false);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const run = useAction();
  useEffect(() => { setForm(shop); setImageChanged(false); setErrors({}); }, [shop]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function pick(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try { setForm((f) => ({ ...f, image: null })); const image = await resizeImage(file); setForm((f) => ({ ...f, image })); setImageChanged(true); }
    catch (err) { setErrors({ image: err.message }); setForm((f) => ({ ...f, image: shop.image })); }
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true); setErrors({});
    const body = {
      name: form.name, category: form.category, status: form.status, description: form.description, hours: form.hours,
      contactPhone: form.contactPhone, contactEmail: form.contactEmail, website: form.website, products: form.products, brands: form.brands,
    };
    if (imageChanged || form.image === null && shop.image) body.image = form.image;
    try {
      await api(`/api/shop/stores/${shop.id}`, { method: "PUT", body });
      await run(async () => {}, "Shop page saved");
      onSaved();
    } catch (error) {
      setErrors(error.fields || {});
      await run(async () => { throw error; });
    }
    setBusy(false);
  }

  return (
    <form onSubmit={save} noValidate>
      <section className="card">
        <div className="card-head"><div><h2>Basic information</h2><p className="card-sub">Unit {shop.storeId} · {shop.floor}</p></div></div>
        <div className="field-row">
          <Field label="Shop name" htmlFor="name" error={errors.name}><input id="name" value={form.name} onChange={set("name")} maxLength={100} required /></Field>
          <Field label="Category" htmlFor="category" error={errors.category}><input id="category" value={form.category} onChange={set("category")} maxLength={50} required /></Field>
        </div>
        <Field label="Trading status" htmlFor="status" error={errors.status} hint="Temporarily closed shops are marked as closed on the map page.">
          <select id="status" value={["active", "temporarily-closed"].includes(form.status) ? form.status : "active"} onChange={set("status")}>
            <option value="active">Open</option><option value="temporarily-closed">Temporarily closed</option>
          </select>
        </Field>
        <Field label="About your shop" htmlFor="description" error={errors.description}>
          <textarea id="description" value={form.description} onChange={set("description")} maxLength={1500} placeholder="What do you sell? What makes your shop special?" />
        </Field>
        <div className="field">
          <span className="field-label">Shop photo</span>
          <div className="image-field">
            <div className="image-preview">{form.image ? <img src={form.image} alt="Shop preview" /> : "No photo"}</div>
            <div style={{ display: "grid", gap: 8 }}>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={pick} aria-label="Upload shop photo" />
              {form.image && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setForm((f) => ({ ...f, image: null })); setImageChanged(true); if (fileRef.current) fileRef.current.value = ""; }}>Remove photo</button>}
              {errors.image && <p className="field-error" role="alert">{errors.image}</p>}
            </div>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-head"><h2>Contact &amp; hours</h2></div>
        <Field label="Opening hours" htmlFor="hours" error={errors.hours}><input id="hours" value={form.hours} onChange={set("hours")} maxLength={100} placeholder="e.g. Sat–Thu 10:00–21:00" /></Field>
        <div className="field-row">
          <Field label="Phone" htmlFor="phone" error={errors.contactPhone}><input id="phone" type="tel" value={form.contactPhone} onChange={set("contactPhone")} maxLength={20} /></Field>
          <Field label="Email" htmlFor="email" error={errors.contactEmail}><input id="email" type="email" value={form.contactEmail} onChange={set("contactEmail")} maxLength={100} /></Field>
        </div>
        <Field label="Website" htmlFor="website" error={errors.website}><input id="website" type="url" value={form.website} onChange={set("website")} maxLength={200} placeholder="https://" /></Field>
      </section>

      <section className="card">
        <div className="card-head"><h2>Products &amp; brands</h2></div>
        <Field label="Products" htmlFor="products" hint="Press Enter or comma after each item." error={errors.products}>
          <TagInput id="products" value={form.products} onChange={(products) => setForm((f) => ({ ...f, products }))} placeholder="e.g. Sneakers" />
        </Field>
        <Field label="Brands" htmlFor="brands" error={errors.brands}>
          <TagInput id="brands" value={form.brands} onChange={(brands) => setForm((f) => ({ ...f, brands }))} placeholder="e.g. Nike" />
        </Field>
      </section>

      <div className="row-actions"><Button type="submit" loading={busy}>Save changes</Button></div>
    </form>
  );
}

export default function MyShopPage() {
  const { data, error, loading, reload } = useFetch("/api/shop/stores");
  const [selected, setSelected] = useState(0);

  if (loading && !data) return <><PageTitle title="My shop" /><Loading error={error} /></>;
  if (error) return <><PageTitle title="My shop" /><Loading error={error} /></>;
  if (!data.stores.length) return <><PageTitle title="My shop" /><div className="card"><Empty title="No shop assigned yet">Once the administrator approves your claim, your shop appears here.</Empty></div></>;
  const shop = data.stores[Math.min(selected, data.stores.length - 1)];

  return (
    <>
      <PageTitle title="My shop">This is what visitors see when they select your shop on the map.</PageTitle>
      {data.stores.length > 1 && (
        <div className="tabs" role="tablist">
          {data.stores.map((s, i) => <button key={s.id} role="tab" aria-selected={i === selected} onClick={() => setSelected(i)}>{s.name}</button>)}
        </div>
      )}
      <ShopForm key={shop.id} shop={shop} onSaved={reload} />
    </>
  );
}
