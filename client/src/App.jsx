import React, { useEffect, useMemo, useState } from "react";

// Dev: client on 5173, server on 8080
// Prod (single Azure App Service): same origin => ""
const API_BASE = import.meta.env.DEV ? "http://localhost:8080" : "";

function money(n) {
  return `$${Number(n || 0).toFixed(2)}`;
}

export default function App() {
  const [menu, setMenu] = useState([]);
  const [loadingMenu, setLoadingMenu] = useState(true);

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    homeAddress: "",
    deliveryAddress: "",
    notes: ""
  });

  const [qtyById, setQtyById] = useState({});
  const [status, setStatus] = useState({ state: "idle", msg: "" });

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/menu`);
        if (!res.ok) throw new Error("Failed to load menu");
        const data = await res.json();
        const menuData = data.menu || [];
        setMenu(menuData);

        const init = {};
        menuData.forEach((m) => (init[m.id] = 0));
        setQtyById(init);
      } catch (e) {
        setStatus({ state: "error", msg: "Failed to load menu. Start backend first." });
      } finally {
        setLoadingMenu(false);
      }
    })();
  }, []);

  const computed = useMemo(() => {
    const items = [];
    let total = 0;
    for (const m of menu) {
      const qty = Number(qtyById[m.id] || 0);
      if (qty > 0) {
        const lineTotal = m.price * qty;
        total += lineTotal;
        items.push({ id: m.id, name: m.name, price: m.price, qty, lineTotal });
      }
    }
    return { items, total: Number(total.toFixed(2)) };
  }, [menu, qtyById]);

  function updateForm(e) {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
  }

  function updateQty(id, value) {
    const qty = Math.max(0, Math.min(200, Number(value || 0)));
    setQtyById((q) => ({ ...q, [id]: qty }));
  }

  async function submitOrder(e) {
    e.preventDefault();
    setStatus({ state: "submitting", msg: "Submitting..." });

    if (computed.items.length === 0) {
      setStatus({ state: "error", msg: "Please select at least one food item." });
      return;
    }

    const payload = {
      ...form,
      items: computed.items.map((it) => ({ id: it.id, qty: it.qty })),
      clientTotal: computed.total
    };

    try {
      const res = await fetch(`${API_BASE}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setStatus({ state: "error", msg: data?.error || "Order failed. Please try again." });
        return;
      }

      setStatus({ state: "success", msg: `Submitted! Server total: $${Number(data.total).toFixed(2)}` });

      // Reset
      setForm({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        homeAddress: "",
        deliveryAddress: "",
        notes: ""
      });
      setQtyById((prev) => {
        const next = { ...prev };
        Object.keys(next).forEach((k) => (next[k] = 0));
        return next;
      });
    } catch {
      setStatus({ state: "error", msg: "Network error. Is the backend running?" });
    }
  }

  return (
    <div style={{ fontFamily: "system-ui", maxWidth: 980, margin: "24px auto", padding: 16 }}>
      <h1 style={{ marginBottom: 6 }}>Restaurant Catering Order Form</h1>
      <p style={{ marginTop: 0, color: "#555" }}>
        Fill in details, select items, total auto-calculates, then submit.
      </p>

      <form onSubmit={submitOrder} style={{ display: "grid", gap: 12 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <Field label="First Name" name="firstName" value={form.firstName} onChange={updateForm} required />
          <Field label="Last Name" name="lastName" value={form.lastName} onChange={updateForm} required />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <Field label="Email" name="email" type="email" value={form.email} onChange={updateForm} required />
          <Field label="Phone" name="phone" value={form.phone} onChange={updateForm} required />
        </div>

        <Field label="Home Address" name="homeAddress" value={form.homeAddress} onChange={updateForm} required />
        <Field
          label="Food Delivery Address"
          name="deliveryAddress"
          value={form.deliveryAddress}
          onChange={updateForm}
          required
        />

        <div style={{ border: "1px solid #ddd", borderRadius: 10, padding: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <h2 style={{ margin: 0, fontSize: 18 }}>Selected Food Items</h2>
            <div style={{ fontWeight: 800 }}>Total: {money(computed.total)}</div>
          </div>

          {loadingMenu ? (
            <p>Loading menu…</p>
          ) : (
            <div style={{ display: "grid", gap: 10, marginTop: 10 }}>
              {menu.map((m) => (
                <div
                  key={m.id}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 140px 120px",
                    gap: 10,
                    alignItems: "center",
                    padding: 10,
                    borderRadius: 8,
                    border: "1px solid #eee"
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 650 }}>{m.name}</div>
                    <div style={{ color: "#555" }}>{money(m.price)}</div>
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: 12, color: "#666" }}>Quantity</label>
                    <input
                      type="number"
                      min="0"
                      max="200"
                      value={qtyById[m.id] ?? 0}
                      onChange={(e) => updateQty(m.id, e.target.value)}
                      style={{ width: "100%", padding: 8 }}
                    />
                  </div>

                  <div style={{ textAlign: "right", fontWeight: 650 }}>
                    {money((qtyById[m.id] || 0) * m.price)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <label style={{ display: "block", fontSize: 13, fontWeight: 650 }}>Notes (optional)</label>
          <textarea
            name="notes"
            value={form.notes}
            onChange={updateForm}
            rows={3}
            style={{ width: "100%", padding: 10 }}
            placeholder="Allergies, preferred delivery time, etc."
          />
        </div>

        <button
          type="submit"
          disabled={status.state === "submitting"}
          style={{
            padding: "12px 14px",
            borderRadius: 10,
            border: "1px solid #111",
            background: "#111",
            color: "#fff",
            fontWeight: 800,
            cursor: "pointer"
          }}
        >
          {status.state === "submitting" ? "Submitting..." : "Submit Order"}
        </button>

        {status.state !== "idle" && (
          <div
            style={{
              padding: 12,
              borderRadius: 10,
              border: "1px solid #ddd",
              background:
                status.state === "success" ? "#f2fff4" : status.state === "error" ? "#fff2f2" : "#f7f7f7"
            }}
          >
            {status.msg}
          </div>
        )}
      </form>
    </div>
  );
}

function Field({ label, ...props }) {
  return (
    <div>
      <label style={{ display: "block", fontSize: 13, fontWeight: 650 }}>{label}</label>
      <input {...props} style={{ width: "100%", padding: 10 }} />
    </div>
  );
}
