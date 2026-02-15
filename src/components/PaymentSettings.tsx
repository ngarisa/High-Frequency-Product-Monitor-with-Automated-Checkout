import { useState, useEffect } from "react";

const API = import.meta.env.VITE_SIMPLE_CHECKOUT_BASE || "http://127.0.0.1:3001";

export default function PaymentSettings() {
  const [form, setForm] = useState({
    first_name: "", last_name: "", email: "", phone: "",
    address: "", city: "", zip: "",
    cardholder_name: "", card_number: "", cvv: "", expiry: "",
  });
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);

  // Load existing payment settings on mount
  useEffect(() => {
    const loadSettings = async () => {
      try {
        setStatus("Loading settings...");
        const r = await fetch(`${API}/settings/payment`);
        if (r.ok) {
          const data = await r.json();
          setForm({
            first_name: data.first_name || "",
            last_name: data.last_name || "",
            email: data.email || "",
            phone: data.phone || "",
            address: data.address || "",
            city: data.city || "",
            zip: data.zip || "",
            cardholder_name: data.cardholder_name || "",
            card_number: data.card_number || "", // Will be masked (****1234)
            cvv: data.cvv || "", // Will be masked (***)
            expiry: data.expiry || "",
          });
          setStatus("Settings loaded");
        } else {
          setStatus("No existing settings found");
        }
      } catch (error) {
        console.error("Error loading settings:", error);
        setStatus("Error loading settings - using defaults");
      } finally {
        setLoading(false);
      }
    };
    
    loadSettings();
  }, []);

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("Saving…");
    
    try {
      const r = await fetch(`${API}/settings/payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      
      const data = await r.json();
      
      if (r.ok && data.status === "success") {
        setStatus(`✅ Saved successfully! Card: ${data.masked_card}`);
        
        // Mask the card number in the form
        if (form.card_number && form.card_number.length >= 4) {
          setForm(f => ({ ...f, card_number: `****${form.card_number.slice(-4)}` }));
        }
        if (form.cvv) {
          setForm(f => ({ ...f, cvv: "***" }));
        }
      } else {
        setStatus(`❌ Failed: ${data.message || 'Unknown error'}`);
      }
    } catch (error) {
      console.error("Save error:", error);
      setStatus(`❌ Network error: ${error}`);
    }
  };

  const cls = "border rounded p-2 w-full";
  
  if (loading) {
    return <div className="text-sm opacity-70">Loading payment settings...</div>;
  }

  return (
    <form className="grid gap-3 max-w-xl" onSubmit={onSave}>
      <div className="grid grid-cols-2 gap-2">
        <input className={cls} name="first_name" placeholder="First name" value={form.first_name} onChange={onChange} required />
        <input className={cls} name="last_name" placeholder="Last name" value={form.last_name} onChange={onChange} required />
      </div>
      <input className={cls} name="email" type="email" placeholder="Email" value={form.email} onChange={onChange} required />
      <input className={cls} name="phone" placeholder="Phone (optional)" value={form.phone} onChange={onChange} />
      <input className={cls} name="address" placeholder="Address" value={form.address} onChange={onChange} required />
      <div className="grid grid-cols-2 gap-2">
        <input className={cls} name="city" placeholder="City" value={form.city} onChange={onChange} required />
        <input className={cls} name="zip" placeholder="ZIP" value={form.zip} onChange={onChange} required />
      </div>
      <input className={cls} name="cardholder_name" placeholder="Name on card" value={form.cardholder_name} onChange={onChange} required />
      <div className="grid grid-cols-2 gap-2">
        <input className={cls} name="card_number" placeholder="Card number" value={form.card_number} onChange={onChange} required />
        <input className={cls} name="expiry" placeholder="MM/YY" value={form.expiry} onChange={onChange} required />
      </div>
      <input className={cls} name="cvv" placeholder="CVV" value={form.cvv} onChange={onChange} required />
      <button type="submit" className="rounded bg-black text-white px-4 py-2 hover:bg-gray-800">
        Save Payment Info
      </button>
      <div className="text-sm opacity-70 whitespace-pre-wrap">{status}</div>
    </form>
  );
}