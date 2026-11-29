"use client";

import TemplateChrome from "../TemplateChrome";
import { ContactSection, fallbackSection } from "../SharedSections";
import { textStyle, onPrimaryText } from "../template-helpers";
import { VERTICAL_LAYOUT_SPECS } from "@/lib/vertical-catalog";

function T({ ctx, path, label, kind = "text", fallback, className = "", as: Tag = "p", children }) {
  return (
    <Tag
      className={`${className} ${ctx.editable()}`.trim()}
      style={textStyle(ctx.content, path, fallback)}
      onClick={() => ctx.handle(path, label, kind, fallback)}
    >
      {children}
    </Tag>
  );
}

function Cta({ ctx, fallback = "#ffffff", className = "", fill = true, background, children }) {
  const path = "pages.home.hero.cta";
  const paint = background || ctx.theme.primary;
  const labelColor =
    fill && String(fallback).toLowerCase() === "#ffffff" ? onPrimaryText(paint) : fallback;
  return (
    <a
      href="#menu"
      className={`${className} ${ctx.editable()}`.trim()}
      style={
        fill
          ? { background: paint, ...textStyle(ctx.content, path, labelColor) }
          : { borderColor: paint, ...textStyle(ctx.content, path, labelColor) }
      }
      onClick={(e) => {
        if (ctx.editMode) {
          e.preventDefault();
          ctx.handle(path, "Button text", "text", labelColor);
        }
      }}
    >
      {children}
    </a>
  );
}

function ImageField({ ctx, path, label, src, className = "", imgClassName = "h-full w-full object-cover" }) {
  return (
    <button
      type="button"
      className={`${className} ${ctx.editable()}`.trim()}
      onClick={() => ctx.handle(path, label, "image")}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" className={imgClassName} />
    </button>
  );
}

function HeroCopy({ ctx, spec, hero, className = "" }) {
  return (
    <div className={className}>
      <p className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: ctx.theme.primary }}>
        {spec.eyebrow}
      </p>
      <T
        ctx={ctx}
        as="h1"
        path="pages.home.hero.headline"
        label="Hero headline"
        fallback={spec.ink}
        className="mt-4 font-[family-name:var(--font-display)] text-5xl leading-[1.02] font-semibold md:text-6xl"
      >
        {hero.headline}
      </T>
      <T
        ctx={ctx}
        path="pages.home.hero.subheadline"
        label="Hero subheadline"
        fallback={spec.ink}
        className="mt-5 max-w-md text-lg leading-8 opacity-80"
      >
        {hero.subheadline}
      </T>
      <Cta
        ctx={ctx}
        fallback={spec.ctaFallback}
        className="mt-8 inline-flex rounded-full px-6 py-3 text-sm font-semibold"
      >
        {hero.cta}
      </Cta>
    </div>
  );
}

function ChangeHero({ ctx }) {
  if (!ctx.editMode) return null;
  return (
    <button
      type="button"
      className="mt-4 block text-left text-xs underline opacity-80"
      onClick={() => ctx.handle("pages.home.hero.image", "Hero image URL", "image")}
    >
      Change hero image
    </button>
  );
}

