import { useRef } from "react";

/** Keep the visible file control English, independent of the browser's language. */
export function MediaFilePicker({ accept, name, onFile }: { accept: string; name: string; onFile: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return <div className="flex min-w-0 flex-wrap items-center gap-2">
    <input ref={input} type="file" accept={accept} hidden onChange={(e) => {
      const file = e.target.files?.[0]; e.target.value = ""; if (file) onFile(file);
    }} />
    <button type="button" onClick={() => input.current?.click()} className="shrink-0 rounded border border-border bg-secondary px-3 py-1.5 text-sm font-semibold">Choose file</button>
    <span className="min-w-0 break-all text-xs font-normal text-muted-foreground">{name || "No file selected"}</span>
  </div>;
}