import { useState } from "react";
const API = import.meta.env.VITE_SIMPLE_CHECKOUT_BASE || "http://127.0.0.1:3001";

export default function QuickCheckout() {
  const [pid, setPid] = useState("");
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState("");

  const onStart = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("Starting bot…");
    const qs = url ? `url=${encodeURIComponent(url)}` : `pid=${encodeURIComponent(pid)}`;
    const r = await fetch(`${API}/checkout?${qs}`);
    const text = await r.text();
    if (!r.ok) return setStatus(`Failed: ${text}`);
    setStatus(`OK: ${text}`);
  };

  const cls = "border rounded p-2 w-full";
  return (
    <form className="grid gap-3 max-w-xl" onSubmit={onStart}>
      <input className={cls} placeholder="Product URL (or leave blank to use Product ID)" value={url} onChange={(e)=>setUrl(e.target.value)} />
      <input className={cls} placeholder="Product ID (if no URL)" value={pid} onChange={(e)=>setPid(e.target.value)} />
      <button className="rounded bg-black text-white px-4 py-2">Start Checkout</button>
      <div className="text-sm opacity-70 whitespace-pre-wrap">{status}</div>
    </form>
  );
}