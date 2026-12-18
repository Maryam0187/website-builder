"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function MessageUsForm({
  businessType = "",
  businessLabel = "",
  sampleName = "",
  onChangeType,
}) {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    email: "",
    websiteName: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [registeredEmail, setRegisteredEmail] = useState("");

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (key === "email") setRegisteredEmail("");
  }

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setRegisteredEmail("");
    try {
      const res = await fetch("/api/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, businessType }),
      });
      const data = await res.json();
      if (res.status === 409 || data.code === "already_registered") {
        setRegisteredEmail(data.email || form.email);
        return;
      }
      if (!res.ok) throw new Error(data.error || "Failed");
      const params = new URLSearchParams({
        email: data.email || form.email,
      });
      router.push(`/check-email?${params.toString()}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const forgotHref = `/forgot-password?email=${encodeURIComponent(registeredEmail || form.email)}`;
  const loginHref = `/login?email=${encodeURIComponent(registeredEmail || form.email)}`;

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur">
      {businessLabel ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-cyan-300/30 bg-cyan-300/10 px-4 py-3">
          <div>
            <p className="text-[11px] font-bold tracking-[0.14em] text-cyan-200 uppercase">Business type</p>
            <p className="mt-1 font-semibold text-white">{businessLabel}</p>
          </div>
          {onChangeType ? (
            <button
              type="button"
              onClick={onChangeType}
              className="shrink-0 text-sm font-semibold text-cyan-200 hover:underline"
            >
              Change
            </button>
          ) : null}
        </div>
      ) : null}
      <div>
        <label className="mb-1 block text-sm text-blue-100">Your name</label>
        <input
          required
          className="w-full rounded-xl border border-white/15 bg-[#07122a] px-3 py-2.5 text-white"
          value={form.name}
          onChange={(e) => setField("name", e.target.value)}
        />
      </div>
      <div>
        <label className="mb-1 block text-sm text-blue-100">Email</label>
        <input
          type="email"
          required
          className="w-full rounded-xl border border-white/15 bg-[#07122a] px-3 py-2.5 text-white"
          value={form.email}
          onChange={(e) => setField("email", e.target.value)}
          placeholder="We send your temporary login here"
        />
        <p className="mt-1 text-xs text-blue-100/80">
          We email a temporary login. Sign in and choose your own password.
        </p>
      </div>
      <div>
        <label className="mb-1 block text-sm text-blue-100">Website name</label>
        <input
          required
          className="w-full rounded-xl border border-white/15 bg-[#07122a] px-3 py-2.5 text-white"
          value={form.websiteName}
          onChange={(e) => setField("websiteName", e.target.value)}
          placeholder={sampleName || "e.g. Rose Bakery, Ali Clinic"}
        />
      </div>
      {registeredEmail ? (
        <div className="rounded-2xl border border-amber-300/30 bg-amber-400/10 px-4 py-3 text-sm leading-6 text-amber-50">
          <p className="font-semibold text-white">This email is already registered.</p>
          <p className="mt-1">
            <Link href={loginHref} className="font-medium text-cyan-200 underline">
              Sign in
            </Link>
            {" · "}
            <Link href={forgotHref} className="font-medium text-cyan-200 underline">
              Forgot password
            </Link>
          </p>
        </div>
      ) : null}
      {error && <p className="text-sm text-red-300">{error}</p>}
      <button
        type="submit"
        disabled={loading || !businessType}
        className="w-full rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-3 font-semibold text-white disabled:opacity-60"
      >
        {loading ? "Creating your site…" : "Get started"}
      </button>
    </form>
  );
}
