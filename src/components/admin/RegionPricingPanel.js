"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

const inputClass =
  "w-28 rounded-lg border border-white/15 bg-[#040b1a] px-2 py-1.5 text-sm text-white outline-none focus:border-cyan-400/50";

const PLAN_ORDER = ["starter", "custom", "domain", "free", "pro"];
const PLAN_NAMES = {
  starter: "Starter",
  custom: "Custom",
  domain: "Domain",
  free: "Free",
  pro: "Pro",
};

export default function RegionPricingPanel() {
  const router = useRouter();
  const [configs, setConfigs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchConfigs();
  }, []);

  async function fetchConfigs({ quiet = false } = {}) {
    try {
      if (!quiet) setLoading(true);
      const res = await fetch("/api/admin/pricing");

      if (res.status === 401 || res.status === 403) {
        router.push("/login");
        return;
      }

      if (!res.ok) {
        throw new Error("Failed to fetch pricing");
      }

      const data = await res.json();
      setConfigs(data.configs || []);
    } catch (err) {
      setError(err.message);
    } finally {
      if (!quiet) setLoading(false);
    }
  }

  function startEdit(config) {
    setEditingId(config.id);
    setFormData({
      id: config.id,
      region: "usa",
      planId: config.plan_id,
      currency: "USD",
      firstSiteAmount: (Number(config.first_site_cents) || 0) / 100,
      extraSiteAmount: (Number(config.extra_site_cents) || 0) / 100,
      active: config.active,
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setFormData({});
  }

  async function saveEdit() {
    try {
      setSaving(true);
      const payload = {
        ...formData,
        region: "usa",
        currency: "USD",
        firstSiteCents: Math.round(Number(formData.firstSiteAmount) * 100),
        extraSiteCents: Math.round(Number(formData.extraSiteAmount) * 100),
      };
      const res = await fetch("/api/admin/pricing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.error || "Failed to save");
      }
      if (data.warning) {
        alert(data.warning);
      }

      await fetchConfigs({ quiet: true });
      setEditingId(null);
      setFormData({});
    } catch (err) {
      alert(`Error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  }

  const dollarPlans = configs.filter((config) => {
    const region = String(config.region || "").toLowerCase();
    const currency = String(config.currency || "").toUpperCase();
    return region === "usa" || currency === "USD";
  });
  const seen = new Set();
  const plans = [...dollarPlans]
    .sort((a, b) => {
      const aUsa = String(a.region || "").toLowerCase() === "usa" ? 0 : 1;
      const bUsa = String(b.region || "").toLowerCase() === "usa" ? 0 : 1;
      if (aUsa !== bUsa) return aUsa - bUsa;
      const left = PLAN_ORDER.indexOf(a.plan_id);
      const right = PLAN_ORDER.indexOf(b.plan_id);
      return (left === -1 ? 99 : left) - (right === -1 ? 99 : right);
    })
    .filter((config) => {
      if (seen.has(config.plan_id)) return false;
      seen.add(config.plan_id);
      return true;
    });

  function formatDollars(cents) {
    if (cents == null || cents === "") return "—";
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format((Number(cents) || 0) / 100);
  }

  if (loading) {
    return <p className="text-sm text-blue-100">Loading packages…</p>;
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-400/30 bg-rose-500/10 p-5">
        <p className="text-rose-200">{error}</p>
        <button
          onClick={fetchConfigs}
          className="mt-3 text-sm font-semibold text-cyan-200 underline-offset-2 hover:underline"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold">Packages</h1>
        <p className="mt-2 text-sm text-blue-100">
          Prices are in US dollars. Order is Starter, Custom, Domain, Free, then Pro.
        </p>
      </div>

      <div className="overflow-x-auto rounded-3xl border border-white/10 bg-white/5">
        <table className="min-w-full">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wider text-blue-200/70">
              <th className="px-6 py-3">Plan</th>
              <th className="px-6 py-3">Price (USD)</th>
              <th className="px-6 py-3">Status</th>
              <th className="px-6 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {plans.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-6 py-6 text-sm text-blue-100">
                  No dollar packages yet.
                </td>
              </tr>
            ) : null}
            {plans.map((config) => {
              const isEditing = editingId === config.id;
              return (
                <tr key={config.id} className="border-t border-white/10">
                  <td className="px-6 py-4 text-sm font-medium text-white">
                    {PLAN_NAMES[config.plan_id] || config.plan_id}
                  </td>
                  <td className="px-6 py-4 text-sm text-cyan-100">
                    {isEditing ? (
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={formData.firstSiteAmount}
                        onChange={(event) => setFormData({ ...formData, firstSiteAmount: event.target.value })}
                        className={inputClass}
                      />
                    ) : (
                      formatDollars(config.first_site_cents)
                    )}
                  </td>
                  <td className="px-6 py-4 text-sm">
                    {isEditing ? (
                      <label className="flex items-center text-blue-100">
                        <input
                          type="checkbox"
                          checked={formData.active}
                          onChange={(event) => setFormData({ ...formData, active: event.target.checked })}
                          className="mr-2 accent-cyan-400"
                        />
                        Active
                      </label>
                    ) : (
                      <span className="text-blue-100">{config.active ? "Active" : "Contact only"}</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-sm">
                    {isEditing ? (
                      <div className="flex gap-2">
                        <button type="button" onClick={saveEdit} disabled={saving} className="inline-flex items-center gap-2 font-semibold text-cyan-200 disabled:opacity-50">
                          {saving ? (
                            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-cyan-200/30 border-t-cyan-200" aria-hidden />
                          ) : null}
                          {saving ? "Saving…" : "Save"}
                        </button>
                        <button type="button" onClick={cancelEdit} disabled={saving} className="text-blue-100">
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => startEdit(config)} className="font-semibold text-cyan-200">
                        Edit
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {saving ? (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="status"
          aria-live="polite"
          aria-busy="true"
        >
          <div className="flex flex-col items-center gap-4 rounded-3xl border border-white/10 bg-[#07122a] px-8 py-7 shadow-2xl">
            <span
              className="h-10 w-10 animate-spin rounded-full border-2 border-cyan-400/25 border-t-cyan-300"
              aria-hidden
            />
            <p className="text-sm font-medium text-blue-100">Updating package price…</p>
          </div>
        </div>
      ) : null}

      <div className="mt-6 rounded-3xl border border-white/10 bg-white/5 p-5 text-sm text-blue-100">
        <p className="font-semibold text-white">Notes</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>These dollar prices are what owners see on the plan page.</li>
          <li>Yearly billing is always 10 months of the monthly price, so customers get 2 months free.</li>
          <li>Leave Pro at $0 to keep it as Contact us.</li>
        </ul>
      </div>
    </div>
  );
}
