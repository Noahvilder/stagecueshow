import { useEffect, useState } from "react";
import { useTrApp, loc } from "@/lib/show/appI18n";

const STEPS: { target: string; title: string; text: string }[] = loc([
  { target: '[data-tour="list"]', title: "Her er dine cues", text: "Listen viser hele showet i den rækkefølge, det afvikles. Det gule cue er det, der står klar." },
  { target: '[data-tour="go"]', title: "Tryk GO for at afvikle", text: "GO-knappen eller mellemrum kører det cue, der står klar. Esc fader al lyd ud." },
  { target: ".cue-inspector", title: "Ret et cue", text: "Vælg et cue i listen for at ændre lyd, lys og timing. Tryk ? for at se alle genveje." },
], ["title", "text"]);

/** First-visit guide: three short steps, each ringing the part of the console it describes. Never blocks GO. */
export function WelcomeGuide({ onClose }: { onClose: () => void }) {
  const tr = useTrApp();
  const [i, setI] = useState(0);
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const step = STEPS[i]!;
  useEffect(() => {
    const measure = () => {
      const r = document.querySelector(step.target)?.getBoundingClientRect();
      setBox(r && r.width > 0 && r.height > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height } : null);
    };
    measure();
    const t = window.setInterval(measure, 400);
    window.addEventListener("resize", measure);
    return () => { window.clearInterval(t); window.removeEventListener("resize", measure); };
  }, [step.target]);
  const last = i === STEPS.length - 1;
  return (
    <>
      {box && <div aria-hidden className="pointer-events-none fixed z-[150000] rounded-lg border-2 border-standby shadow-[0_0_0_4px_color-mix(in_oklab,var(--standby)_25%,transparent)]" style={{ left: box.x - 4, top: box.y - 4, width: box.w + 8, height: box.h + 8 }} />}
      <div role="dialog" aria-label={tr("Velkomst-guide")} className="fixed bottom-4 left-1/2 z-[150001] w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 rounded-xl border-2 border-standby bg-card p-4 text-card-foreground shadow-2xl">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-black">{tr(step.title)}</h2>
          <span className="shrink-0 font-mono text-xs text-muted-foreground">{i + 1} / {STEPS.length}</span>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{tr(step.text)}</p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <button onClick={onClose} className="rounded px-2 py-1.5 text-sm text-muted-foreground underline">{tr("Spring over")}</button>
          <div className="flex gap-2">
            {i > 0 && <button onClick={() => setI(i - 1)} className="rounded bg-secondary px-3 py-1.5 text-sm font-bold">{tr("Tilbage")}</button>}
            <button onClick={() => (last ? onClose() : setI(i + 1))} className="rounded bg-go px-4 py-1.5 text-sm font-bold text-go-foreground">{last ? tr("Kom i gang") : tr("Næste")}</button>
          </div>
        </div>
      </div>
    </>
  );
}
