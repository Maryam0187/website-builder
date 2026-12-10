"use client";

import Link from "next/link";
import { getNavItems, isOnePageLayout } from "@/lib/site-defaults";
import { textStyle } from "./template-helpers";

/**
 * Shared site header nav.
 * - multi-page preview: /site/[slug] and /site/[slug]/[page]
 * - one-page preview: #section anchors on the same page
 * - editMode: onPageChange(pageId) — scroll (one-page) or switch page (multi)
 */
export default function SiteNav({
  content,
  slug,
  /** When set (e.g. /admin/templates/bakery), nav links use this instead of /site/[slug] */
  basePath,
  pageId = "home",
  editMode = false,
  onPageChange,
  onEditBrand,
  showCart = false,
  onCartClick,
  /** Light text over photo hero */
  overlay = false,
  /** Wider header for retail / launch layouts */
  wide = false,
}) {
  const theme = content?.theme || {};
  const brand = content?.brand || {};
  const nav = getNavItems(content);
  const onePage = isOnePageLayout(content);
  const root = basePath != null ? basePath : slug ? `/site/${slug}` : "";
  const nameColor = overlay
    ? content?.styles?.["brand.name"]?.color || "#ffffff"
    : content?.styles?.["brand.name"]?.color || theme.text;
  const tagColor = overlay
    ? content?.styles?.["brand.tagline"]?.color || "rgba(255,255,255,0.82)"
    : content?.styles?.["brand.tagline"]?.color || theme.muted;
  const linkColor = overlay ? "#ffffff" : theme.text;
  const maxW = wide ? "max-w-6xl" : "max-w-5xl";

  function hrefFor(id) {
    if (onePage) {
      if (!root) return `#${id}`;
      return id === "home" ? `${root}#home` : `${root}#${id}`;
    }
    if (root === "") {
      return id === "home" ? "/" : `/${id}`;
    }
    if (!root) return "#";
    return id === "home" ? root : `${root}/${id}`;
  }

  const linkClass = (id) =>
    `text-sm font-medium transition ${
      id === pageId ? "underline underline-offset-4" : "opacity-80 hover:opacity-100"
    }`;

  return (
    <header
      className={`mx-auto flex ${maxW} items-center justify-between ${
        editMode ? "gap-3 px-4 py-3" : "flex-wrap gap-4 px-6 py-5"
      } ${overlay ? "w-full" : ""}`}
    >
      <div className="shrink-0">
        <p
          className={`font-[family-name:var(--font-display)] font-semibold tracking-tight ${
            editMode ? "text-xl" : "text-2xl"
          } ${
            editMode
              ? "cursor-pointer outline outline-2 outline-transparent transition hover:outline-white/50 rounded-sm"
              : ""
          }`}
          style={textStyle(content, "brand.name", nameColor)}
          onClick={() => onEditBrand?.("brand.name", "Business name", "text", nameColor)}
        >
          {brand.name}
        </p>
        {brand.tagline ? (
          <p
            className={`mt-1 text-sm ${
              editMode
                ? "cursor-pointer outline outline-2 outline-transparent transition hover:outline-white/50 rounded-sm"
                : ""
            }`}
            style={textStyle(content, "brand.tagline", tagColor)}
            onClick={() => onEditBrand?.("brand.tagline", "Tagline", "text", tagColor)}
          >
            {brand.tagline}
          </p>
        ) : null}
      </div>

      <nav
        className={`flex items-center ${
          editMode ? "min-w-0 flex-nowrap gap-3 overflow-x-auto" : "flex-wrap gap-4"
        }`}
        aria-label="Site pages"
      >
        {nav.map((item) =>
          editMode ? (
            <button
              key={item.pageId}
              type="button"
              className={`${linkClass(item.pageId)} shrink-0`}
              style={{ color: linkColor }}
              onClick={() => onPageChange?.(item.pageId)}
            >
              {item.label}
            </button>
          ) : (
            <Link
              key={item.pageId}
              href={hrefFor(item.pageId)}
              className={linkClass(item.pageId)}
              style={{ color: linkColor }}
            >
              {item.label}
            </Link>
          ),
        )}
        {showCart && (
          <button
            type="button"
            onClick={onCartClick}
            className="rounded-full px-3 py-1.5 text-sm font-semibold text-white"
            style={{ background: theme.primary }}
            title="Cart & checkout — contact us to enable"
          >
            Cart
          </button>
        )}
      </nav>
    </header>
  );
}
