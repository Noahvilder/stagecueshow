import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { lockCodeError } from "@/lib/show/showLock";

export function ShowLock({ locked, onLock, onUnlock, onClose }: {
  locked: boolean; onLock: (code: string) => void; onUnlock: (code: string) => boolean; onClose: () => void;
}) {
  const [code, setCode] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState<string | null>(null);
  const submit = () => {
    if (locked) {
      if (!onUnlock(code)) { setError("Incorrect code. The show is still locked."); setCode(""); }
    } else {
      const message = lockCodeError(code, repeat);
      if (message) { setError(message); return; }
      onLock(code); setCode(""); setRepeat(""); setError(null);
    }
  };
  return <Dialog open onOpenChange={(open) => { if (!open && !locked) onClose(); }}>
    <DialogContent className="z-[100010] [&>button]:hidden" onPointerDownOutside={(e) => e.preventDefault()} onEscapeKeyDown={(e) => e.preventDefault()}>
      <DialogHeader><DialogTitle>{locked ? "Show locked" : "Lock show"}</DialogTitle>
        {!locked && <button type="button" onClick={onClose} aria-label="Close" className="absolute right-4 top-4">✕</button>}
      </DialogHeader>
      <p className="text-sm text-muted-foreground">{locked ? "Editing, GO, MIDI, timecode and remote control are blocked. Enter the same code to unlock." : "Choose a fresh four-digit code and enter it twice. Locking stops running cues and blocks the entire console until you unlock it. Keep this code safe."}</p>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); submit(); }} onKeyDown={(e) => e.stopPropagation()}>
        <label className="block text-sm font-semibold">{locked ? "Unlock code" : "Lock code"}<input autoFocus type="password" inputMode="numeric" autoComplete="off" maxLength={4} value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, "")); setError(null); }} className="mt-1 w-full rounded border border-input bg-background px-3 py-2" /></label>
        {!locked && <label className="block text-sm font-semibold">Repeat code<input type="password" inputMode="numeric" autoComplete="off" maxLength={4} value={repeat} onChange={(e) => { setRepeat(e.target.value.replace(/\D/g, "")); setError(null); }} className="mt-1 w-full rounded border border-input bg-background px-3 py-2" /></label>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <button type="submit" className="rounded bg-standby px-4 py-2 font-bold text-background">{locked ? "Unlock show" : "Stop cues and lock show"}</button>
      </form>
    </DialogContent>
  </Dialog>;
}