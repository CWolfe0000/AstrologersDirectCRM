"use client";

import * as React from "react";
import { FileText, Loader2, Paperclip, Send, X } from "lucide-react";
import { contentTypeFor, uploadFile, type UploadResult } from "@/lib/upload";
import { ALLOWED_TYPES } from "@/lib/media-types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export type MsgFile = { name: string; contentType: string; size: number };
export type Msg = { id: string; from: "practitioner" | "client"; body: string; at: string; readAt: string | null; files?: MsgFile[] };
/** A file that has finished uploading and is waiting to be sent. */
export type Outgoing = MsgFile & { key: string };

const MAX_FILES = 5;
const MAX_BYTES = 50 * 1024 ** 2;
const sizeLabel = (n: number) => (n >= 1024 ** 2 ? `${(n / 1024 ** 2).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const fileUrl = (id: string, i: number, download = false) => `/api/v1/messages/${encodeURIComponent(id)}/file?i=${i}${download ? "&download=1" : ""}`;

const dayLabel = (iso: string) => new Date(iso).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

/** A message thread with a composer: my messages on the right, theirs on the left. */
export function Conversation({ messages, me, theirName, onSend, disabled, placeholder, uploadStart }: { messages: Msg[]; me: "practitioner" | "client"; theirName: string; onSend: (body: string, files: Outgoing[]) => Promise<void>; disabled?: string | null; placeholder?: string; uploadStart?: { path: string; extra?: Record<string, string> } }) {
  const [draft, setDraft] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const end = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [messages.length]);
  const lastMine = [...messages].reverse().find((m) => m.from === me);
  const [files, setFiles] = React.useState<Outgoing[]>([]);
  const [uploading, setUploading] = React.useState<{ name: string; pct: number } | null>(null);
  const picker = React.useRef<HTMLInputElement>(null);
  const attach = async (list: FileList | null) => {
    if (!list?.length) return;
    setError(null);
    let have = files.length;
    for (const f of Array.from(list)) {
      if (have >= MAX_FILES) { setError(`Attach up to ${MAX_FILES} files per message.`); break; }
      if (!ALLOWED_TYPES.includes(contentTypeFor(f))) { setError(`“${f.name}” can’t be attached. Use a PDF, Word document, image, audio, video or text file.`); continue; }
      if (f.size > MAX_BYTES) { setError(`“${f.name}” is larger than 50 MB.`); continue; }
      setUploading({ name: f.name, pct: 0 });
      try {
        const up: UploadResult = await uploadFile(f, (pct) => setUploading({ name: f.name, pct }), undefined, uploadStart);
        setFiles((x) => [...x, { key: up.key, name: f.name, contentType: up.contentType, size: up.size }]);
        have++;
      } catch (e) {
        setError((e as Error).message);
      }
    }
    setUploading(null);
    if (picker.current) picker.current.value = "";
  };
  const submit = async () => {
    const body = draft.trim();
    if ((!body && !files.length) || sending || uploading) return;
    setSending(true);
    setError(null);
    try {
      await onSend(body, files);
      setDraft("");
      setFiles([]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSending(false);
    }
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-[240px] flex-1 space-y-2 overflow-y-auto px-4 py-4" role="log" aria-label={`Messages with ${theirName}`}>
        {messages.length === 0 && <p className="py-10 text-center text-[13px] text-muted">No messages yet. Say hello to {theirName}.</p>}
        {messages.map((m, i) => {
          const mine = m.from === me;
          const newDay = i === 0 || dayLabel(messages[i - 1]!.at) !== dayLabel(m.at);
          return (
            <React.Fragment key={m.id}>
              {newDay && <p className="pt-2 text-center text-[11px] font-medium uppercase tracking-wide text-muted">{dayLabel(m.at)}</p>}
              <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
                <div className={cn("max-w-[78%] rounded-2xl px-3.5 py-2 text-[14px] leading-relaxed", mine ? "rounded-br-md bg-accent text-white" : "rounded-bl-md border border-line bg-surface text-ink")}>
                  {m.body && <p className="whitespace-pre-wrap break-words text-left">{m.body}</p>}
                  {m.files?.map((f, k) =>
                    f.contentType.startsWith("image/") && f.contentType !== "image/heic" ? (
                      <a key={k} href={fileUrl(m.id, k)} target="_blank" rel="noreferrer" className="mt-1.5 block" aria-label={`Open ${f.name}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={fileUrl(m.id, k)} alt={f.name} className="max-h-56 max-w-full rounded-lg" />
                      </a>
                    ) : (
                      <a key={k} href={fileUrl(m.id, k, true)} className={cn("mt-1.5 flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[13px]", mine ? "border-white/30 bg-white/10 text-white hover:bg-white/20" : "border-line bg-canvas text-ink hover:bg-canvas-2")}>
                        <FileText className="size-4 shrink-0" />
                        <span className="min-w-0 flex-1 truncate">{f.name}</span>
                        <span className={cn("shrink-0 text-[11px]", mine ? "text-white/75" : "text-muted")}>{sizeLabel(f.size)}</span>
                      </a>
                    ),
                  )}
                  <p className={cn("mt-0.5 text-right text-[10.5px]", mine ? "text-white/75" : "text-muted")}>{timeLabel(m.at)}</p>
                </div>
              </div>
              {lastMine?.id === m.id && m.readAt && <p className="text-right text-[11px] text-muted">Seen {timeLabel(m.readAt)}</p>}
            </React.Fragment>
          );
        })}
        <div ref={end} />
      </div>
      <div className="border-t border-line p-3">
        {disabled ? (
          <p className="text-[13px] text-muted">{disabled}</p>
        ) : (
          <>
            {(files.length > 0 || uploading) && (
              <ul className="mb-2 flex flex-wrap gap-1.5" aria-label="Attached Files">
                {files.map((f) => (
                  <li key={f.key} className="flex max-w-full items-center gap-1.5 rounded-lg border border-line bg-canvas px-2 py-1 text-[12.5px] text-ink">
                    <FileText className="size-3.5 shrink-0 text-muted" />
                    <span className="max-w-[220px] truncate">{f.name}</span>
                    <span className="text-[11px] text-muted">{sizeLabel(f.size)}</span>
                    <button type="button" aria-label={`Remove ${f.name}`} className="rounded p-0.5 text-muted hover:text-ink" onClick={() => setFiles((x) => x.filter((y) => y.key !== f.key))}><X className="size-3.5" /></button>
                  </li>
                ))}
                {uploading && <li className="flex items-center gap-1.5 rounded-lg border border-line px-2 py-1 text-[12.5px] text-muted"><Loader2 className="size-3.5 animate-spin" /> Uploading {uploading.name} {Math.round(uploading.pct)}%</li>}
              </ul>
            )}
            <div className="flex items-end gap-2">
              <input ref={picker} type="file" multiple className="sr-only" tabIndex={-1} aria-label="Choose Files to Attach" accept=".pdf,.doc,.docx,.txt,image/jpeg,image/png,image/heic,audio/*,video/mp4,video/quicktime,video/webm" onChange={(e) => void attach(e.target.files)} />
              <Button type="button" variant="secondary" size="icon" aria-label="Attach a File" title="Attach a File" disabled={!!uploading || files.length >= MAX_FILES} onClick={() => picker.current?.click()}><Paperclip /></Button>
              <label className="sr-only" htmlFor="message-draft">Message</label>
              <textarea
                id="message-draft"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void submit(); } }}
                rows={2}
                maxLength={5000}
                placeholder={placeholder ?? `Write to ${theirName}…`}
                className="min-h-[44px] flex-1 resize-y rounded-lg border border-line bg-surface px-3 py-2 text-[14px] text-ink outline-none focus:border-accent"
              />
              <Button onClick={submit} disabled={(!draft.trim() && !files.length) || sending || !!uploading} aria-label="Send Message">{sending ? <Loader2 className="animate-spin" /> : <Send />} Send</Button>
            </div>
            <p className="mt-1 text-[11px] text-muted">Ctrl or ⌘ + Enter to Send. Attach up to 5 Files, 50 MB Each.</p>
            {error && <p className="mt-1 text-[12.5px] text-danger" role="alert">{error}</p>}
          </>
        )}
      </div>
    </div>
  );
}
