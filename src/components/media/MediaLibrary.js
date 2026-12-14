"use client";

import { useEffect, useState } from "react";

export default function MediaLibrary({ message = "" }) {
  const [library, setLibrary] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(message);
  const [busyId, setBusyId] = useState(null);
  const [buying, setBuying] = useState(false);

  useEffect(() => {
    setNotice(message);
  }, [message]);

  useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        const res = await fetch("/api/media");
        const data = await res.json().catch(() => ({}));
        if (ignore) return;
        if (!res.ok) {
          setError(data.error || "Could not load media");
          return;
        }
        setLibrary(data);
      } catch (err) {
        if (!ignore) setError(err.message || "Could not load media");
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, []);

  async function reload() {
    const res = await fetch("/api/media");
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Could not load media");
    setLibrary(data);
  }

  async function buyPack() {
    setBuying(true);
    setError("");
    try {
      const res = await fetch("/api/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "buy-addon", addonId: "media_pack_25", returnTo: "media" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not start checkout");
      if (data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
        return;
      }
      setNotice(data.message || "Images added.");
      await reload();
    } catch (err) {
      setError(err.message || "Could not start checkout");
    } finally {
      setBuying(false);
    }
  }

  async function remove(id) {
    setBusyId(id);
    setError("");
    try {
      const res = await fetch(`/api/media?id=${id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not delete the image");
      setLibrary(data);
    } catch (err) {
      setError(err.message || "Could not delete the image");
    } finally {
      setBusyId(null);
    }
  }

  const items = library?.items || [];

  return (
    <section id="media" className="rounded-2xl border border-white/10 bg-[#07122a]/70 p-6 md:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold">Media</h1>
          <p className="mt-1 text-sm text-blue-100/80">
            Every image on your account. Highlighted files are already used on a website.
          </p>
        </div>
        <button
          type="button"
          onClick={buyPack}
          disabled={buying || !library}
          className="rounded-full bg-cyan-400 px-4 py-2 text-sm font-semibold text-cyan-950 hover:bg-cyan-300 disabled:opacity-60"
        >
          {buying ? "Opening checkout…" : `Buy ${library?.packSize || 25} more images · $5`}
        </button>
      </div>

      {library ? (
        <p className="mt-6 text-sm text-blue-100">
          {library.usedCount} of {library.allowance} images
          {library.extra ? ` · ${library.extra} from paid packs` : ""}
        </p>
      ) : (
        <p className="mt-6 text-sm text-blue-100">Loading media…</p>
      )}
      {notice ? <p className="mt-3 text-sm text-emerald-200">{notice}</p> : null}
      {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}

      {library && items.length === 0 ? (
        <p className="mt-6 text-sm text-blue-100/80">No images yet. Upload one from the editor.</p>
      ) : null}

      <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <li
            key={item.id}
            className={`overflow-hidden rounded-2xl border bg-[#040b1a] ${
              item.used ? "border-cyan-300/70 ring-2 ring-cyan-300/40" : "border-white/10"
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.url} alt="" className="h-40 w-full object-cover" />
            <div className="space-y-2 p-3">
              {item.used ? (
                <p className="text-sm font-medium text-cyan-200">
                  On {item.sites.map((site) => site.name).join(", ")}
                </p>
              ) : (
                <p className="text-sm text-blue-100/70">Not used on a website</p>
              )}
              <p className="text-xs text-blue-100/50">
                {item.bytes ? `${Math.max(1, Math.round(item.bytes / 1024))} KB` : "Saved earlier"}
              </p>
              {item.used ? null : (
                <button
                  type="button"
                  onClick={() => remove(item.id)}
                  disabled={busyId === item.id}
                  className="text-sm text-red-300 hover:text-red-200 disabled:opacity-60"
                >
                  {busyId === item.id ? "Deleting…" : "Delete"}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
