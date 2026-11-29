"use client";

import Reveal from "../Reveal";
import TemplateChrome from "../TemplateChrome";
import { ContactSection, fallbackSection } from "../SharedSections";
import { textStyle, onPrimaryText } from "../template-helpers";

/**
 * US trade sites plus the website-portfolio studio.
 * Each export is its own layoutStyle. Editable copy always goes through textStyle.
 */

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

function Cta({
  ctx,
  href = "#menu",
  fallback = "#ffffff",
  className = "",
  fill = true,
  background,
  children,
}) {
  const path = "pages.home.hero.cta";
  const paint = background || ctx.theme.primary;
  const labelColor =
    fill && String(fallback).toLowerCase() === "#ffffff" ? onPrimaryText(paint) : fallback;
  return (
    <a
      href={href}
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

function ImageField({
  ctx,
  path,
  label,
  src,
  className = "",
  imgClassName = "h-full w-full object-cover",
  style,
}) {
  return (
    <button
      type="button"
      className={`${className} ${ctx.editable()}`.trim()}
      style={style}
      onClick={() => ctx.handle(path, label, "image")}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" className={imgClassName} />
    </button>
  );
}

function Inquire({ ctx }) {
  if (!ctx.page.commerce) return null;
  return (
    <button
      type="button"
      className="mt-3 text-xs font-semibold uppercase tracking-[0.16em]"
      style={{ color: ctx.theme.primary }}
      onClick={ctx.onCommerceClick}
    >
      Inquire to order
    </button>
  );
}

function renderTrade(ctx, parts) {
  const { pageType } = ctx;
  if (pageType === "home") return parts.home(ctx);
  if (pageType === "about") return parts.about(ctx);
  if (pageType === "menu") return parts.menu(ctx);
  if (pageType === "gallery") return parts.gallery(ctx);
  if (pageType === "contact") {
    return (
      <ContactSection page={ctx.page} pageId={ctx.pageId} {...ctx} variant={parts.contact || "photo"} />
    );
  }
  return fallbackSection(pageType, ctx);
}

function shell(chrome, parts) {
  return function TradeLayout(props) {
    return (
      <TemplateChrome
        {...chrome}
        {...props}
        renderSection={(ctx) => renderTrade(ctx, parts)}
      />
    );
  };
}

function aboutSplit(ctx, { ink, mutedClass, flip = false }) {
  const base = `pages.${ctx.pageId}`;
  const page = ctx.page;
  return (
    <section id={ctx.pageId} className="px-6 py-20">
      <div className="mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-2">
        <ImageField
          ctx={ctx}
          path={`${base}.image`}
          label="About image"
          src={page.image}
          className={`relative aspect-[4/5] overflow-hidden ${flip ? "md:order-2" : ""}`}
          imgClassName="tpl-img-zoom h-full w-full object-cover"
        />
        <div className={flip ? "md:order-1" : ""}>
          <Reveal>
            <T
              ctx={ctx}
              as="h1"
              path={`${base}.title`}
              label="About title"
              fallback={ink}
              className="font-[family-name:var(--font-display)] text-4xl font-semibold md:text-5xl"
            >
              {page.title}
            </T>
            <T
              ctx={ctx}
              path={`${base}.body`}
              label="About text"
              kind="textarea"
              fallback={ink}
              className={`mt-6 text-lg leading-8 ${mutedClass}`}
            >
              {page.body}
            </T>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function aboutNarrow(ctx, { ink, mutedClass }) {
  const base = `pages.${ctx.pageId}`;
  const page = ctx.page;
  return (
    <section id={ctx.pageId} className="px-6 py-24">
      <div className="mx-auto max-w-3xl">
        <ImageField
          ctx={ctx}
          path={`${base}.image`}
          label="About image"
          src={page.image}
          className="mb-10 aspect-[16/8] w-full overflow-hidden"
          imgClassName="h-full w-full object-cover"
        />
        <T
          ctx={ctx}
          as="h1"
          path={`${base}.title`}
          label="About title"
          fallback={ink}
          className="font-[family-name:var(--font-display)] text-4xl font-semibold"
        >
          {page.title}
        </T>
        <T
          ctx={ctx}
          path={`${base}.body`}
          label="About text"
          kind="textarea"
          fallback={ink}
          className={`mt-6 text-lg leading-8 ${mutedClass}`}
        >
          {page.body}
        </T>
      </div>
    </section>
  );
}

function galleryBlock(ctx, { ink, layout = "grid" }) {
  const base = `pages.${ctx.pageId}`;
  const items = ctx.page.items || [];
  const grid =
    layout === "wide"
      ? "mt-10 grid gap-4 md:grid-cols-2"
      : layout === "stack"
        ? "mt-10 flex flex-col gap-8"
        : layout === "feature"
          ? "mt-10 grid gap-4 md:grid-cols-3"
          : "mt-10 grid gap-4 sm:grid-cols-2 md:grid-cols-3";
  return (
    <section id={ctx.pageId} className="px-6 py-20">
      <div className="mx-auto max-w-6xl">
        <T
          ctx={ctx}
          as="h1"
          path={`${base}.title`}
          label="Gallery title"
          fallback={ink}
          className="font-[family-name:var(--font-display)] text-4xl font-semibold"
        >
          {ctx.page.title}
        </T>
        <div className={grid}>
          {items.map((item, index) => (
            <figure
              key={index}
              className={layout === "feature" && index === 0 ? "md:col-span-2" : ""}
            >
              <ImageField
                ctx={ctx}
                path={`${base}.items.${index}.image`}
                label="Gallery image URL"
                src={item.image}
                className={`block w-full overflow-hidden ${layout === "stack" ? "aspect-[16/9]" : "aspect-[4/3]"}`}
                imgClassName="tpl-img-zoom h-full w-full object-cover"
              />
              {item.caption ? (
                <T
                  ctx={ctx}
                  as="figcaption"
                  path={`${base}.items.${index}.caption`}
                  label="Caption"
                  fallback={ink}
                  className="mt-2 text-left text-xs uppercase tracking-[0.16em] opacity-70"
                >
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

function homeFresh(ctx) {
  const hero = ctx.page.hero || {};
  const ink = "#14332c";
  return (
    <section id="home" className="px-6 py-16 md:py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: ctx.theme.primary }}>
            House cleaning
          </p>
          <T
            ctx={ctx}
            as="h1"
            path="pages.home.hero.headline"
            label="Hero headline"
            fallback={ink}
            className="mt-4 font-[family-name:var(--font-display)] text-5xl leading-[1.02] font-semibold md:text-6xl"
          >
            {hero.headline}
          </T>
          <T
            ctx={ctx}
            path="pages.home.hero.subheadline"
            label="Hero subheadline"
            fallback={ink}
            className="mt-5 max-w-md text-lg leading-8 opacity-80"
          >
            {hero.subheadline}
          </T>
          <Cta ctx={ctx} className="mt-8 inline-flex rounded-full px-6 py-3 text-sm font-semibold">
            {hero.cta}
          </Cta>
        </div>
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

function menuFresh(ctx) {
  const base = `pages.${ctx.pageId}`;
  const ink = "#14332c";
  const items = ctx.page.items || [];
  return (
    <section id={ctx.pageId} className="px-6 py-20">
      <div className="mx-auto max-w-6xl">
        <T
          ctx={ctx}
          as="h1"
          path={`${base}.title`}
          label="Packages title"
          fallback={ink}
          className="font-[family-name:var(--font-display)] text-4xl font-semibold"
        >
          {ctx.page.title}
        </T>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {items.map((item, index) => (
            <article key={index} className="overflow-hidden rounded-3xl bg-white shadow-sm">
              <ImageField
                ctx={ctx}
                path={`${base}.items.${index}.image`}
                label="Package image"
                src={item.image}
                className="aspect-[4/3] w-full"
              />
              <div className="p-6">
                <T
                  ctx={ctx}
                  as="h2"
                  path={`${base}.items.${index}.title`}
                  label="Package name"
                  fallback={ink}
                  className="text-xl font-semibold"
                >
                  {item.title}
                </T>
                <T
                  ctx={ctx}
                  path={`${base}.items.${index}.description`}
                  label="Package details"
                  kind="textarea"
                  fallback={ink}
                  className="mt-2 text-sm leading-6 opacity-70"
                >
                  {item.description}
                </T>
                <Inquire ctx={ctx} />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function homePitch(ctx) {
  const hero = ctx.page.hero || {};
  const ink = "#faf7f2";
  return (
    <section id="home" className="relative min-h-[88svh]">
      <ImageField
        ctx={ctx}
        path="pages.home.hero.image"
        label="Hero image URL"
        src={hero.image}
        className="absolute inset-0 h-full w-full"
        imgClassName="template-hero-zoom h-full w-full object-cover"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1c1410] via-[#1c1410]/50 to-[#1c1410]/10" />
      <div className="relative z-10 mx-auto flex min-h-[88svh] max-w-6xl items-end px-6 py-16">
        <div className="max-w-2xl border-t-4 pt-6" style={{ borderColor: ctx.theme.primary }}>
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-white/70">Roofing</p>
          <T
            ctx={ctx}
            as="h1"
            path="pages.home.hero.headline"
            label="Hero headline"
            fallback={ink}
            className="mt-3 font-[family-name:var(--font-display)] text-5xl font-semibold md:text-7xl"
          >
            {hero.headline}
          </T>
          <T
            ctx={ctx}
            path="pages.home.hero.subheadline"
            label="Hero subheadline"
            fallback={ink}
            className="mt-4 max-w-xl text-lg leading-8 text-white/80"
          >
            {hero.subheadline}
          </T>
          <Cta ctx={ctx} className="mt-8 inline-flex px-5 py-3 text-sm font-semibold uppercase tracking-[0.14em]">
            {hero.cta}
          </Cta>
          {ctx.editMode ? (
            <button
              type="button"
              className="mt-4 block text-left text-xs text-white/80 underline"
              onClick={() => ctx.handle("pages.home.hero.image", "Hero image URL", "image")}
            >
              Change hero image
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function menuPitch(ctx) {
  const base = `pages.${ctx.pageId}`;
  const ink = "#faf7f2";
  const items = ctx.page.items || [];
  return (
    <section id={ctx.pageId} className="px-6 py-20">
      <div className="mx-auto max-w-4xl">
        <T
          ctx={ctx}
          as="h1"
          path={`${base}.title`}
          label="Services title"
          fallback={ink}
          className="font-[family-name:var(--font-display)] text-4xl font-semibold"
        >
          {ctx.page.title}
        </T>
        <div className="mt-10 divide-y divide-white/15 border-y border-white/15">
          {items.map((item, index) => (
            <div key={index} className="grid gap-4 py-6 md:grid-cols-[4rem_1fr]">
              <span className="font-[family-name:var(--font-display)] text-2xl" style={{ color: ctx.theme.primary }}>
                0{index + 1}
              </span>
              <div>
                <T
                  ctx={ctx}
                  as="h2"
                  path={`${base}.items.${index}.title`}
                  label="Service name"
                  fallback={ink}
                  className="text-2xl font-semibold"
                >
                  {item.title}
                </T>
                <T
                  ctx={ctx}
                  path={`${base}.items.${index}.description`}
                  label="Service details"
                  kind="textarea"
                  fallback={ink}
                  className="mt-2 text-sm leading-6 opacity-70"
                >
                  {item.description}
                </T>
                <Inquire ctx={ctx} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function homePipe(ctx) {
  const hero = ctx.page.hero || {};
  const ink = "#e8f1f8";
  return (
    <section id="home" className="grid min-h-[80svh] md:grid-cols-[0.9fr_1.1fr]">
      <ImageField
        ctx={ctx}
        path="pages.home.hero.image"
        label="Hero image URL"
        src={hero.image}
        className="min-h-[320px]"
        imgClassName="template-hero-zoom h-full w-full object-cover"
      />
      <div className="flex flex-col justify-center px-6 py-16 md:px-14">
        <p className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: ctx.theme.primary }}>
          Plumbing
        </p>
        <T
          ctx={ctx}
          as="h1"
          path="pages.home.hero.headline"
          label="Hero headline"
          fallback={ink}
          className="mt-4 font-[family-name:var(--font-display)] text-5xl font-semibold md:text-6xl"
        >
          {hero.headline}
        </T>
        <T
          ctx={ctx}
          path="pages.home.hero.subheadline"
          label="Hero subheadline"
          fallback={ink}
          className="mt-5 max-w-md text-lg leading-8 opacity-80"
        >
          {hero.subheadline}
        </T>
        <Cta ctx={ctx} fallback="#0c1929" className="mt-8 inline-flex w-fit px-5 py-3 text-sm font-semibold">
          {hero.cta}
        </Cta>
      </div>
    </section>
  );
}

function menuPipe(ctx) {
  const base = `pages.${ctx.pageId}`;
  const ink = "#e8f1f8";
  const items = ctx.page.items || [];
  return (
    <section id={ctx.pageId} className="px-6 py-20">
      <div className="mx-auto max-w-6xl">
        <T
          ctx={ctx}
          as="h1"
          path={`${base}.title`}
          label="Services title"
          fallback={ink}
          className="mb-10 font-[family-name:var(--font-display)] text-4xl font-semibold"
        >
          {ctx.page.title}
        </T>
      <div className="grid gap-5 md:grid-cols-3">
        {items.map((item, index) => (
          <article key={index} className="border-l-4 bg-white/5 p-6" style={{ borderColor: ctx.theme.primary }}>
            <T
              ctx={ctx}
              as="h2"
              path={`${base}.items.${index}.title`}
              label="Service name"
              fallback={ink}
              className="text-2xl font-semibold"
            >
              {item.title}
            </T>
            <T
              ctx={ctx}
              path={`${base}.items.${index}.description`}
              label="Service details"
              kind="textarea"
              fallback={ink}
              className="mt-3 text-sm leading-6 opacity-75"
            >
              {item.description}
            </T>
            <Inquire ctx={ctx} />
          </article>
        ))}
      </div>
      </div>
    </section>
  );
}

function homeCounsel(ctx) {
  const hero = ctx.page.hero || {};
  const ink = "#1c1917";
  return (
    <section id="home" className="px-6 py-20">
      <div className="mx-auto max-w-3xl text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.35em]" style={{ color: ctx.theme.primary }}>
          Counsel
        </p>
        <T
          ctx={ctx}
          as="h1"
          path="pages.home.hero.headline"
          label="Hero headline"
          fallback={ink}
          className="mt-6 font-[family-name:var(--font-display)] text-5xl font-semibold md:text-7xl"
        >
          {hero.headline}
        </T>
        <div className="mx-auto mt-6 h-px w-16" style={{ background: ctx.theme.primary }} />
        <T
          ctx={ctx}
          path="pages.home.hero.subheadline"
          label="Hero subheadline"
          fallback={ink}
          className="mx-auto mt-6 max-w-xl text-lg leading-8 opacity-80"
        >
          {hero.subheadline}
        </T>
        <Cta
          ctx={ctx}
          fill={false}
          fallback={ctx.theme.primary}
          className="mt-8 inline-flex border px-6 py-3 text-xs font-semibold uppercase tracking-[0.2em]"
        >
          {hero.cta}
        </Cta>
      </div>
      <ImageField
        ctx={ctx}
        path="pages.home.hero.image"
        label="Hero image URL"
        src={hero.image}
        className="mx-auto mt-14 aspect-[16/7] max-w-5xl overflow-hidden"
        imgClassName="h-full w-full object-cover"
      />
    </section>
  );
}

function menuCounsel(ctx) {
  const base = `pages.${ctx.pageId}`;
  const ink = "#1c1917";
  const items = ctx.page.items || [];
  return (
    <section id={ctx.pageId} className="px-6 py-20">
      <div className="mx-auto max-w-3xl">
        <T
          ctx={ctx}
          as="h1"
          path={`${base}.title`}
          label="Practice title"
          fallback={ink}
          className="text-center font-[family-name:var(--font-display)] text-4xl font-semibold"
        >
          {ctx.page.title}
        </T>
        <ol className="mt-12">
          {items.map((item, index) => (
            <li key={index} className="border-t border-black/10 py-8">
              <T
                ctx={ctx}
                as="h2"
                path={`${base}.items.${index}.title`}
                label="Practice area"
                fallback={ink}
                className="font-[family-name:var(--font-display)] text-3xl font-semibold"
              >
                {item.title}
              </T>
              <T
                ctx={ctx}
                path={`${base}.items.${index}.description`}
                label="Practice details"
                kind="textarea"
                fallback={ink}
                className="mt-3 max-w-xl text-base leading-7 opacity-75"
              >
                {item.description}
              </T>
              <Inquire ctx={ctx} />
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function homeClimate(ctx) {
  const hero = ctx.page.hero || {};
  const ink = "#e2e8f0";
  return (
    <section id="home">
      <div className="mx-auto max-w-6xl px-6 py-16">
        <p className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: ctx.theme.primary }}>
          Heating & cooling
        </p>
        <T
          ctx={ctx}
          as="h1"
          path="pages.home.hero.headline"
          label="Hero headline"
          fallback={ink}
          className="mt-4 max-w-3xl font-[family-name:var(--font-display)] text-5xl font-semibold md:text-6xl"
        >
          {hero.headline}
        </T>
        <T
          ctx={ctx}
          path="pages.home.hero.subheadline"
          label="Hero subheadline"
          fallback={ink}
          className="mt-5 max-w-xl text-lg leading-8 opacity-80"
        >
          {hero.subheadline}
        </T>
        <Cta ctx={ctx} fallback="#0f172a" className="mt-8 inline-flex px-5 py-3 text-sm font-semibold">
          {hero.cta}
        </Cta>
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

function menuClimate(ctx) {
  const base = `pages.${ctx.pageId}`;
  const ink = "#e2e8f0";
  const items = ctx.page.items || [];
  return (
    <section id={ctx.pageId} className="px-6 py-20">
      <div className="mx-auto max-w-6xl">
        <T
          ctx={ctx}
          as="h1"
          path={`${base}.title`}
          label="Services title"
          fallback={ink}
          className="font-[family-name:var(--font-display)] text-4xl font-semibold"
        >
          {ctx.page.title}
        </T>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {items.map((item, index) => (
            <article key={index} className="border-t-2 pt-5" style={{ borderColor: ctx.theme.primary }}>
              <T
                ctx={ctx}
                as="h2"
                path={`${base}.items.${index}.title`}
                label="Service name"
                fallback={ink}
                className="text-2xl font-semibold"
              >
                {item.title}
              </T>
              <T
                ctx={ctx}
                path={`${base}.items.${index}.description`}
                label="Service details"
                kind="textarea"
                fallback={ink}
                className="mt-3 text-sm leading-6 opacity-75"
              >
                {item.description}
              </T>
              <Inquire ctx={ctx} />
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function homeGarage(ctx) {
  const hero = ctx.page.hero || {};
  const ink = "#fafafa";
  return (
    <section id="home" className="relative min-h-[90svh]">
      <ImageField
        ctx={ctx}
        path="pages.home.hero.image"
        label="Hero image URL"
        src={hero.image}
        className="absolute inset-0 h-full w-full"
        imgClassName="template-hero-zoom h-full w-full object-cover opacity-70"
      />
      <div className="pointer-events-none absolute inset-0 bg-black/45" />
      <div className="relative z-10 flex min-h-[90svh] flex-col justify-end px-6 py-16">
        <p className="text-xs font-semibold uppercase tracking-[0.32em] text-white/70">Auto repair</p>
        <T
          ctx={ctx}
          as="h1"
          path="pages.home.hero.headline"
          label="Hero headline"
          fallback={ink}
          className="mt-3 max-w-4xl font-[family-name:var(--font-display)] text-6xl leading-[0.9] font-semibold uppercase md:text-8xl"
        >
          {hero.headline}
        </T>
        <div className="mt-5 h-1 w-24" style={{ background: ctx.theme.primary }} />
        <T
          ctx={ctx}
          path="pages.home.hero.subheadline"
          label="Hero subheadline"
          fallback={ink}
          className="mt-5 max-w-lg text-base leading-7 text-white/80"
        >
          {hero.subheadline}
        </T>
        <Cta ctx={ctx} className="mt-8 inline-flex w-fit px-5 py-3 text-sm font-semibold uppercase tracking-[0.14em]">
          {hero.cta}
        </Cta>
        {ctx.editMode ? (
          <button
            type="button"
            className="mt-4 text-left text-xs text-white/80 underline"
            onClick={() => ctx.handle("pages.home.hero.image", "Hero image URL", "image")}
          >
            Change hero image
          </button>
        ) : null}
      </div>
    </section>
  );
}

function menuGarage(ctx) {
  const base = `pages.${ctx.pageId}`;
  const ink = "#fafafa";
  const items = ctx.page.items || [];
  return (
    <section id={ctx.pageId} className="px-6 py-20">
      <div className="mx-auto max-w-6xl">
        <T
          ctx={ctx}
          as="h1"
          path={`${base}.title`}
          label="Services title"
          fallback={ink}
          className="mb-10 font-[family-name:var(--font-display)] text-4xl font-semibold"
        >
          {ctx.page.title}
        </T>
      <div className="grid gap-6 md:grid-cols-3">
        {items.map((item, index) => (
          <article key={index} className="overflow-hidden bg-white/5">
            <ImageField
              ctx={ctx}
              path={`${base}.items.${index}.image`}
              label="Service image"
              src={item.image}
              className="aspect-[16/10] w-full"
            />
            <div className="p-5">
              <T
                ctx={ctx}
                as="h2"
                path={`${base}.items.${index}.title`}
                label="Service name"
                fallback={ink}
                className="text-xl font-semibold uppercase tracking-wide"
              >
                {item.title}
              </T>
              <T
                ctx={ctx}
                path={`${base}.items.${index}.description`}
                label="Service details"
                kind="textarea"
                fallback={ink}
                className="mt-2 text-sm leading-6 opacity-70"
              >
                {item.description}
              </T>
              <Inquire ctx={ctx} />
            </div>
          </article>
        ))}
      </div>
      </div>
    </section>
  );
}

function homeBuild(ctx) {
  const hero = ctx.page.hero || {};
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
      <div className="px-6 py-10" style={{ background: ctx.theme.primary, color: "#1c1917" }}>
        <div className="mx-auto flex max-w-6xl flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.28em]">General contractor</p>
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
          </div>
          <div className="max-w-sm">
            <T
              ctx={ctx}
              path="pages.home.hero.subheadline"
              label="Hero subheadline"
              fallback="#1c1917"
              className="text-sm leading-6"
            >
              {hero.subheadline}
            </T>
            <Cta
              ctx={ctx}
              background="#1c1917"
              fallback="#fafaf9"
              className="mt-4 inline-flex px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em]"
            >
              {hero.cta}
            </Cta>
          </div>
        </div>
      </div>
    </section>
  );
}

function menuBuild(ctx) {
  const base = `pages.${ctx.pageId}`;
  const ink = "#fafaf9";
  const items = ctx.page.items || [];
  return (
    <section id={ctx.pageId} className="px-6 py-20">
      <div className="mx-auto max-w-5xl">
        <T
          ctx={ctx}
          as="h1"
          path={`${base}.title`}
          label="Work title"
          fallback={ink}
          className="font-[family-name:var(--font-display)] text-4xl font-semibold"
        >
          {ctx.page.title}
        </T>
        <div className="mt-12 space-y-10">
          {items.map((item, index) => (
            <article key={index} className="grid gap-6 border-b border-white/10 pb-10 md:grid-cols-[7rem_1fr]">
              <span className="font-[family-name:var(--font-display)] text-5xl font-semibold" style={{ color: ctx.theme.primary }}>
                {String(index + 1).padStart(2, "0")}
              </span>
              <div>
                <T
                  ctx={ctx}
                  as="h2"
                  path={`${base}.items.${index}.title`}
                  label="Scope name"
                  fallback={ink}
                  className="text-3xl font-semibold"
                >
                  {item.title}
                </T>
                <T
                  ctx={ctx}
                  path={`${base}.items.${index}.description`}
                  label="Scope details"
                  kind="textarea"
                  fallback={ink}
                  className="mt-3 max-w-xl text-base leading-7 opacity-75"
                >
                  {item.description}
                </T>
                <Inquire ctx={ctx} />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function homeStudio(ctx) {
  const hero = ctx.page.hero || {};
  const ink = "#18181b";
  return (
    <section id="home" className="px-6 py-16 md:py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-14 md:grid-cols-[1.15fr_0.85fr]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.28em]" style={{ color: ctx.theme.primary }}>
            Web studio
          </p>
          <T
            ctx={ctx}
            as="h1"
            path="pages.home.hero.headline"
            label="Hero headline"
            fallback={ink}
            className="mt-4 font-[family-name:var(--font-display)] text-5xl leading-[1.02] font-semibold md:text-7xl"
          >
            {hero.headline}
          </T>
          <T
            ctx={ctx}
            path="pages.home.hero.subheadline"
            label="Hero subheadline"
            fallback={ink}
            className="mt-5 max-w-md text-lg leading-8 opacity-75"
          >
            {hero.subheadline}
          </T>
          <Cta ctx={ctx} className="mt-8 inline-flex rounded-full px-6 py-3 text-sm font-semibold">
            {hero.cta}
          </Cta>
        </div>
        <div className="flex flex-col items-center">
          <ImageField
            ctx={ctx}
            path="pages.home.hero.image"
            label="Profile photo"
            src={hero.image}
            className="h-72 w-72 overflow-hidden rounded-full border-4 md:h-80 md:w-80"
            style={{ borderColor: ctx.theme.primary }}
            imgClassName="h-full w-full object-cover object-[center_18%]"
          />
          {ctx.editMode ? (
            <button
              type="button"
              className="mt-4 text-xs underline"
              style={{ color: ctx.theme.primary }}
              onClick={() => ctx.handle("pages.home.hero.image", "Profile photo", "image")}
            >
              Change profile photo
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function menuStudio(ctx) {
  const base = `pages.${ctx.pageId}`;
  const ink = "#18181b";
  const items = ctx.page.items || [];
  return (
    <section id={ctx.pageId} className="px-6 py-20">
      <div className="mx-auto max-w-5xl">
        <T
          ctx={ctx}
          as="h1"
          path={`${base}.title`}
          label="Case studies title"
          fallback={ink}
          className="font-[family-name:var(--font-display)] text-4xl font-semibold"
        >
          {ctx.page.title}
        </T>
        <div className="mt-12 space-y-12">
          {items.map((item, index) => (
            <article key={index} className="grid items-center gap-6 md:grid-cols-[1.3fr_0.7fr]">
              <ImageField
                ctx={ctx}
                path={`${base}.items.${index}.image`}
                label="Project image"
                src={item.image}
                className="aspect-[16/10] w-full overflow-hidden bg-zinc-100"
              />
              <div>
                <T
                  ctx={ctx}
                  as="h2"
                  path={`${base}.items.${index}.title`}
                  label="Project name"
                  fallback={ink}
                  className="text-2xl font-semibold"
                >
                  {item.title}
                </T>
                <T
                  ctx={ctx}
                  path={`${base}.items.${index}.description`}
                  label="Project details"
                  kind="textarea"
                  fallback={ink}
                  className="mt-3 text-sm leading-6 opacity-70"
                >
                  {item.description}
                </T>
                <Inquire ctx={ctx} />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

const lightFooter = "border-t border-black/10 px-6 py-8 text-center text-sm text-black/60";
const darkFooter = "border-t border-white/10 px-6 py-8 text-center text-sm text-white/70";

export const FreshLayout = shell(
  { overlayNav: false, footerClassName: lightFooter },
  {
    home: homeFresh,
    about: (ctx) => aboutSplit(ctx, { ink: "#14332c", mutedClass: "opacity-80" }),
    menu: menuFresh,
    gallery: (ctx) => galleryBlock(ctx, { ink: "#14332c" }),
    contact: "light",
  },
);

export const PitchLayout = shell(
  { overlayNav: true, footerClassName: darkFooter },
  {
    home: homePitch,
    about: (ctx) => aboutSplit(ctx, { ink: "#faf7f2", mutedClass: "opacity-80", flip: true }),
    menu: menuPitch,
    gallery: (ctx) => galleryBlock(ctx, { ink: "#faf7f2", layout: "wide" }),
    contact: "photo",
  },
);

export const PipeLayout = shell(
  { overlayNav: true, navWide: true, footerClassName: darkFooter },
  {
    home: homePipe,
    about: (ctx) => aboutSplit(ctx, { ink: "#e8f1f8", mutedClass: "opacity-80" }),
    menu: menuPipe,
    gallery: (ctx) => galleryBlock(ctx, { ink: "#e8f1f8" }),
    contact: "photo",
  },
);

export const CounselLayout = shell(
  { overlayNav: false, footerClassName: lightFooter },
  {
    home: homeCounsel,
    about: (ctx) => aboutNarrow(ctx, { ink: "#1c1917", mutedClass: "opacity-80" }),
    menu: menuCounsel,
    gallery: (ctx) => galleryBlock(ctx, { ink: "#1c1917", layout: "wide" }),
    contact: "light",
  },
);

export const ClimateLayout = shell(
  { overlayNav: true, navWide: true, footerClassName: darkFooter },
  {
    home: homeClimate,
    about: (ctx) => aboutSplit(ctx, { ink: "#e2e8f0", mutedClass: "opacity-80", flip: true }),
    menu: menuClimate,
    gallery: (ctx) => galleryBlock(ctx, { ink: "#e2e8f0" }),
    contact: "photo",
  },
);

export const GarageLayout = shell(
  { overlayNav: true, footerClassName: darkFooter },
  {
    home: homeGarage,
    about: (ctx) => aboutSplit(ctx, { ink: "#fafafa", mutedClass: "opacity-80" }),
    menu: menuGarage,
    gallery: (ctx) => galleryBlock(ctx, { ink: "#fafafa" }),
    contact: "photo",
  },
);

export const BuildLayout = shell(
  { overlayNav: true, navWide: true, footerClassName: darkFooter },
  {
    home: homeBuild,
    about: (ctx) => aboutSplit(ctx, { ink: "#fafaf9", mutedClass: "opacity-80" }),
    menu: menuBuild,
    gallery: (ctx) => galleryBlock(ctx, { ink: "#fafaf9", layout: "feature" }),
    contact: "photo",
  },
);

export const StudioLayout = shell(
  { overlayNav: false, navWide: true, footerClassName: lightFooter },
  {
    home: homeStudio,
    about: (ctx) => aboutSplit(ctx, { ink: "#18181b", mutedClass: "opacity-80", flip: true }),
    menu: menuStudio,
    gallery: (ctx) => galleryBlock(ctx, { ink: "#18181b", layout: "stack" }),
    contact: "light",
  },
);
