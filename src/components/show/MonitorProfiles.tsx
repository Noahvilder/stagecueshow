import { Plus, Trash2 } from "lucide-react";
import { useTrApp } from "@/lib/show/appI18n";
import { Button } from "@/components/ui/button";
import { removeMonitor } from "@/lib/show/monitors";
import { uid } from "@/lib/show/logic";
import type { Show } from "@/lib/show/types";

export function MonitorProfiles({ show, onChange }: { show: Show; onChange: (show: Show) => void }) {
  const tr = useTrApp();
  return <section className="flex flex-col gap-2">
    <div className="flex items-center justify-between gap-2"><h3 className="font-bold text-standby">{tr("Scenemonitors")}</h3><Button variant="secondary" size="sm" onClick={() => onChange({ ...show, monitors: [...(show.monitors ?? []), { id: uid(), name: tr("Ny monitor"), mode: "lyrics" }] })}><Plus /> {tr("Monitor")}</Button></div>
    {(show.monitors ?? []).map((m) => <div key={m.id} className="flex flex-wrap items-center gap-2 border-b border-border py-2">
      <input aria-label={tr("Monitornavn {0}", m.name)} className="min-w-0 flex-1 rounded border border-input bg-input p-2" value={m.name} onChange={(e) => onChange({ ...show, monitors: (show.monitors ?? []).map((x) => x.id === m.id ? { ...x, name: e.target.value } : x) })} />
      <select aria-label={tr("Visning for {0}", m.name)} className="rounded border border-input bg-input p-2" value={m.mode} onChange={(e) => onChange({ ...show, monitors: (show.monitors ?? []).map((x) => x.id === m.id ? { ...x, mode: e.target.value === "hud" ? "hud" : "lyrics" } : x) })}><option value="lyrics">{tr("Lyrics & akkorder")}</option><option value="hud">{tr("Nu & Næste / noter")}</option></select>
      <Button variant="ghost" size="icon" title={tr("Slet {0}", m.name)} aria-label={tr("Slet monitor {0}", m.name)} onClick={() => { if (confirm(tr("Slet monitoren {0} og dens personlige noter?", m.name))) onChange(removeMonitor(show, m.id)); }}><Trash2 /></Button>
    </div>)}
  </section>;
}