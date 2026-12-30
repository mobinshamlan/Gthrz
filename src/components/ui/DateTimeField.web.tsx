import { createElement, useState } from "react";
import { colors } from "../../theme/colors";
import { radius } from "../../theme/radius";
import type { DateTimeFieldProps } from "./DateTimeField";

const two = (n: number) => String(n).padStart(2, "0");
const toDay = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const toTime = (d: Date) => `${two(d.getHours())}:${two(d.getMinutes())}`;

/** The browser's own date or time field, which opens the phone's picker on a phone. */
export function DateTimeField({ value, mode, onChange, minimumDate }: DateTimeFieldProps) {
  const [text, setText] = useState(mode === "date" ? toDay(value) : toTime(value));
  return createElement("input", {
    type: mode,
    value: text,
    min: mode === "date" && minimumDate ? toDay(minimumDate) : undefined,
    "aria-label": mode === "date" ? "Date" : "Time",
    onChange: (event: { target: { value: string } }) => {
      const next = event.target.value;
      setText(next);
      if (!next) return;
      const date = new Date(value);
      if (mode === "date") {
        const [year, month, day] = next.split("-").map(Number);
        if (year < 2000) return; // still typing the year
        date.setFullYear(year, month - 1, day);
      } else {
        const [hours, minutes] = next.split(":").map(Number);
        date.setHours(hours, minutes, 0, 0);
      }
      onChange(event, date);
    },
    style: {
      boxSizing: "border-box",
      width: "100%",
      height: 54,
      padding: "0 16px",
      font: "600 18px system-ui, sans-serif",
      color: colors.text,
      background: colors.surfaceLight,
      border: `1px solid ${colors.borderStrong}`,
      borderRadius: radius.lg,
    },
  });
}
