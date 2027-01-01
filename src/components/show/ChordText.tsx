import { useMemo } from "react";
import { parseChordPro } from "@/lib/show/chordpro";
import { isTabLine, transposeSource } from "@/lib/show/tabs";
export function ChordText({ src, size, transpose = 0 }: { src: string; size: string; transpose?: number }) {
  const blocks = useMemo(() => {
    const out: { tab: boolean; text: string }[] = [];
    for (const l of transposeSource(src, transpose).split("\n")) {
      const tab = isTabLine(l); const last = out[out.length - 1];
      if (last && last.tab === tab) last.text += "\n" + l; else out.push({ tab, text: l });
    }
    return out;
  }, [src, transpose]);
  return <div className={size}>{blocks.map((b, i) => b.tab
    ? <pre key={i} className="my-[0.4em] overflow-x-auto rounded bg-card p-[0.3em] font-mono text-[0.6em] font-bold leading-snug text-[var(--monitor-text,var(--foreground))]">{b.text}</pre>
    : <ChordLines key={i} src={b.text} />)}</div>;
}

function ChordLines({ src }: { src: string }) {
  const lines = useMemo(() => parseChordPro(src), [src]);
  return (
    <div className="font-semibold leading-tight">
      {lines.map((l, i) => !l.segs.length || (l.segs.length === 1 && !l.segs[0]?.text && !l.segs[0]?.chord) ? <div key={i} className="h-[1em]" /> : (
        <div key={i} className="flex flex-wrap items-end">
          {l.segs.map((s, j) => (
            <span key={j} className={`inline-flex max-w-full flex-col ${l.chordsOnly ? "mr-[1em]" : ""}`}>
              {l.hasChords && <span className="min-h-[1em] whitespace-pre pr-[0.3em] text-[0.75em] font-black text-[var(--monitor-chord,var(--standby))]">{s.chord || "\u00a0"}</span>}
              {!l.chordsOnly && <span className="whitespace-pre-wrap break-words text-[var(--monitor-text,var(--foreground))]">{s.text || "\u00a0"}</span>}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

