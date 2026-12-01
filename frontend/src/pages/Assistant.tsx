import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Loader2, MessageSquarePlus, Send, Trash2 } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ErrorState, Spinner } from "@/components/ui/feedback";
import { useToast } from "@/components/ui/toast";
import { useFarms } from "@/contexts/FarmContext";
import { api, ApiError } from "@/services/api";
import type { ChatMessage, Conversation, Page } from "@/types";
import { cn } from "@/utils/cn";

const SUGGESTIONS = [
  "How many goats do I currently have?",
  "Which goats are expected to kid soon?",
  "Which animals need health attention?",
  "What were my expenses this month?",
  "How much profit have I made this year?",
  "What should I record when buying a new goat?",
];
const TAGS: Record<string, string> = { Recorded: "bg-forest-100 text-forest", Calculated: "bg-blue-100 text-blue-700", Guidance: "bg-gray-100 text-gray-700", Estimate: "bg-gold-100 text-gold-600" };

/** Highlights the [Recorded]/[Calculated]/[Guidance]/[Estimate] labels the assistant is instructed to use. */
function Rich({ text }: { text: string }) {
  const parts = text.split(/(\[(?:Recorded|Calculated|Guidance|Estimate)\])/g);
  return <p className="whitespace-pre-wrap text-sm leading-relaxed">{parts.map((p, i) => {
    const m = /^\[(Recorded|Calculated|Guidance|Estimate)\]$/.exec(p);
    return m ? <span key={i} className={cn("mr-1 rounded px-1.5 py-0.5 text-xs font-semibold", TAGS[m[1]])}>{m[1]}</span> : <React.Fragment key={i}>{p}</React.Fragment>;
  })}</p>;
}

export default function Assistant() {
  const { farmId } = useFarms();
  const qc = useQueryClient(); const toast = useToast();
  const [convId, setConvId] = React.useState<string>();
  const [input, setInput] = React.useState("");
  const [pending, setPending] = React.useState<string | null>(null);
  const [chatError, setChatError] = React.useState<string>();
  const endRef = React.useRef<HTMLDivElement>(null);

  const convs = useQuery({ queryKey: ["ai-conversations"], queryFn: () => api.get<Page<Conversation>>("/ai/conversations", { page_size: 50 }) });
  const detail = useQuery({ queryKey: ["ai-conversation", convId], queryFn: () => api.get<{ messages: ChatMessage[] }>(`/ai/conversations/${convId}`), enabled: !!convId });
  const messages = detail.data?.messages ?? [];

  const send = useMutation({
    mutationFn: (message: string) => api.post<{ conversation_id: string }>("/ai/chat", { message, conversation_id: convId, farm_id: farmId }),
    onSuccess: async (r) => {
      setConvId(r.conversation_id); setPending(null);
      await Promise.all([qc.invalidateQueries({ queryKey: ["ai-conversations"] }), qc.invalidateQueries({ queryKey: ["ai-conversation", r.conversation_id] })]);
    },
    onError: (e, message) => { setPending(null); setInput(message); setChatError(e instanceof ApiError ? e.message : "Something went wrong. Please try again."); },
  });
  const del = useMutation({
    mutationFn: (id: string) => api.del(`/ai/conversations/${id}`),
    onSuccess: (_, id) => { if (id === convId) setConvId(undefined); qc.invalidateQueries({ queryKey: ["ai-conversations"] }); toast.success("Conversation deleted"); },
  });

  React.useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages.length, pending]);

  const submit = (text: string) => {
    const t = text.trim(); if (!t || send.isPending) return;
    setChatError(undefined); setPending(t); setInput(""); send.mutate(t);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
      <Card className="hidden max-h-[75vh] overflow-y-auto p-2 lg:block">
        <Button variant="outline" className="mb-2 w-full" onClick={() => { setConvId(undefined); setChatError(undefined); }}><MessageSquarePlus className="h-4 w-4" />New chat</Button>
        {convs.isLoading ? <Spinner label="" /> : (convs.data?.items ?? []).map((c) => (
          <div key={c.id} className={cn("group flex items-center rounded-lg", c.id === convId ? "bg-forest-50" : "hover:bg-gray-50")}>
            <button className="min-h-[44px] flex-1 truncate px-3 text-left text-sm" onClick={() => { setConvId(c.id); setChatError(undefined); }}>{c.title}</button>
            <button aria-label={`Delete conversation ${c.title}`} className="p-2 text-gray-400 hover:text-red-600" onClick={() => del.mutate(c.id)}><Trash2 className="h-4 w-4" /></button>
          </div>))}
        {convs.data?.items.length === 0 && <p className="p-3 text-xs text-gray-500">Your conversations will appear here.</p>}
      </Card>

      <Card className="flex h-[75vh] flex-col">
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3">
          <h1 className="flex items-center gap-2 font-display text-lg font-bold"><Bot className="h-5 w-5 text-forest" aria-hidden />AI farming assistant</h1>
          <Button className="lg:hidden" size="sm" variant="outline" onClick={() => setConvId(undefined)}>New</Button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto p-5" aria-live="polite">
          {!convId && !pending && (
            <div className="mx-auto max-w-lg text-center">
              <div className="mx-auto mb-3 inline-flex rounded-full bg-forest-50 p-3"><Bot className="h-7 w-7 text-forest" /></div>
              <h2 className="text-lg font-bold">Ask about your farm</h2>
              <p className="mt-1 text-sm text-gray-600">I answer from your recorded data. Figures are calculated by the platform. I'm not a vet, so please consult one for urgent or serious animal health concerns.</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">{SUGGESTIONS.map((s) => <button key={s} onClick={() => submit(s)} className="min-h-[44px] rounded-full border border-gray-300 px-3 py-2 text-left text-sm hover:bg-forest-50">{s}</button>)}</div>
            </div>)}
          {convId && detail.isLoading && <Spinner />}
          {detail.error && <ErrorState error={detail.error} onRetry={() => detail.refetch()} />}
          {[...messages, ...(pending ? [{ id: "pending", role: "user" as const, content: pending, created_at: "" }] : [])].map((m) => (
            <div key={m.id} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
              <div className={cn("max-w-[85%] rounded-2xl px-4 py-3", m.role === "user" ? "bg-forest text-white" : "bg-gray-100 text-charcoal")}>
                {m.role === "user" ? <p className="whitespace-pre-wrap text-sm">{m.content}</p> : <Rich text={m.content} />}
              </div>
            </div>))}
          {send.isPending && <div className="flex justify-start"><div className="flex items-center gap-2 rounded-2xl bg-gray-100 px-4 py-3 text-sm text-gray-600"><Loader2 className="h-4 w-4 animate-spin" aria-hidden />Looking at your farm records…</div></div>}
          {chatError && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{chatError}</div>}
          <div ref={endRef} />
        </div>
        <form className="flex gap-2 border-t border-gray-100 p-3" onSubmit={(e) => { e.preventDefault(); submit(input); }}>
          <label htmlFor="chat" className="sr-only">Your question</label>
          <textarea id="chat" rows={1} maxLength={2000} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about your livestock, breeding, health or finances…"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(input); } }}
            className="min-h-[44px] flex-1 resize-none rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-forest focus:ring-1 focus:ring-forest" />
          <Button type="submit" disabled={!input.trim()} loading={send.isPending} aria-label="Send message"><Send className="h-4 w-4" /></Button>
        </form>
      </Card>
    </div>
  );
}
