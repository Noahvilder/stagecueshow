import { useEffect, useRef, useState, type ChangeEvent, type InputHTMLAttributes } from "react";

/** Keep the text being typed separate from the numeric value used by playback. */
export function NumericInput({ value, onChange, onBlur, onFocus, onKeyDown, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  const [draft, setDraft] = useState(String(value ?? ""));
  const focused = useRef(false);
  useEffect(() => { if (!focused.current) setDraft(String(value ?? "")); }, [value]);
  return <input {...props} value={draft}
    onFocus={(e) => { focused.current = true; onFocus?.(e); }}
    onChange={(e) => {
      setDraft(e.target.value);
      if (e.target.value !== "" && Number.isFinite(Number(e.target.value))) onChange?.(e);
    }}
    onBlur={(e) => {
      focused.current = false;
      if (draft === "") {
        const fallback = Math.max(Number(props.min ?? 0), Math.min(Number(props.max ?? Infinity), 0));
        e.currentTarget.value = String(fallback);
        onChange?.(e as unknown as ChangeEvent<HTMLInputElement>);
        setDraft(String(fallback));
      } else setDraft(String(value ?? ""));
      onBlur?.(e);
    }}
    onKeyDown={(e) => { onKeyDown?.(e); if (!e.defaultPrevented && e.key === "Enter") e.currentTarget.blur(); }} />;
}