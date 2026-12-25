import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { NumericInput } from "./NumericInput";

afterEach(cleanup);
function Field({ min = 0, initial = 0 }: { min?: number; initial?: number }) {
  const [value, setValue] = useState(initial);
  return <><NumericInput aria-label="Number" type="number" min={min} value={value} onChange={(e) => setValue(Math.max(min, Number(e.target.value)))} /><output data-testid="saved">{value}</output></>;
}
describe("number editing", () => {
  it("lets zero be deleted without changing the saved value until new digits are entered", () => {
    render(<Field />);
    const input = screen.getByRole("spinbutton");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "" } });
    expect(input).toHaveValue(null);
    expect(screen.getByTestId("saved")).toHaveTextContent("0");
    fireEvent.change(input, { target: { value: "12" } });
    expect(input).toHaveValue(12);
    expect(screen.getByTestId("saved")).toHaveTextContent("12");
  });
  it("returns an empty field to zero when leaving it", () => {
    render(<Field initial={5} />);
    const input = screen.getByRole("spinbutton");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "" } });
    expect(screen.getByTestId("saved")).toHaveTextContent("5");
    fireEvent.blur(input);
    expect(input).toHaveValue(0);
    expect(screen.getByTestId("saved")).toHaveTextContent("0");
  });
  it("preserves the minimum for channel fields left blank", () => {
    render(<Field min={1} initial={2} />);
    const input = screen.getByRole("spinbutton");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "" } });
    fireEvent.blur(input);
    expect(input).toHaveValue(1);
    expect(screen.getByTestId("saved")).toHaveTextContent("1");
  });
  it("updates negative and fractional values immediately", () => {
    render(<Field min={-60} />);
    const input = screen.getByRole("spinbutton");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "-2.5" } });
    expect(screen.getByTestId("saved")).toHaveTextContent("-2.5");
    fireEvent.blur(input);
    expect(input).toHaveValue(-2.5);
  });
});