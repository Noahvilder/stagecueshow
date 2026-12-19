import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Notification, useErrors } from "./Notifications";

afterEach(() => { cleanup(); vi.useRealTimers(); });
it("status disappears after four seconds", () => {
  vi.useFakeTimers();
  const close = vi.fn();
  render(<Notification kind="status" onClose={close}>Genforbundet</Notification>);
  act(() => vi.advanceTimersByTime(3999));
  expect(close).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(1));
  expect(close).toHaveBeenCalledOnce();
});
it("errors never auto-dismiss and close on the cross", () => {
  vi.useFakeTimers();
  const close = vi.fn();
  render(<Notification onClose={close}>MIDI-port mangler</Notification>);
  act(() => vi.advanceTimersByTime(60000));
  expect(close).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(close).toHaveBeenCalledOnce();
});
it("resolved source unmounts its error without requiring dismissal", () => {
  const close = vi.fn();
  const { rerender } = render(<Notification onClose={close}>MIDI-port mangler</Notification>);
  expect(screen.getByRole("alert")).toBeVisible();
  rerender(<></>);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(close).not.toHaveBeenCalled();
});
it("keeps distinct errors, deduplicates repeats, dismisses only the selected error", () => {
  const { result } = renderHook(useErrors);
  act(() => { result.current.setError("Lydfejl"); result.current.setError("MIDI-fejl"); result.current.setError("Lydfejl"); });
  expect(result.current.errors).toEqual(["Lydfejl", "MIDI-fejl"]);
  act(() => result.current.dismissError("Lydfejl"));
  expect(result.current.errors).toEqual(["MIDI-fejl"]);
});
