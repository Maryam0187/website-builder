"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import MessageThread from "@/components/messaging/MessageThread";
import MessageComposer from "@/components/messaging/MessageComposer";
import BrandLogo from "@/components/BrandLogo";

export default function AdminInboxPage() {
  const router = useRouter();
  const openedFromQuery = useRef(false);
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [thread, setThread] = useState(null);
  const [status, setStatus] = useState("");

  const loadList = useCallback(async () => {
    const auth = await fetch("/api/auth").then((r) => r.json());
    if (!auth.user || auth.user.role !== "admin") {
      router.replace("/login");
      return;
    }
    const res = await fetch("/api/conversations");
    const data = await res.json();
    if (res.ok) setConversations(data.conversations || []);
  }, [router]);

  const loadThread = useCallback(async (id) => {
    const res = await fetch(`/api/conversations/${id}`);
    const data = await res.json();
    if (res.ok) setThread(data);
  }, []);

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    if (openedFromQuery.current) return;
    const requested = Number(new URLSearchParams(window.location.search).get("c"));
    if (!Number.isFinite(requested) || requested <= 0) return;
    openedFromQuery.current = true;
    setActiveId(requested);
  }, []);

  useEffect(() => {
    if (activeId) loadThread(activeId);
  }, [activeId, loadThread]);

  async function send({ body, images }) {
    const res = await fetch(`/api/conversations/${activeId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body, images }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed");
    await loadThread(activeId);
    await loadList();
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#070f1f] text-zinc-900 md:flex-row">
      <aside className="flex w-full flex-col border-b border-white/10 bg-[#040b1a] text-white md:w-84 md:max-w-sm md:border-r md:border-b-0 md:w-[22rem]">
        <div className="border-b border-white/10 px-5 py-4">
          <BrandLogo href="/admin" subtitle="Inbox" compact />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Link href="/admin" className="text-xs font-medium text-cyan-200 hover:underline">
              ← Dashboard
            </Link>
            <Link href="/admin/settings" className="text-xs font-medium text-cyan-200 hover:underline">
              Settings
            </Link>
          </div>
          <p className="mt-2 text-xs text-blue-100">Contact chats from signed-in owners</p>
        </div>
        <ul className="max-h-[38vh] flex-1 overflow-y-auto md:max-h-none">
          {conversations.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => {
                  setActiveId(c.id);
                  setStatus("");
                }}
                className={`w-full border-b border-white/5 px-5 py-4 text-left transition hover:bg-white/5 ${
                  activeId === c.id ? "bg-white/10" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium">{c.websiteName || c.name}</p>
                  {c.unreadForAdmin > 0 && (
                    <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-[#04101f]">
                      {c.unreadForAdmin}
                    </span>
                  )}
                </div>
                <p className="mt-1 truncate text-xs text-blue-100">
                  {c.name}
                  {c.businessType ? ` · ${c.businessType}` : ""}
                  {c.lastMessage?.body ? ` · ${c.lastMessage.body}` : ""}
                </p>
                {c.siteId && (
                  <span className="mt-2 inline-flex rounded-full bg-emerald-400/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                    Site linked
                  </span>
                )}
              </button>
            </li>
          ))}
          {conversations.length === 0 && (
            <p className="p-5 text-sm text-blue-100">No conversations yet.</p>
          )}
        </ul>
      </aside>

      <section className="flex min-h-[60vh] flex-1 flex-col bg-white">
        {!activeId || !thread ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
            <p className="font-[family-name:var(--font-display)] text-2xl text-zinc-800">Select a conversation</p>
            <p className="max-w-sm text-sm text-zinc-500">
              Reply to owners who contacted you from their account.
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 bg-zinc-50 px-5 py-4">
              <div>
                <h2 className="text-lg font-semibold text-zinc-900">
                  {thread.conversation.websiteName || thread.conversation.name}
                </h2>
                <p className="text-xs text-zinc-500">
                  Contact: {thread.conversation.name}
                  {thread.conversation.email ? ` · ${thread.conversation.email}` : " · No email"}
                  {thread.conversation.businessType ? ` · ${thread.conversation.businessType}` : ""}
                  {thread.conversation.phone ? ` · ${thread.conversation.phone}` : ""}
                </p>
              </div>
              {thread.conversation.siteId ? (
                <Link
                  href="/admin"
                  className="rounded-full border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  Open dashboard
                </Link>
              ) : null}
            </div>
            <div className="min-h-0 flex-1 bg-[#f8fafc]">
              <MessageThread messages={thread.messages} />
            </div>
            <MessageComposer onSend={send} placeholder="Reply to the client…" />
            {status && (
              <p className="border-t border-emerald-100 bg-emerald-50 px-5 py-3 text-sm text-emerald-800">
                {status}
              </p>
            )}
          </>
        )}
      </section>
    </div>
  );
}