function renderHome(ctx, spec) {
  const hero = ctx.page.hero || {};
  if (spec.home === "side") {
    return (
      <section id="home" className="grid min-h-[78svh] md:grid-cols-[0.9fr_1.1fr]">
        <ImageField
          ctx={ctx}
          path="pages.home.hero.image"
          label="Hero image URL"
          src={hero.image}
          className="min-h-[280px]"
          imgClassName="template-hero-zoom h-full w-full object-cover"
        />
        <div className="flex flex-col justify-center px-6 py-16 md:px-14">
          <HeroCopy ctx={ctx} spec={spec} hero={hero} />
        </div>
      </section>
    );
  }
  if (spec.home === "bleed") {
    return (
      <section id="home" className="relative min-h-[86svh]">
        <ImageField
          ctx={ctx}
          path="pages.home.hero.image"
          label="Hero image URL"
          src={hero.image}
          className="absolute inset-0 h-full w-full"
          imgClassName="template-hero-zoom h-full w-full object-cover"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/10" />
        <div className="relative z-10 mx-auto flex min-h-[86svh] max-w-6xl items-end px-6 py-16 text-white">
          <div>
            <HeroCopy ctx={ctx} spec={{ ...spec, ink: "#ffffff" }} hero={hero} />
            <ChangeHero ctx={ctx} />
          </div>
        </div>
      </section>
    );
  }
  if (spec.home === "center") {
    return (
      <section id="home" className="px-6 py-16">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.32em]" style={{ color: ctx.theme.primary }}>
            {spec.eyebrow}
          </p>
          <T
            ctx={ctx}
            as="h1"
            path="pages.home.hero.headline"
            label="Hero headline"
            fallback={spec.ink}
            className="mt-5 font-[family-name:var(--font-display)] text-5xl font-semibold md:text-7xl"
          >
            {hero.headline}
          </T>
          <T
            ctx={ctx}
            path="pages.home.hero.subheadline"
            label="Hero subheadline"
            fallback={spec.ink}
            className="mx-auto mt-5 max-w-xl text-lg leading-8 opacity-80"
          >
            {hero.subheadline}
          </T>
          <Cta
            ctx={ctx}
            fill={false}
            fallback={ctx.theme.primary}
            className="mt-8 inline-flex border px-6 py-3 text-xs font-semibold uppercase tracking-[0.16em]"
          >
            {hero.cta}
          </Cta>
        </div>
        <ImageField
          ctx={ctx}
          path="pages.home.hero.image"
          label="Hero image URL"
          src={hero.image}
          className="mx-auto mt-12 aspect-[16/7] max-w-5xl overflow-hidden"
        />
      </section>
    );
  }
  if (spec.home === "stack") {
    return (
      <section id="home">
        <div className="mx-auto max-w-6xl px-6 py-16">
          <HeroCopy ctx={ctx} spec={spec} hero={hero} />
        </div>
        <ImageField
          ctx={ctx}
          path="pages.home.hero.image"
          label="Hero image URL"
          src={hero.image}
          className="aspect-[21/9] w-full"
          imgClassName="template-hero-zoom h-full w-full object-cover"
        />
      </section>
    );
  }
  if (spec.home === "poster") {
    return (
      <section id="home" className="relative min-h-[88svh]">
        <ImageField
          ctx={ctx}
          path="pages.home.hero.image"
          label="Hero image URL"
          src={hero.image}
          className="absolute inset-0 h-full w-full"
          imgClassName="template-hero-zoom h-full w-full object-cover opacity-60"
        />
        <div className="pointer-events-none absolute inset-0 bg-black/50" />
        <div className="relative z-10 flex min-h-[88svh] flex-col justify-end px-6 py-16">
          <p className="text-xs font-semibold uppercase tracking-[0.32em] text-white/70">{spec.eyebrow}</p>
          <T
            ctx={ctx}
            as="h1"
            path="pages.home.hero.headline"
            label="Hero headline"
            fallback="#ffffff"
            className="mt-3 max-w-4xl font-[family-name:var(--font-display)] text-6xl leading-[0.9] font-semibold uppercase md:text-8xl"
          >
            {hero.headline}
          </T>
          <T
            ctx={ctx}
            path="pages.home.hero.subheadline"
            label="Hero subheadline"
            fallback="#ffffff"
            className="mt-5 max-w-lg text-base leading-7 text-white/80"
          >
            {hero.subheadline}
          </T>
          <Cta ctx={ctx} fallback={spec.ctaFallback} className="mt-8 inline-flex w-fit px-5 py-3 text-sm font-semibold uppercase tracking-[0.14em]">
            {hero.cta}
          </Cta>
          <ChangeHero ctx={ctx} />
        </div>
      </section>
    );
  }
  if (spec.home === "bar") {
    return (
      <section id="home">
        <ImageField
          ctx={ctx}
          path="pages.home.hero.image"
          label="Hero image URL"
          src={hero.image}
          className="aspect-[16/8] w-full"
          imgClassName="template-hero-zoom h-full w-full object-cover"
        />
        <div className="px-6 py-10" style={{ background: ctx.theme.primary }}>
          <div className="mx-auto max-w-6xl">
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[#1c1917]">{spec.eyebrow}</p>
            <T
              ctx={ctx}
              as="h1"
              path="pages.home.hero.headline"
              label="Hero headline"
              fallback="#1c1917"
              className="mt-2 font-[family-name:var(--font-display)] text-4xl font-semibold md:text-6xl"
            >
              {hero.headline}
            </T>
            <T
              ctx={ctx}
              path="pages.home.hero.subheadline"
              label="Hero subheadline"
              fallback="#1c1917"
              className="mt-3 max-w-xl text-sm leading-6"
            >
              {hero.subheadline}
            </T>
            <Cta
              ctx={ctx}
              background="#1c1917"
              fallback="#fafaf9"
              className="mt-5 inline-flex px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em]"
            >
              {hero.cta}
            </Cta>
          </div>
        </div>
      </section>
    );
  }
  return (
    <section id="home" className="px-6 py-16 md:py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-2">
        <HeroCopy ctx={ctx} spec={spec} hero={hero} />
        <ImageField
          ctx={ctx}
          path="pages.home.hero.image"
          label="Hero image URL"
          src={hero.image}
          className="aspect-[4/5] overflow-hidden rounded-[2rem]"
          imgClassName="template-hero-zoom h-full w-full object-cover"
        />
      </div>
    </section>
  );
}

