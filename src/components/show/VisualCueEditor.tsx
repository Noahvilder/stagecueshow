import { NumericInput } from "./NumericInput";
import { useEffect, useState } from "react";
import { Monitor, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getAudio } from "@/lib/show/audioStore";
import { useTrApp } from "@/lib/show/appI18n";
import type { VisualCue } from "@/lib/show/types";

const INPUT = "w-full rounded border border-input bg-background px-2 py-1.5 text-sm";
export function VisualCueEditor({ cue, onChange, onFile, onOpen, outputs }: {
  cue: VisualCue; onChange: (patch: Partial<VisualCue>) => void; onFile: (file: File) => void;
  onOpen: (screen: 1 | 2) => void; outputs: { id: string; label: string }[];
}) {
  const tr = useTrApp();
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false; let url: string | null = null;
    setPreview(null);
    if (cue.fileId) void getAudio(cue.fileId).then((blob) => {
      if (!blob || cancelled) return;
      url = URL.createObjectURL(blob); setPreview(url);
    }).catch(() => {});
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [cue.fileId]);
  const number = (label: string, key: "fadeIn" | "fadeOut" | "duration" | "volume", min = 0, max?: number) => <label className="block space-y-1 text-sm font-semibold">{tr(label)}<NumericInput aria-label={tr(label)} type="number" min={min} max={max} step={0.1} className={INPUT} value={cue[key]} onChange={(e) => { const value = Number(e.target.value); if (Number.isFinite(value)) onChange({ [key]: Math.max(min, Math.min(max ?? Infinity, value)) }); }} /></label>;
  return <div className="space-y-3">
    <label className="block space-y-2 text-sm font-semibold"><span className="flex items-center gap-2"><Upload size={16} />{tr(cue.type === "video" ? "Videofil" : "Billedfil")}</span><input aria-label={tr(cue.type === "video" ? "Videofil" : "Billedfil")} type="file" accept={cue.type === "video" ? "video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v" : "image/png,image/jpeg,image/webp,image/gif,image/avif"} className="w-full min-w-0 text-sm" onChange={(e) => { const file = e.target.files?.[0]; if (file) onFile(file); }} /><span className="block break-all text-xs text-muted-foreground">{cue.fileName || tr("Ingen fil valgt")}</span></label>
    {preview && <div className="aspect-video overflow-hidden rounded border border-border bg-projection">{cue.type === "image" ? <img src={preview} alt={cue.name} className="h-full w-full object-contain" /> : <video src={preview} controls muted playsInline preload="metadata" className="h-full w-full object-contain" />}</div>}
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
      <label className="block space-y-1 text-sm font-semibold">{tr("Vises på")}<select aria-label={tr("Vises på")} className={INPUT} value={cue.screen ?? 1} onChange={(e) => onChange({ screen: e.target.value === "2" ? 2 : 1 })}><option value={1}>{tr("Skærm")} 1</option><option value={2}>{tr("Skærm")} 2</option></select></label>
      <Button variant="outline" onClick={() => onOpen(cue.screen ?? 1)}><Monitor />{tr("Åbn skærm")} {cue.screen ?? 1}</Button>
    </div>
    <label className="block space-y-1 text-sm font-semibold">{tr("Billedtilpasning")}<select aria-label={tr("Billedtilpasning")} className={INPUT} value={cue.fit} onChange={(e) => onChange({ fit: e.target.value === "cover" ? "cover" : "contain" })}><option value="contain">{tr("Hele billedet")}</option><option value="cover">{tr("Fyld skærmen")}</option></select></label>
    <div className="grid grid-cols-2 gap-2">{number(tr("Fade-in (s)"), "fadeIn")}{number(tr("Fade-out (s)"), "fadeOut")}</div>
    {cue.type === "image" ? number(tr("Visningstid (s, 0 = behold)"), "duration") : <>
      <label className="flex items-center justify-between border-t border-border py-2 text-sm font-semibold">{tr("Loop")}<input aria-label={tr("Loop")} type="checkbox" checked={cue.loop} onChange={(e) => onChange({ loop: e.target.checked })} /></label>
      <label className="flex items-center justify-between border-t border-border py-2 text-sm font-semibold">{tr("Videolyd")}<input aria-label={tr("Videolyd")} type="checkbox" checked={!cue.muted} onChange={(e) => onChange({ muted: !e.target.checked })} /></label>
      {!cue.muted && <><label className="block space-y-1 text-sm font-semibold">{tr("Lydudgang")}<select aria-label={tr("Videolydudgang")} className={INPUT} value={cue.outputId} onChange={(e) => onChange({ outputId: e.target.value })}>{outputs.filter((out) => !out.id.startsWith("asio:")).map((out) => <option key={out.id} value={out.id}>{out.label}</option>)}</select></label>{number(tr("Volumen (dB)"), "volume", -60, 0)}</>}
    </>}
  </div>;
}