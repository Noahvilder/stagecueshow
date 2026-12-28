import { useState } from "react";
import { useTrApp } from "@/lib/show/appI18n";
import { Button } from "@/components/ui/button";
import type { Cue, MonitorProfile } from "@/lib/show/types";

export function MonitorNotes({ cue, monitors = [], onChange }: { cue: Cue; monitors?: MonitorProfile[]; onChange: (patch: Partial<Cue>) => void }) {
  const tr = useTrApp();
  return <label className="flex flex-col gap-2 text-sm font-semibold">Operator note<textarea aria-label="Operator note" rows={5} className="w-full rounded border border-input bg-input p-3 text-base" value={cue.notes ?? ""} onChange={e => onChange({ notes: e.target.value })} /><span className="text-xs font-normal text-muted-foreground">Private to the master and backup console. To change stage text, use a Monitor cue.</span></label>;
}
