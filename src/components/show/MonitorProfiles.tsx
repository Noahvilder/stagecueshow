import { Plus, Trash2 } from "lucide-react";
import { useTrApp } from "@/lib/show/appI18n";
import { Button } from "@/components/ui/button";
import { removeMonitor } from "@/lib/show/monitors";
import { uid } from "@/lib/show/logic";
import type { Show } from "@/lib/show/types";

export function MonitorProfiles({ show, onChange }: { show: Show; onChange: (show: Show) => void }) {
  const tr = useTrApp();
  return <section className="flex flex-col gap-2">
    <label className="flex flex-col gap-1 text-sm">Shared next-section label<input aria-label="Next section label" className="rounded border border-input bg-input p-2" value={show.monitorNextLabel ?? "Scene"} onChange={e => onChange({ ...show, monitorNextLabel: e.target.value })} /></label>
    <p className="text-xs text-muted-foreground">Used as Next Scene / Next Song / Next Act on every stage monitor. Visibility is controlled by Monitor cues.</p>
    <div className="flex items-center justify-between gap-2"><h3 className="font-bold text-standby">{tr("Scenemonitors")}</h3><Button variant="secondary" size="sm" onClick={() => onChange({ ...show, monitors: [...(show.monitors ?? []), { id: uid(), name: tr("Ny monitor") }] })}><Plus /> {tr("Monitor")}</Button></div>
    {(show.monitors ?? []).map((m) => <div key={m.id} className="flex flex-wrap items-center gap-2 border-b border-border py-2">
      <input aria-label={tr("Monitornavn {0}", m.name)} className="min-w-0 flex-1 rounded border border-input bg-input p-2" value={m.name} onChange={(e) => onChange({ ...show, monitors: (show.monitors ?? []).map((x) => x.id === m.id ? { ...x, name: e.target.value } : x) })} />
      <Button variant="ghost" size="icon" title={tr("Slet {0}", m.name)} aria-label={tr("Slet monitor {0}", m.name)} onClick={() => { if (confirm(tr("Slet monitoren {0} og dens personlige noter?", m.name))) onChange(removeMonitor(show, m.id)); }}><Trash2 /></Button>
    </div>)}
  </section>;
}