import { useState } from "react";
import { useT } from "@/lib/site/i18n";
import { supabase } from "@/integrations/supabase/client";

type Kind = "bug" | "feature" | "support";

/** Ticket form: opens the user's mail app with a prefilled ticket incl. system info. */
export function FeedbackForm() {
  const t = useT();
  const [kind, setKind] = useState<Kind>("feature");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const kinds: Record<Kind, string> = {
    bug: "Report a bug",
    feature: "Suggest a change",
    support: "Get help",
  };
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const [err, setErr] = useState(false);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(false);
    const info = `Browser: ${navigator.userAgent} | Screen: ${screen.width}x${screen.height} | Lang: ${navigator.language} | Page: ${location.pathname}`.slice(0, 1000);
    const { data, error } = await supabase.rpc("submit_ticket", { _kind: kind, _subject: subject, _body: body, _email: email, _system_info: info });
    setBusy(false);
    if (error) { setErr(true); return; }
    setDone(Number(data)); setSubject(""); setBody("");
  };
  if (done) return (
    <div className="mt-4 rounded-xl border border-border p-4">
      <p className="text-lg font-bold">Thanks! Ticket #SC-{done}</p>
      <p className="text-sm text-muted-foreground">We'll get back to you as soon as possible.</p>
      <button onClick={() => setDone(null)} className="mt-3 rounded border border-border px-3 py-1.5 text-sm">Send another</button>
    </div>
  );
  return (
    <form onSubmit={send} className="mt-4 space-y-3 rounded-xl border border-border p-4">
      <div className="flex flex-wrap gap-2">
        {(Object.keys(kinds) as Kind[]).map((k) => (
          <button type="button" key={k} onClick={() => setKind(k)} aria-pressed={kind === k}
            className={`rounded px-3 py-1.5 text-sm font-semibold ${kind === k ? "bg-go text-go-foreground" : "border border-border text-muted-foreground"}`}>{kinds[k]}</button>
        ))}
      </div>
      <input required value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120}
        placeholder="Subject"
        className="w-full rounded border border-input bg-background px-3 py-2" />
      <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255}
        placeholder="Your email (optional, for a reply)"
        className="w-full rounded border border-input bg-background px-3 py-2" />
      <textarea required value={body} onChange={(e) => setBody(e.target.value)} rows={5} maxLength={4000}
        placeholder="Describe what happened or what you'd like to see"
        className="w-full rounded border border-input bg-background px-3 py-2" />
      <button disabled={busy} className="rounded bg-go disabled:opacity-50 px-4 py-2 font-bold text-go-foreground">Send</button>
      {err && <p className="text-sm text-destructive">Could not send. Please try again.</p>}
      <p className="text-xs text-muted-foreground">System info is added automatically to help us fix issues.</p>
    </form>
  );
}
