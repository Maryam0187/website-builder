"use client";

import { useMemo, useRef, useState } from "react";
import { listTemplateCategories } from "@/lib/templates";
import MessageUsForm from "@/components/messaging/MessageUsForm";

const STEP_LABELS = ["Category", "Business type", "Your details"];

export default function GetStartedFlow() {
  const categories = useMemo(() => listTemplateCategories(), []);
  const sectionRef = useRef(null);
  const [categoryId, setCategoryId] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [filter, setFilter] = useState("");
  const [view, setView] = useState(0);

  const category = categories.find((item) => item.id === categoryId) || null;
  const template = category?.templates.find((item) => item.id === templateId) || null;
  const reached = template ? 2 : category ? 1 : 0;

  const visibleTypes = useMemo(() => {
    if (!category) return [];
    const needle = filter.trim().toLowerCase();
    if (!needle) return category.templates;
    return category.templates.filter((item) => item.label.toLowerCase().includes(needle));
  }, [category, filter]);

  function showStep(index) {
    setView(index);
    sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function pickCategory(id) {
    setCategoryId(id);
    setTemplateId("");
    setFilter("");
    setView(1);
  }

  return (
    <div ref={sectionRef} className="scroll-mt-24">
      <ol className="mb-6 flex flex-wrap gap-2" aria-label="Get started steps">
        {STEP_LABELS.map((label, index) => {
          const active = index === view;
          const done = index < view || (index <= reached && index !== view);
          return (
            <li key={label}>
              <button
                type="button"
                aria-current={active ? "step" : undefined}
                onClick={() => showStep(index)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-white text-[#082f79]"
                    : done
                      ? "bg-cyan-300/20 text-cyan-100 hover:bg-cyan-300/30"
                      : "bg-white/5 text-blue-100/70 hover:bg-white/10 hover:text-white"
                }`}
              >
                {index + 1}. {label}
              </button>
            </li>
          );
        })}
      </ol>

      {view === 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => pickCategory(item.id)}
              className="overflow-hidden rounded-2xl border border-white/10 bg-white/5 text-left transition hover:border-cyan-300/50 hover:bg-white/10"
            >
              <Cover image={item.templates[0]?.heroImage} label={item.label} />
              <div className="p-4">
                <h3 className="font-semibold text-white">{item.label}</h3>
                <p className="mt-1 text-sm text-blue-100/80">
                  {item.templates
                    .slice(0, 3)
                    .map((type) => type.label)
                    .join(" · ")}
                  {item.templates.length > 3 ? "…" : ""}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {view === 1 && !category && (
        <Prompt
          title="Pick a category first"
          body="Business types are grouped by category. Choose one to see the list."
          action="Choose a category"
          onClick={() => showStep(0)}
        />
      )}

      {view === 1 && category && (
        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <button
                type="button"
                onClick={() => showStep(0)}
                className="text-sm font-semibold text-cyan-200 hover:underline"
              >
                All categories
              </button>
              <h3 className="mt-2 font-[family-name:var(--font-display)] text-2xl font-semibold text-white">
                {category.label}
              </h3>
            </div>
            {category.templates.length > 6 && (
              <input
                type="search"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                placeholder="Search types"
                className="w-full rounded-full border border-white/15 bg-[#07122a] px-4 py-2 text-sm text-white outline-none ring-cyan-400/30 placeholder:text-blue-100/40 focus:ring-2 sm:w-56"
                aria-label="Search business types"
              />
            )}
          </div>
          {visibleTypes.length === 0 ? (
            <p className="rounded-2xl border border-white/10 bg-white/5 px-4 py-6 text-sm text-blue-100">
              No business types match that search.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleTypes.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTemplateId(item.id);
                    setView(2);
                  }}
                  className="overflow-hidden rounded-2xl border border-white/10 bg-white/5 text-left transition hover:border-cyan-300/50 hover:bg-white/10"
                >
                  <Cover image={item.heroImage} label={item.label} />
                  <div className="p-4">
                    <h3 className="font-semibold text-white">{item.label}</h3>
                    {item.description && (
                      <p className="mt-1 line-clamp-2 text-sm leading-6 text-blue-100/80">
                        {item.description}
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {view === 2 && !template && (
        <Prompt
          title="Pick a business type first"
          body="Your details come after you choose the type of business this site is for."
          action={category ? "Choose a business type" : "Choose a category"}
          onClick={() => showStep(category ? 1 : 0)}
        />
      )}

      {view === 2 && template && (
        <div className="mx-auto max-w-lg">
          <MessageUsForm
            businessType={template.id}
            businessLabel={template.label}
            sampleName={template.sampleName}
            onChangeType={() => showStep(1)}
          />
        </div>
      )}
    </div>
  );
}

function Prompt({ title, body, action, onClick }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 px-6 py-8">
      <h3 className="font-[family-name:var(--font-display)] text-2xl font-semibold text-white">{title}</h3>
      <p className="mt-2 max-w-lg text-sm leading-6 text-blue-100">{body}</p>
      <button
        type="button"
        onClick={onClick}
        className="mt-5 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#082f79]"
      >
        {action}
      </button>
    </div>
  );
}

function Cover({ image, label }) {
  return (
    <div className="aspect-[16/9] overflow-hidden bg-[#0c2348]">
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full items-end bg-gradient-to-br from-cyan-700/40 to-[#040b1a] p-4">
          <span className="text-sm font-semibold text-white">{label}</span>
        </div>
      )}
    </div>
  );
}
