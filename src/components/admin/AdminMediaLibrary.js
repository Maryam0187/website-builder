"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BrandLogo from "@/components/BrandLogo";

function formatWhen(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function userLabel(user) {
  const name = String(user.name || "").trim();
  if (name && name.toLowerCase() !== String(user.email || "").toLowerCase()) {
    return `${name} · ${user.email}`;
  }
  return user.email;
}

function libraryPath(user, usage) {
  const params = new URLSearchParams();
  if (user) params.set("user", user);
  if (usage === "used" || usage === "unused") params.set("usage", usage);
  const query = params.toString();
  return query ? `/admin/media?${query}` : "/admin/media";
}

const USAGE_FILTERS = [
  { id: "", label: "All" },
  { id: "used", label: "Used" },
  { id: "unused", label: "Unused" },
];

export default function AdminMediaLibrary({ initialUserId = "", initialUsage = "" }) {
  const router = useRouter();
  const [userId, setUserId] = useState(initialUserId);
  const [usage, setUsage] = useState(initialUsage);
  const [library, setLibrary] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;
    async function load() {
      setError("");
      try {
        const query = userId ? `?userId=${encodeURIComponent(userId)}` : "";
        const res = await fetch(`/api/admin/media${query}`);
        const data = await res.json().catch(() => ({}));
        if (ignore) return;
        if (res.status === 401) {
          router.replace("/login?next=/admin/media");
          return;
        }
        if (!res.ok) {
          setLibrary(null);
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
  }, [userId, router]);

  function onUser(next) {
    setUserId(next);
    router.replace(libraryPath(next, usage));
  }

  function onUsage(next) {
    setUsage(next);
    router.replace(libraryPath(userId, next));
  }

  const items = library?.items || [];
  const users = library?.users || [];
  const selected = users.find((user) => String(user.id) === String(userId));
  const usedCount = items.filter((item) => item.used).length;
  const unusedCount = items.length - usedCount;
  const visible =
    usage === "used" ? items.filter((item) => item.used) : usage === "unused" ? items.filter((item) => !item.used) : items;

  return (
    <div className="min-h-screen bg-[#070f1f] text-white">
      <header className="border-b border-white/10 bg-[#040b1a]/80">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-5">
          <BrandLogo href="/admin" subtitle="Media" compact />
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/admin" className="rounded-full border border-white/15 px-4 py-2 text-sm hover:bg-white/5">
              Dashboard
            </Link>
            <Link href="/admin/inbox" className="rounded-full border border-white/15 px-4 py-2 text-sm hover:bg-white/5">
              Inbox
            </Link>
            <Link href="/admin/settings" className="rounded-full border border-white/15 px-4 py-2 text-sm hover:bg-white/5">
              Settings
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        <section className="rounded-3xl border border-white/10 bg-white/5 p-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold">All media</h1>
              <p className="mt-1 text-sm text-blue-100/80">
                Every image stored on an account. Used images are on a website. Unused images are not.
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex rounded-full border border-white/15 p-1" role="group" aria-label="Used or unused">
                {USAGE_FILTERS.map((filter) => {
                  const active = usage === filter.id;
                  const count = filter.id === "used" ? usedCount : filter.id === "unused" ? unusedCount : items.length;
                  return (
                    <button
                      key={filter.id || "all"}
                      type="button"
                      onClick={() => onUsage(filter.id)}
                      className={`rounded-full px-3 py-1.5 text-sm ${
                        active ? "bg-cyan-400 font-semibold text-cyan-950" : "text-blue-100 hover:bg-white/5"
                      }`}
                    >
                      {filter.label}
                      {library ? ` (${count})` : ""}
                    </button>
                  );
                })}
              </div>
              <label className="block text-sm text-blue-100">
                User
                <select
                  value={userId}
                  onChange={(event) => onUser(event.target.value)}
                  className="mt-1 block w-full min-w-64 rounded-full border border-white/15 bg-[#07122a] px-4 py-2 text-sm text-white outline-none"
                >
                  <option value="">All users</option>
                  {users.map((user) => (
                    <option key={user.id} value={String(user.id)}>
                      {userLabel(user)} ({user.mediaCount})
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {library ? (
            <p className="mt-6 text-sm text-blue-100">
              {usedCount} used · {unusedCount} unused
              {selected ? ` · ${userLabel(selected)}` : ""}
            </p>
          ) : (
            <p className="mt-6 text-sm text-blue-100">{error ? "" : "Loading media…"}</p>
          )}
          {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}

          {library && visible.length === 0 ? (
            <p className="mt-6 text-sm text-blue-100/80">
              {items.length === 0
                ? selected
                  ? "This user has no images."
                  : "No images yet."
                : usage === "used"
                  ? "No used images."
                  : "No unused images."}
            </p>
          ) : null}

          <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map((item) => (
              <li
                key={item.id}
                className={`overflow-hidden rounded-2xl border bg-[#040b1a] ${
                  item.used ? "border-cyan-300/70 ring-2 ring-cyan-300/40" : "border-white/10"
                }`}
              >
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.url} alt="" className="h-40 w-full object-cover" />
                  <span
                    className={`absolute top-3 left-3 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      item.used ? "bg-cyan-300 text-cyan-950" : "bg-black/70 text-blue-100"
                    }`}
                  >
                    {item.used ? "Used" : "Unused"}
                  </span>
                </div>
                <div className="space-y-1 p-3">
                  <p className="truncate text-sm font-medium text-white">{item.userName || item.userEmail}</p>
                  <p className="truncate text-xs text-blue-100/70">{item.userEmail}</p>
                  {item.used ? (
                    <p className="text-sm font-medium text-cyan-200">
                      On {item.sites.map((site) => site.name).join(", ")}
                    </p>
                  ) : (
                    <p className="text-sm text-blue-100/70">Not used on a website</p>
                  )}
                  <p className="text-xs text-blue-100/50">
                    {item.bytes ? `${Math.max(1, Math.round(item.bytes / 1024))} KB` : "Saved earlier"}
                    {formatWhen(item.createdAt) ? ` · ${formatWhen(item.createdAt)}` : ""}
                  </p>
                  <Link
                    href={`/admin/users/${item.userId}`}
                    className="inline-block text-sm text-cyan-200 hover:underline"
                  >
                    Open user
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
