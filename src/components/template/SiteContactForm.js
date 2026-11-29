"use client";

import { useState } from "react";
import { bookMeetingLabel, getBookMeetingHref } from "@/lib/booking";
import { onPrimaryText } from "./template-helpers";

const DEFAULT_EMAIL = "info@technonaire.com";

export default function SiteContactForm({
  theme = {},
  siteName = "",
  siteSlug = "",
  toEmail = DEFAULT_EMAIL,
  light = false,
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [bookMeeting, setBookMeeting] = useState(false);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const calendlyUrl = getBookMeetingHref();

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setStatus("");
    try {
      const res = await fetch("/api/site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          message,
          bookMeeting,
          siteName,
          siteSlug,
          toEmail: toEmail || DEFAULT_EMAIL,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not send message");
      setStatus(
        bookMeeting
          ? "Message sent — opening Calendly to book a meeting…"
          : "Message sent — thank you!",
      );
      if (bookMeeting && typeof window !== "undefined") {
        window.open(calendlyUrl, "_blank", "noopener,noreferrer");
      }
      setName("");
      setEmail("");
      setMessage("");
      setBookMeeting(false);
    } catch (err) {
      setStatus(err.message || "Could not send message");
    } finally {
      setBusy(false);
    }
  }

  const inputClass = light
    ? "w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-sm text-zinc-900 placeholder:text-zinc-500 outline-none transition focus:border-zinc-500"
    : "w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/50 outline-none transition focus:border-white/45 focus:bg-white/15";
  const quietText = light ? "text-zinc-800" : "text-white/85";
  const linkClass = light
    ? "text-sm font-semibold text-zinc-900 underline underline-offset-4"
    : "text-sm font-semibold text-white/90 underline underline-offset-4";
  const buttonLabel = onPrimaryText(theme.primary || "#14532d");

  return (
    <form onSubmit={handleSubmit} className="mt-8 max-w-xl space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <input
          required
          name="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          className={inputClass}
          disabled={busy}
        />
        <input
          required
          type="email"
          name="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Your email"
          className={inputClass}
          disabled={busy}
        />
      </div>
      <textarea
        required
        name="message"
        rows={4}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder={bookMeeting ? "Tell us when you’d like to meet…" : "How can we help?"}
        className={`${inputClass} resize-y`}
        disabled={busy}
      />
      <label className={`flex cursor-pointer items-center gap-2 text-sm ${quietText}`}>
        <input
          type="checkbox"
          checked={bookMeeting}
          onChange={(e) => setBookMeeting(e.target.checked)}
          className={`h-4 w-4 rounded ${light ? "border-zinc-400" : "border-white/30"}`}
          disabled={busy}
        />
        {bookMeetingLabel} (Calendly)
      </label>
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button
          type="submit"
          disabled={busy}
          className="rounded-full px-6 py-3 text-sm font-semibold transition hover:brightness-110 disabled:opacity-60"
          style={{ background: theme.primary || "#14532d", color: buttonLabel }}
        >
          {busy ? "Sending…" : bookMeeting ? "Send & open Calendly" : "Send message"}
        </button>
        <a
          href={calendlyUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={linkClass}
        >
          Or {bookMeetingLabel.toLowerCase()}
        </a>
        <a href={`mailto:${toEmail || DEFAULT_EMAIL}`} className={linkClass}>
          {toEmail || DEFAULT_EMAIL}
        </a>
      </div>
      {status ? <p className={`text-sm ${quietText}`}>{status}</p> : null}
    </form>
  );
}
