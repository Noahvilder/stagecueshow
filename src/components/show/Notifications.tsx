import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useTrApp } from "@/lib/show/appI18n";

/** Cards are local to the console: no global listeners or focus stealing during GO. */
export function Notification({ children, kind = "error", onClose }: {
  children: ReactNode;
  kind?: "error" | "status";
  onClose: () => void;
}) {
  const tr = useTrApp();
  useEffect(() => {
    if (kind !== "status") return;
    const timer = setTimeout(onClose, 4000);
    return () => clearTimeout(timer);
  }, [kind, onClose]);
  return <div role={kind === "error" ? "alert" : "status"} className={`pointer-events-auto flex shrink-0 items-start gap-3 rounded-lg border bg-card p-4 text-sm text-card-foreground shadow-xl ${kind === "error" ? "border-destructive" : "border-go"}`}>
    <span aria-hidden="true" className={`shrink-0 font-black ${kind === "error" ? "text-destructive" : "text-go"}`}>{kind === "error" ? "⚠" : "✓"}</span>
    <div className="min-w-0 flex-1 break-words">{children}</div>
    <button onClick={onClose} aria-label={tr("Luk")} title={tr("Luk")} className="shrink-0 rounded px-1 text-muted-foreground hover:bg-secondary hover:text-foreground">✕</button>
  </div>;
}

/** Distinct failures stay visible together; duplicate failures don't flood the console. */
export function useErrors() {
  const [errors, setErrors] = useState<string[]>([]);
  const setError = useCallback((message: string | null) => {
    setErrors((prev) => message === null ? [] : prev.includes(message) ? prev : [...prev, message]);
  }, []);
  const dismissError = useCallback((message: string) => setErrors((prev) => prev.filter((x) => x !== message)), []);
  return { errors, setError, dismissError };
}
