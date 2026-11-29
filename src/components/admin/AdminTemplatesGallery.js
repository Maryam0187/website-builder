"use client";

import { useState } from "react";
import Link from "next/link";
import { listTemplateCategories } from "@/lib/templates";

export default function AdminTemplatesGallery({
  openBase = "/admin/templates",
  actionLabel = "Open template",
  description = "One-page previews by default. Assigned from business type at draft creation; clients can switch templates in the editor. Extra sections are added from a user’s websites.",
  framed = true,
}) {
  const categories = listTemplateCategories();
  const [categoryId, setCategoryId] = useState("all");
  const visible =
    categoryId === "all" ? categories : categories.filter((category) => category.id === categoryId);
  const shell = framed
    ? "overflow-hidden rounded-3xl border border-white/10 bg-white/5"
    : "";

  return (
    <div className={shell}>
      <div className="border-b border-white/10 px-6 py-4">
        <h2 className="font-semibold">All templates</h2>
        <p className="mt-1 text-xs text-blue-200/80">{description}</p>
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter by category">
          <CategoryFilter
            active={categoryId === "all"}
            onClick={() => setCategoryId("all")}
            label="All"
            count={categories.reduce((sum, category) => sum + category.templates.length, 0)}
          />
          {categories.map((category) => (
            <CategoryFilter
              key={category.id}
              active={categoryId === category.id}
              onClick={() => setCategoryId(category.id)}
              label={category.label}
              count={category.templates.length}
            />
          ))}
        </div>
      </div>
      <div className="space-y-10 p-6">
        {visible.map((category) => (
          <section key={category.id}>
            <h3 className="text-sm font-semibold tracking-wide text-white">{category.label}</h3>
            <p className="mt-1 text-xs text-blue-200/70">
              {category.templates.length} {category.templates.length === 1 ? "site" : "sites"}
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {category.templates.map((t) => {
                const href = openBase ? `${openBase}/${t.id}` : null;
                const studio = t.layoutStyle === "studio" && t.heroImage;
                const cover = (
                  <div
                    className="relative aspect-[16/10] overflow-hidden"
                    style={{ background: t.theme?.accent || "#111" }}
                  >
                    {studio ? (
                      <div className="grid h-full grid-cols-[46%_1fr]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={t.heroImage}
                          alt=""
                          className="h-full w-full object-cover object-[center_18%]"
                        />
                        <div
                          className="flex flex-col justify-end px-3 py-3"
                          style={{ background: t.theme?.accent || "#fafafa" }}
                        >
                          <p
                            className="text-[10px] font-semibold uppercase tracking-[0.18em]"
                            style={{ color: t.theme?.primary || "#4f46e5" }}
                          >
                            Web studio
                          </p>
                          <p
                            className="mt-1 text-sm font-semibold leading-tight"
                            style={{ color: t.theme?.text || "#18181b" }}
                          >
                            {t.label}
                          </p>
                        </div>
                      </div>
                    ) : t.heroImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={t.heroImage}
                        alt=""
                        className="h-full w-full object-cover opacity-90 transition duration-300 group-hover:scale-[1.03]"
                      />
                    ) : null}
                    {studio ? null : (
                      <>
                        <div
                          className="absolute inset-x-0 bottom-0 h-1/2"
                          style={{
                            background: `linear-gradient(transparent, ${t.theme?.primary || "#000"}cc)`,
                          }}
                        />
                        <div className="absolute bottom-3 left-3 right-3">
                          <p className="text-sm font-semibold text-white drop-shadow">{t.label}</p>
                        </div>
                      </>
                    )}
                  </div>
                );
                return (
                  <article
                    key={t.id}
                    className="overflow-hidden rounded-2xl border border-white/10 bg-[#040b1a]/50"
                  >
                    {href ? (
                      <Link href={href} className="group block">
                        {cover}
                      </Link>
                    ) : (
                      <div className="group">{cover}</div>
                    )}
                    <div className="space-y-3 p-4">
                      <p className="text-xs leading-5 text-blue-100">{t.description}</p>
                      <div className="flex items-center gap-2">
                        {["primary", "accent", "text", "muted"].map((key) => (
                          <span
                            key={key}
                            title={key}
                            className="h-5 w-5 rounded-full border border-white/20"
                            style={{ background: t.theme?.[key] || "#333" }}
                          />
                        ))}
                      </div>
                      {href ? (
                        <Link
                          href={href}
                          className="inline-flex rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-xs font-semibold text-white"
                        >
                          {actionLabel}
                        </Link>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function CategoryFilter({ active, onClick, label, count }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
        active
          ? "border-cyan-300 bg-cyan-500 text-white"
          : "border-white/15 bg-white/5 text-blue-100 hover:border-cyan-300/60 hover:bg-white/10"
      }`}
    >
      {label}
      <span className={`ml-1.5 ${active ? "text-white/80" : "text-blue-200/70"}`}>{count}</span>
    </button>
  );
}