function renderAbout(ctx, spec) {
  const base = `pages.${ctx.pageId}`;
  const page = ctx.page;
  const narrow = spec.home === "center";
  if (narrow) {
    return (
      <section id={ctx.pageId} className="px-6 py-20">
        <div className="mx-auto max-w-3xl">
          <ImageField
            ctx={ctx}
            path={`${base}.image`}
            label="About image"
            src={page.image}
            className="mb-10 aspect-[16/8] w-full overflow-hidden"
          />
          <T ctx={ctx} as="h1" path={`${base}.title`} label="About title" fallback={spec.ink} className="font-[family-name:var(--font-display)] text-4xl font-semibold">
            {page.title}
          </T>
          <T ctx={ctx} path={`${base}.body`} label="About text" kind="textarea" fallback={spec.ink} className="mt-6 text-lg leading-8 opacity-80">
            {page.body}
          </T>
        </div>
      </section>
    );
  }
  return (
    <section id={ctx.pageId} className="px-6 py-20">
      <div className="mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-2">
        <ImageField
          ctx={ctx}
          path={`${base}.image`}
          label="About image"
          src={page.image}
          className={`relative aspect-[4/5] overflow-hidden ${spec.light ? "" : "md:order-2"}`}
          imgClassName="tpl-img-zoom h-full w-full object-cover"
        />
        <div className={spec.light ? "" : "md:order-1"}>
          <T ctx={ctx} as="h1" path={`${base}.title`} label="About title" fallback={spec.ink} className="font-[family-name:var(--font-display)] text-4xl font-semibold md:text-5xl">
            {page.title}
          </T>
          <T ctx={ctx} path={`${base}.body`} label="About text" kind="textarea" fallback={spec.ink} className="mt-6 text-lg leading-8 opacity-80">
            {page.body}
          </T>
        </div>
      </div>
    </section>
  );
}

function ItemCopy({ ctx, base, index, ink, titleLabel, bodyLabel }) {
  return (
    <>
      <T ctx={ctx} as="h2" path={`${base}.items.${index}.title`} label={titleLabel} fallback={ink} className="text-xl font-semibold">
        {ctx.page.items[index].title}
      </T>
      <T ctx={ctx} path={`${base}.items.${index}.description`} label={bodyLabel} kind="textarea" fallback={ink} className="mt-2 text-sm leading-6 opacity-75">
        {ctx.page.items[index].description}
      </T>
    </>
  );
}

