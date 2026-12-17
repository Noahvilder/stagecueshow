import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/** Open message form: the visitor writes their own subject and text; it is stored as a support ticket with system info. */
export function FeedbackForm() {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const [err, setErr] = useState(false);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(false);
    const info = `Browser: ${navigator.userAgent} | Screen: ${screen.width}x${screen.height} | Lang: ${navigator.language} | Page: ${location.pathname}`.slice(0, 1000);
    const { data, error } = await supabase.rpc("submit_ticket", { _kind: "support", _subject: subject, _body: body, _email: email, _system_info: info });
    setBusy(false);
    if (error) { setErr(true); return; }
    setDone(Number(data)); setSubject(""); setBody("");
  };
  if (done) return (
    <div className="mt-4 rounded-xl border border-border p-4">
      <p className="text-lg font-bold">Thanks! We've received your message (#SC-{done}).</p>
      <p className="text-sm text-muted-foreground">We'll get back to you as soon as possible.</p>
      <button onClick={() => setDone(null)} className="mt-3 rounded border border-border px-3 py-1.5 text-sm">Send another</button>
    </div>
  );
  return (
    <form onSubmit={send} className="mt-4 space-y-3 rounded-xl border border-border p-4">
      <input required value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120}
        aria-label="Subject" placeholder="Subject (e.g. Question about my audio setup)"
        className="w-full rounded border border-input bg-background px-3 py-2" />
      <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255}
        aria-label="Your email" placeholder="Your email (so we can reply to you)"
        className="w-full rounded border border-input bg-background px-3 py-2" />
      <textarea required value={body} onChange={(e) => setBody(e.target.value)} rows={7} maxLength={4000}
        aria-label="Message" placeholder="How can we help? Write anything here…"
        className="w-full rounded border border-input bg-background px-3 py-2" />
      <button disabled={busy} className="rounded bg-go disabled:opacity-50 px-4 py-2 font-bold text-go-foreground">Send message</button>
      {err && <p className="text-sm text-destructive">Could not send. Please try again.</p>}
      <p className="text-xs text-muted-foreground">System info is added automatically to help us fix issues.</p>
    </form>
  );
}
