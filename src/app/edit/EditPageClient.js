"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import SiteTemplate from "@/components/template/SiteTemplate";
import EditPanel from "@/components/editor/EditPanel";
import TemplateChangeDialog from "@/components/editor/TemplateChangeDialog";
import BrandLogo from "@/components/BrandLogo";
import { isOnePageLayout, resolvePageId } from "@/lib/site-defaults";
import { getTemplate, listTemplates } from "@/lib/templates";
import GoLiveDialog from "@/components/site/GoLiveDialog";

function setPath(obj, path, value) {
  const clone = structuredClone(obj);
  const parts = path.split(".");
  let cur = clone;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    if (cur[key] == null) {
      cur[key] = /^\d+$/.test(parts[i + 1]) ? [] : {};
    }
    cur = cur[key];
  }
  cur[parts[parts.length - 1]] = value;
  return clone;
}

export default function EditPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [user, setUser] = useState(null);
  const [site, setSite] = useState(null);
  const [sites, setSites] = useState([]);
  const [draft, setDraft] = useState(null);
  const [status, setStatus] = useState("");
  const [pageId, setPageId] = useState("home");
  const [templates, setTemplates] = useState(() => listTemplates());
  const [templateBusy, setTemplateBusy] = useState(false);
  const [pendingTemplateId, setPendingTemplateId] = useState(null);
  const [switchBusy, setSwitchBusy] = useState(false);
  const [canGoLive, setCanGoLive] = useState(false);
  const [hasVersionHistory, setHasVersionHistory] = useState(false);
  const [liveBusy, setLiveBusy] = useState(false);
  const [goLiveOpen, setGoLiveOpen] = useState(false);
  const editorBarRef = useRef(null);

  useEffect(() => {
    const bar = editorBarRef.current;
    if (!bar) return;
    const apply = () => {
      document.documentElement.style.setProperty("--editor-bar-h", `${bar.offsetHeight}px`);
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty("--editor-bar-h");
    };
  }, [site, status]);

  useEffect(() => {
    (async () => {
      const authRes = await fetch("/api/auth");
      const auth = await authRes.json();
      if (!auth.user) {
        router.replace("/login");
        return;
      }
      if (auth.user.mustChangePassword) {
        router.replace("/change-password?next=/edit");
        return;
      }
      if (auth.user.role === "admin") {
        router.replace("/admin");
        return;
      }
      setUser(auth.user);

      const [siteRes, listRes, tplRes, billingRes] = await Promise.all([
        fetch(`/api/site?id=${auth.user.siteId}`),
        fetch("/api/site"),
        fetch("/api/site/template"),
        fetch("/api/billing"),
      ]);
      const siteData = await siteRes.json();
      if (!siteRes.ok) {
        setStatus(siteData.error || "Site not found");
        return;
      }
      setSite(siteData.site);
      if (listRes.ok) {
        const listData = await listRes.json();
        if (Array.isArray(listData.sites)) setSites(listData.sites);
      }
      if (tplRes.ok) {
        const tplData = await tplRes.json();
        if (Array.isArray(tplData.templates)) setTemplates(tplData.templates);
      }
      if (billingRes.ok) {
        const billingData = await billingRes.json();
        const billing = billingData.billing || {};
        setCanGoLive(Boolean(billing.canGoLive));
        const planId = String(billing.planId || billing.plan?.id || "free").toLowerCase();
        const features = billing.features || billing.plan?.features || {};
        setHasVersionHistory(
          Boolean(features.versionHistory) ||
            ["starter", "custom", "domain", "pro"].includes(planId) ||
            Boolean(billing.canGoLive),
        );
      }
      const fromQuery = searchParams.get("page") || "home";
      setPageId(resolvePageId(siteData.site.content, fromQuery));
    })();
  }, [router, searchParams]);

  const onePage = useMemo(() => (site ? isOnePageLayout(site.content) : false), [site]);

  function changePage(nextId) {
    setPageId(nextId);
    setDraft(null);
    if (onePage) {
      router.replace("/edit");
      requestAnimationFrame(() => {
        document.getElementById(nextId)?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      return;
    }
    const url = nextId === "home" ? "/edit" : `/edit?page=${nextId}`;
    router.replace(url);
  }

  async function toggleLive() {
    if (!site || liveBusy) return;
    const currentlyLive =
      String(site.status || "").toLowerCase() === "live" ||
      String(site.status || "").toLowerCase() === "published";
    const makeLive = !currentlyLive;
    if (makeLive) {
      setGoLiveOpen(true);
      return;
    }
    await applyLive(false);
  }

  async function applyLive(makeLive) {
    if (!site) return;
    setLiveBusy(true);
    setStatus(makeLive ? "Going live…" : "Taking offline…");
    try {
      const res = await fetch("/api/site", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: makeLive ? "go-live" : "take-offline",
          siteId: site.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update live status");
      if (data.site) setSite(data.site);
      if (Array.isArray(data.sites)) setSites(data.sites);
      setStatus(data.message || (makeLive ? "Website is live" : "Website offline"));
      setTimeout(() => setStatus(""), 4000);
    } catch (err) {
      setStatus(err.message || "Could not update live status");
    } finally {
      setLiveBusy(false);
      setGoLiveOpen(false);
    }
  }

  async function switchSite(nextSiteId) {
    const id = Number(nextSiteId);
    if (!id || !site || id === Number(site.id) || switchBusy) return;
    setSwitchBusy(true);
    setStatus("Switching website…");
    try {
      const res = await fetch("/api/site", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "switch-site", siteId: id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not switch website");
      if (data.user) setUser(data.user);
      if (Array.isArray(data.sites)) setSites(data.sites);
      if (data.site) {
        setSite(data.site);
        setDraft(null);
        setPageId(resolvePageId(data.site.content, "home"));
      }
      const tplRes = await fetch("/api/site/template");
      if (tplRes.ok) {
        const tplData = await tplRes.json();
        if (Array.isArray(tplData.templates)) setTemplates(tplData.templates);
      }
      router.replace("/edit");
      setStatus("Switched website");
      setTimeout(() => setStatus(""), 2500);
    } catch (err) {
      setStatus(err.message || "Could not switch website");
      setTimeout(() => setStatus(""), 3500);
    } finally {
      setSwitchBusy(false);
    }
  }

  async function saveField(payload) {
    let nextContent = structuredClone(site.content);

    if (payload.styled) {
      nextContent = setPath(nextContent, payload.path, payload.value);
      if (!nextContent.styles) nextContent.styles = {};
      const current = { ...(nextContent.styles[payload.path] || {}) };
      if (payload.color) current.color = payload.color;
      else delete current.color;
      if (payload.fontSize) current.fontSize = payload.fontSize;
      else delete current.fontSize;
      if (payload.fontWeight) current.fontWeight = payload.fontWeight;
      else delete current.fontWeight;
      if (Object.keys(current).length) nextContent.styles[payload.path] = current;
      else delete nextContent.styles[payload.path];
    } else {
      nextContent = setPath(nextContent, payload.path, payload.value);
    }

    const res = await fetch("/api/site", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ siteId: site.id, content: nextContent }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Save failed");
    setSite(data.site);
    setDraft(null);
    setStatus("Saved");
    setTimeout(() => setStatus(""), 1500);
  }

  async function logout() {
    await fetch("/api/auth", { method: "DELETE" });
    router.push("/login");
  }

  function requestTemplateChange(templateId) {
    if (!site || templateId === (site.content?.template || "other")) return;
    const meta = templates.find((t) => t.id === templateId);
    if (meta?.locked) {
      setStatus(meta.lockReason || "Template locked — check your plan in Profile");
      setTimeout(() => setStatus(""), 3500);
      return;
    }
    setPendingTemplateId(templateId);
  }

  function cancelTemplateChange() {
    if (templateBusy) return;
    setPendingTemplateId(null);
  }

  async function confirmTemplateChange() {
    if (!site || !pendingTemplateId) return;
    setTemplateBusy(true);
    setStatus("");
    try {
      const res = await fetch("/api/site/template", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: site.id, template: pendingTemplateId }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.code === "TEMPLATE_LOCKED") {
          setPendingTemplateId(null);
          throw new Error(data.error || "Subscribe to unlock this template");
        }
        throw new Error(data.error || "Failed to change template");
      }
      setSite(data.site);
      if (Array.isArray(data.templates)) setTemplates(data.templates);
      setPageId("home");
      setDraft(null);
      setPendingTemplateId(null);
      setStatus(`Template: ${getTemplate(data.site.content?.template || pendingTemplateId).label}`);
      setTimeout(() => setStatus(""), 2000);
    } catch (err) {
      setStatus(err.message || "Template change failed");
    } finally {
      setTemplateBusy(false);
    }
  }

  if (!site) {
    return (
      <div className="min-h-screen bg-[#070f1f] text-blue-100">
        <div className="border-b border-white/10 bg-[#040b1a]/95 px-4 py-3">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <BrandLogo href="/edit" subtitle="" compact />
            <AccountMenu email={user?.email} onLogout={logout} />
          </div>
        </div>
        <div className="flex min-h-[60vh] items-center justify-center px-4 text-center">
          {status || "Loading your editor…"}
        </div>
      </div>
    );
  }

  const previewHref = onePage
    ? `/site/${site.slug}`
    : pageId === "home"
      ? `/site/${site.slug}`
      : `/site/${site.slug}/${pageId}`;

  const siteIsLive =
    String(site.status || "").toLowerCase() === "live" ||
    String(site.status || "").toLowerCase() === "published";
  const liveUrl =
    site.liveUrl ||
    (site.subdomain
      ? `https://${site.subdomain}.${process.env.NEXT_PUBLIC_SITE_HOST_ROOT || "technonaire.site"}`
      : null);

  return (
    <div className="relative min-h-screen bg-zinc-100">
      <div
        ref={editorBarRef}
        className="sticky top-0 z-50 overflow-visible border-b border-white/10 bg-[#040b1a] text-white shadow-sm"
      >
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-2">
          <div className="shrink-0">
            <BrandLogo href="/edit" subtitle="" compact />
          </div>
          <div className="ml-auto flex min-w-0 items-center gap-2">
            <span
              title={liveUrl || undefined}
              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                siteIsLive ? "bg-emerald-400/20 text-emerald-200" : "bg-white/10 text-blue-100"
              }`}
            >
              {siteIsLive ? "Live" : "Draft"}
            </span>
            {sites.length > 1 ? (
              <select
                aria-label="Website"
                className="h-9 min-w-0 max-w-[8.5rem] cursor-pointer truncate rounded-full border border-white/15 bg-white px-3 text-sm font-medium text-zinc-900 outline-none ring-cyan-400/40 focus:ring-2 disabled:cursor-default disabled:opacity-60 sm:max-w-[11rem]"
                value={site.id}
                disabled={switchBusy}
                onChange={(e) => switchSite(e.target.value)}
              >
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.content?.brand?.name || s.slug}
                  </option>
                ))}
              </select>
            ) : null}
            <TemplateSelect
              templates={templates}
              currentId={site.content?.template || "other"}
              disabled={templateBusy}
              onTemplate={requestTemplateChange}
            />
            <IconAction label="Preview" showTip href={previewHref} newTab className="border border-white/15 text-white hover:bg-white/10">
              <EyeIcon />
            </IconAction>
            {canGoLive || siteIsLive ? (
              <IconAction
                label={liveBusy ? "Updating…" : siteIsLive ? "Take offline" : "Go live"}
                showTip
                disabled={liveBusy}
                onClick={toggleLive}
                className={
                  siteIsLive
                    ? "bg-amber-300 text-amber-950 hover:bg-amber-200 disabled:opacity-60"
                    : "bg-emerald-400 text-emerald-950 hover:bg-emerald-300 disabled:opacity-60"
                }
              >
                {siteIsLive ? <OfflineIcon /> : <LiveIcon />}
              </IconAction>
            ) : (
              <IconAction
                label="Upgrade"
                showTip
                href="/profile#plan"
                onClick={(e) => {
                  e.preventDefault();
                  window.location.assign("/profile#plan");
                }}
                className="bg-cyan-400 text-cyan-950 hover:bg-cyan-300"
              >
                <UpgradeIcon />
              </IconAction>
            )}
            <AccountMenu
              email={user?.email}
              onLogout={logout}
              extraLinks={
                hasVersionHistory ? [{ href: "/profile#websites", label: "Versions" }] : []
              }
            />
          </div>
        </div>
        {status ? (
          <p className="border-t border-white/10 px-3 py-1.5 text-center text-xs text-emerald-200">{status}</p>
        ) : null}
      </div>

      <TemplateChangeDialog
        open={Boolean(pendingTemplateId)}
        fromLabel={getTemplate(site.content?.template || "other").label}
        toLabel={pendingTemplateId ? getTemplate(pendingTemplateId).label : ""}
        busy={templateBusy}
        onCancel={cancelTemplateChange}
        onConfirm={confirmTemplateChange}
      />

      <GoLiveDialog
        open={goLiveOpen}
        siteName={site.content?.brand?.name || "this website"}
        liveUrlHint={
          liveUrl
            ? liveUrl.replace(/^https?:\/\//, "")
            : null
        }
        busy={liveBusy}
        onCancel={() => setGoLiveOpen(false)}
        onConfirm={() => applyLive(true)}
      />

      <SiteTemplate
        content={site.content}
        pageId={pageId}
        slug={site.slug}
        editMode
        onEdit={(payload) => setDraft(payload)}
        onPageChange={changePage}
      />

      <EditPanel
        key={draft?.path || "closed"}
        draft={draft}
        siteId={site.id}
        onClose={() => setDraft(null)}
        onSave={saveField}
      />
    </div>
  );
}

function AccountMenu({ email, onLogout, extraLinks = [] }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    }
    function onKey(event) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        aria-label="Profile"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/10 text-white hover:bg-white/20"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
          <path d="M12 12.2a4 4 0 1 0-4-4 4 4 0 0 0 4 4Zm0 1.8c-4.1 0-7 2.1-7 5 0 .5.4.9.9.9h12.2c.5 0 .9-.4.9-.9 0-2.9-2.9-5-7-5Z" />
        </svg>
      </button>
      {open ? (
        <div className="absolute right-0 z-[90] mt-2 w-48 overflow-hidden rounded-xl border border-white/10 bg-[#0b1222] py-1 shadow-xl">
          {email ? <p className="truncate border-b border-white/10 px-3 py-2 text-xs text-blue-100/80">{email}</p> : null}
          <Link
            href="/profile"
            onClick={() => setOpen(false)}
            className="block cursor-pointer px-3 py-2 text-sm text-white hover:bg-white/10"
          >
            Settings
          </Link>
          {extraLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={(event) => {
                setOpen(false);
                if (link.href.includes("#")) {
                  event.preventDefault();
                  window.location.assign(link.href);
                }
              }}
              className="block cursor-pointer px-3 py-2 text-sm text-white hover:bg-white/10"
            >
              {link.label}
            </a>
          ))}
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onLogout();
            }}
            className="block w-full cursor-pointer px-3 py-2 text-left text-sm text-white hover:bg-white/10"
          >
            Log out
          </button>
        </div>
      ) : null}
    </div>
  );
}

function IconAction({ label, className, children, href, onClick, disabled, newTab, showTip = false }) {
  const [shown, setShown] = useState(false);
  const classes = `flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full disabled:cursor-default ${className}`;
  let control;
  if (newTab) {
    control = (
      <Link href={href} target="_blank" aria-label={label} className={classes}>
        {children}
      </Link>
    );
  } else if (href) {
    control = (
      <a href={href} aria-label={label} onClick={onClick} className={classes}>
        {children}
      </a>
    );
  } else {
    control = (
      <button type="button" disabled={disabled} onClick={onClick} aria-label={label} className={classes}>
        {children}
      </button>
    );
  }
  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setShown(true)}
      onMouseLeave={() => setShown(false)}
      onFocus={() => setShown(true)}
      onBlur={() => setShown(false)}
    >
      {control}
      {showTip && shown ? (
        <span className="pointer-events-none absolute top-full left-1/2 z-[80] mt-2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-white/15 bg-[#0b1222] px-2.5 py-1 text-xs font-semibold text-white shadow-xl">
          {label}
        </span>
      ) : null}
    </span>
  );
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
      <path d="M12 5C7.2 5 3.1 7.8 1.4 12c1.7 4.2 5.8 7 10.6 7s8.9-2.8 10.6-7C20.9 7.8 16.8 5 12 5Zm0 11.2A4.2 4.2 0 1 1 12 7.8a4.2 4.2 0 0 1 0 8.4Z" />
      <circle cx="12" cy="12" r="2.1" className="fill-[#041018]" />
    </svg>
  );
}

function UpgradeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 16V5" strokeLinecap="round" />
      <path d="m7 10 5-5 5 5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 19h14" strokeLinecap="round" />
    </svg>
  );
}

function LiveIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
      <circle cx="12" cy="12" r="3.2" />
      <path d="M6.4 6.6a7.8 7.8 0 0 0 0 10.8l-1.5 1.4a9.8 9.8 0 0 1 0-13.6l1.5 1.4Zm11.2 0 1.5-1.4a9.8 9.8 0 0 1 0 13.6l-1.5-1.4a7.8 7.8 0 0 0 0-10.8Z" />
    </svg>
  );
}

function OfflineIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 3.5v7" strokeLinecap="round" />
      <path d="M7.2 6.4a7 7 0 1 0 9.6 0" strokeLinecap="round" />
    </svg>
  );
}

function TemplateSelect({ templates, currentId, disabled, onTemplate }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const groups = [];
  for (const template of templates) {
    const id = template.category || "general";
    let group = groups.find((item) => item.id === id);
    if (!group) {
      group = { id, label: template.categoryLabel || "General", items: [] };
      groups.push(group);
    }
    group.items.push(template);
  }
  const current = templates.find((template) => template.id === currentId);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    }
    function onKey(event) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        aria-label="Template"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((value) => !value)}
        className="flex h-9 w-40 cursor-pointer items-center justify-between gap-2 rounded-full border border-white/15 bg-[#040b1a] px-3 text-left text-sm font-medium text-white outline-none ring-cyan-400/40 focus:ring-2 disabled:cursor-default disabled:opacity-60 sm:w-52"
      >
        <span className="truncate">{current?.label || "Choose a template"}</span>
        <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-blue-100" fill="currentColor" aria-hidden="true">
          <path d="M5.5 7.5 10 12l4.5-4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open ? (
        <div
          className="absolute right-0 z-[80] mt-2 max-h-72 w-56 overflow-y-auto rounded-xl border border-white/15 bg-[#040b1a] py-1 shadow-xl [scrollbar-color:rgba(255,255,255,0.35)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-white/30 [&::-webkit-scrollbar-track]:bg-transparent"
          role="listbox"
          aria-label="Template"
        >
          {groups.map((group) => (
            <div key={group.id} className="py-1">
              <p className="px-3 pt-1.5 pb-1 text-xs font-bold tracking-wide text-white uppercase">
                {group.label}
              </p>
              {group.items.map((template) => (
                <button
                  key={template.id}
                  type="button"
                  role="option"
                  aria-selected={template.id === currentId}
                  disabled={Boolean(template.locked)}
                  onClick={() => {
                    onTemplate(template.id);
                    setOpen(false);
                  }}
                  className={`block w-full cursor-pointer px-3 py-1.5 text-left text-sm disabled:cursor-default disabled:opacity-40 ${
                    template.id === currentId
                      ? "bg-white/10 font-semibold text-white"
                      : "text-blue-100 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {template.label}
                  {template.locked ? " · Locked" : ""}
                  {template.dineOs ? " (DineOS)" : ""}
                </button>
              ))}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