function renderMenu(ctx, spec) {
  const base = `pages.${ctx.pageId}`;
  const ink = spec.ink;
  const items = ctx.page.items || [];
  const title = (
    <T ctx={ctx} as="h1" path={`${base}.title`} label="Services title" fallback={ink} className="font-[family-name:var(--font-display)] text-4xl font-semibold">
      {ctx.page.title}
    </T>
  );
  if (spec.menu === "rows") {
    return (
      <section id={ctx.pageId} className="px-6 py-20">
        <div className="mx-auto max-w-4xl">
          {title}
          <div className="mt-10 divide-y divide-current/15 border-y border-current/15">
            {items.map((item, index) => (
              <div key={index} className="grid gap-3 py-6 md:grid-cols-[4rem_1fr]">
                <span className="font-[family-name:var(--font-display)] text-2xl" style={{ color: ctx.theme.primary }}>
                  0{index + 1}
                </span>
                <div>
                  <ItemCopy ctx={ctx} base={base} index={index} ink={ink} titleLabel="Item title" bodyLabel="Item details" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }
  if (spec.menu === "bars") {
    return (
      <section id={ctx.pageId} className="px-6 py-20">
        <div className="mx-auto max-w-6xl">
          <div className="mb-10">{title}</div>
          <div className="grid gap-5 md:grid-cols-3">
            {items.map((item, index) => (
              <article key={index} className="border-l-4 p-6" style={{ borderColor: ctx.theme.primary }}>
                <ItemCopy ctx={ctx} base={base} index={index} ink={ink} titleLabel="Item title" bodyLabel="Item details" />
              </article>
            ))}
          </div>
        </div>
      </section>
    );
  }
  if (spec.menu === "list") {
    return (
      <section id={ctx.pageId} className="px-6 py-20">
        <div className="mx-auto max-w-3xl">
          <div className="text-center">{title}</div>
          <div className="mt-10">
            {items.map((item, index) => (
              <article key={index} className="border-t border-current/15 py-8">
                <ItemCopy ctx={ctx} base={base} index={index} ink={ink} titleLabel="Item title" bodyLabel="Item details" />
              </article>
            ))}
          </div>
        </div>
      </section>
    );
  }
  if (spec.menu === "columns") {
    return (
      <section id={ctx.pageId} className="px-6 py-20">
        <div className="mx-auto max-w-6xl">
          {title}
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {items.map((item, index) => (
              <article key={index} className="border-t-2 pt-5" style={{ borderColor: ctx.theme.primary }}>
                <ItemCopy ctx={ctx} base={base} index={index} ink={ink} titleLabel="Item title" bodyLabel="Item details" />
              </article>
            ))}
          </div>
        </div>
      </section>
    );
  }
  if (spec.menu === "photos") {
    return (
      <section id={ctx.pageId} className="px-6 py-20">
        <div className="mx-auto max-w-6xl">
          <div className="mb-10">{title}</div>
          <div className="grid gap-6 md:grid-cols-3">
            {items.map((item, index) => (
              <article key={index}>
                <ImageField ctx={ctx} path={`${base}.items.${index}.image`} label="Item image" src={item.image} className="aspect-[4/3] w-full overflow-hidden" />
                <div className="mt-4">
                  <ItemCopy ctx={ctx} base={base} index={index} ink={ink} titleLabel="Item title" bodyLabel="Item details" />
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    );
  }
  if (spec.menu === "steps") {
    return (
      <section id={ctx.pageId} className="px-6 py-20">
        <div className="mx-auto max-w-5xl">
          {title}
          <div className="mt-12 space-y-10">
            {items.map((item, index) => (
              <article key={index} className="grid gap-6 border-b border-current/10 pb-10 md:grid-cols-[6rem_1fr]">
                <span className="font-[family-name:var(--font-display)] text-5xl font-semibold" style={{ color: ctx.theme.primary }}>
                  {String(index + 1).padStart(2, "0")}
                </span>
                <ItemCopy ctx={ctx} base={base} index={index} ink={ink} titleLabel="Item title" bodyLabel="Item details" />
              </article>
            ))}
          </div>
        </div>
      </section>
    );
  }
  return (
    <section id={ctx.pageId} className="px-6 py-20">
      <div className="mx-auto max-w-6xl">
        {title}
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {items.map((item, index) => (
            <article key={`${item.title}-${index}`} className={spec.light ? "overflow-hidden rounded-3xl bg-white shadow-sm" : "overflow-hidden bg-white/5"}>
              <ImageField ctx={ctx} path={`${base}.items.${index}.image`} label="Item image" src={item.image} className="aspect-[4/3] w-full" />
              <div className="p-6">
                <ItemCopy ctx={ctx} base={base} index={index} ink={ink} titleLabel="Item title" bodyLabel="Item details" />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function renderGallery(ctx, spec) {
  const base = `pages.${ctx.pageId}`;
  const items = ctx.page.items || [];
  const grid =
    spec.gallery === "wide"
      ? "mt-10 grid gap-4 md:grid-cols-2"
      : spec.gallery === "stack"
        ? "mt-10 flex flex-col gap-8"
        : spec.gallery === "feature"
          ? "mt-10 grid gap-4 md:grid-cols-3"
          : "mt-10 grid gap-4 sm:grid-cols-2 md:grid-cols-2";
  return (
    <section id={ctx.pageId} className="px-6 py-20">
      <div className="mx-auto max-w-6xl">
        <T ctx={ctx} as="h1" path={`${base}.title`} label="Gallery title" fallback={spec.ink} className="font-[family-name:var(--font-display)] text-4xl font-semibold">
          {ctx.page.title}
        </T>
        <div className={grid}>
          {items.map((item, index) => (
            <figure key={index} className={spec.gallery === "feature" && index === 0 ? "md:col-span-2" : ""}>
              <ImageField
                ctx={ctx}
                path={`${base}.items.${index}.image`}
                label="Gallery image URL"
                src={item.image}
                className={`block w-full overflow-hidden ${spec.gallery === "stack" ? "aspect-[16/9]" : "aspect-[4/3]"}`}
                imgClassName="tpl-img-zoom h-full w-full object-cover"
              />
              {item.caption ? (
                <T ctx={ctx} as="figcaption" path={`${base}.items.${index}.caption`} label="Caption" fallback={spec.ink} className="mt-2 text-xs uppercase tracking-[0.16em] opacity-70">
                  {item.caption}
                </T>
              ) : null}
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

const lightFooter = "border-t border-black/10 px-6 py-8 text-center text-sm text-black/60";
const darkFooter = "border-t border-white/10 px-6 py-8 text-center text-sm text-white/70";

function makeLayout(spec) {
  function VerticalLayout(props) {
    return (
      <TemplateChrome
        {...props}
        overlayNav={!spec.light}
        navWide
        footerClassName={spec.light ? lightFooter : darkFooter}
        renderSection={(ctx) => {
          if (ctx.pageType === "home") return renderHome(ctx, spec);
          if (ctx.pageType === "about") return renderAbout(ctx, spec);
          if (ctx.pageType === "menu") return renderMenu(ctx, spec);
          if (ctx.pageType === "gallery") return renderGallery(ctx, spec);
          if (ctx.pageType === "contact") {
            return (
              <ContactSection
                page={ctx.page}
                pageId={ctx.pageId}
                {...ctx}
                variant={spec.light ? "light" : "photo"}
              />
            );
          }
          return fallbackSection(ctx.pageType, ctx);
        }}
      />
    );
  }
  return VerticalLayout;
}

export const VERTICAL_LAYOUTS = Object.fromEntries(
  Object.entries(VERTICAL_LAYOUT_SPECS).map(([id, spec]) => [id, makeLayout(spec)]),
);
