"use client";

import React, { useState } from "react";
import { Send, Clock, MessageSquare, ArrowLeft } from "lucide-react";
import { Badge, Button, Card, Input, PageHeader, Select } from "../ui";

interface ConversationRow {
  id: string;
  normalizedPhone: string;
  displayName: string;
  lastMessagePreview: string;
  lastMessageAt: string;
  unreadCount: number;
  contact: { id: string; consentStatus: string; isSuppressed: boolean } | null;
}

interface MessageItem {
  id: string;
  direction: "INBOUND" | "OUTBOUND";
  messageType: string;
  body: string;
  status: string;
  createdAt: string;
}

export function InboxManager({
  initialConversations,
  approvedTemplates,
}: {
  initialConversations: ConversationRow[];
  approvedTemplates: Array<{ id: string; name: string; bodyText: string }>;
}) {
  const [conversations, setConversations] = useState<ConversationRow[]>(initialConversations);
  const [activeId, setActiveId] = useState<string>(initialConversations[0]?.id ?? "");
  const [mobileShowThread, setMobileShowThread] = useState(false);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [windowOpen, setWindowOpen] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState(approvedTemplates[0]?.id ?? "");
  const [error, setError] = useState("");

  const loadConversation = async (id: string) => {
    setActiveId(id);
    setMobileShowThread(true);
    setError("");
    const res = await fetch(`/api/messages?conversationId=${id}`);
    if (res.ok) {
      const json = (await res.json()) as {
        conversation: { messages: MessageItem[]; is24HourWindowOpen: boolean };
      };
      setMessages(json.conversation.messages);
      setWindowOpen(json.conversation.is24HourWindowOpen);
      setConversations((prev) =>
        prev.map((c) => (c.id === id ? { ...c, unreadCount: 0 } : c))
      );
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeId) return;
    setError("");
    const payload = windowOpen
      ? { conversationId: activeId, type: "TEXT", textBody: replyText }
      : { conversationId: activeId, type: "TEMPLATE", templateId: selectedTemplateId };

    const res = await fetch("/api/messages/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const json = (await res.json()) as { error?: { message?: string } };
      setError(json.error?.message || "Failed to send message");
      return;
    }

    setReplyText("");
    await loadConversation(activeId);
  };

  const handleSearch = async (q: string) => {
    const res = await fetch(`/api/messages?search=${encodeURIComponent(q)}`);
    if (res.ok) {
      const json = (await res.json()) as { items: ConversationRow[] };
      setConversations(json.items);
    }
  };

  const activeConv = conversations.find((c) => c.id === activeId);

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Marketing"
        title="Conversations Inbox"
        description="Customer WhatsApp threads via Meta Cloud API webhooks. Respects 24-hour service windows and automatic STOP opt-out."
      />

      <Card className="grid grid-cols-1 lg:grid-cols-12 overflow-hidden min-h-[540px]">
        {/* Thread List */}
        <div
          className={`lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-[#232936] flex flex-col ${
            mobileShowThread ? "hidden lg:flex" : "flex"
          }`}
        >
          <div className="p-3 border-b border-slate-100 dark:border-[#232936]">
            <Input
              type="search"
              onChange={(e) => void handleSearch(e.target.value)}
              placeholder="Search name or phone..."
              className="h-8 text-xs"
            />
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-[#232936]">
            {conversations.length === 0 ? (
              <div className="p-6 text-xs text-slate-500 text-center">
                No incoming WhatsApp conversations yet. Webhook events will appear here.
              </div>
            ) : (
              conversations.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => void loadConversation(c.id)}
                  className={`w-full text-left p-4 transition-colors ${
                    activeId === c.id
                      ? "bg-[#F5EFE6] dark:bg-[#C8A074]/15"
                      : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-sm truncate">{c.displayName}</span>
                    {c.unreadCount > 0 ? <Badge variant="gold">{c.unreadCount}</Badge> : null}
                  </div>
                  <p className="text-xs text-slate-500 font-mono">{c.normalizedPhone}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-1">
                    {c.lastMessagePreview}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Message Pane */}
        <div
          className={`lg:col-span-8 flex flex-col justify-between bg-[#F8FAFC] dark:bg-[#0B0D11] ${
            mobileShowThread ? "flex" : "hidden lg:flex"
          }`}
        >
          {!activeId ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-slate-500 text-sm gap-2">
              <MessageSquare className="w-8 h-8 text-slate-300 dark:text-slate-600" />
              Select a conversation to view messages.
            </div>
          ) : (
            <>
              <div className="p-3.5 sm:p-4 bg-white dark:bg-[#13161D] border-b border-slate-200 dark:border-[#232936] flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMobileShowThread(false)}
                    className="lg:hidden p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <span className="font-semibold">{activeConv?.displayName}</span>
                </div>
                <Badge variant={windowOpen ? "success" : "warning"}>
                  <Clock className="w-3 h-3" />
                  {windowOpen
                    ? "24h Service Window Open"
                    : "Window Closed — Template Required"}
                </Badge>
              </div>

              <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[380px]">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`max-w-md p-3 rounded-xl text-sm ${
                      m.direction === "OUTBOUND"
                        ? "ml-auto bg-[#2C1810] dark:bg-[#C8A074] text-white dark:text-[#0B0D11]"
                        : "bg-white dark:bg-[#13161D] border border-slate-200 dark:border-[#232936]"
                    }`}
                  >
                    <p>{m.body}</p>
                    <p className="text-[10px] opacity-60 mt-1">
                      {new Date(m.createdAt).toLocaleTimeString()} · {m.status}
                    </p>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleSend}
                className="p-3.5 sm:p-4 bg-white dark:bg-[#13161D] border-t border-slate-200 dark:border-[#232936] space-y-2"
              >
                {error ? <p className="text-xs text-red-600">{error}</p> : null}
                <div className="flex gap-2">
                  {windowOpen ? (
                    <Input
                      required
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write a reply..."
                    />
                  ) : (
                    <Select
                      value={selectedTemplateId}
                      onChange={(e) => setSelectedTemplateId(e.target.value)}
                    >
                      {approvedTemplates.map((t) => (
                        <option key={t.id} value={t.id}>
                          Template: {t.name}
                        </option>
                      ))}
                    </Select>
                  )}
                  <Button type="submit" size="md">
                    <Send className="w-3.5 h-3.5" /> Send
                  </Button>
                </div>
              </form>
            </>
          )}
        </div>
      </Card>
    </div>
  );
}
