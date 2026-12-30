import DateTimePicker from "@react-native-community/datetimepicker";
import { Platform } from "react-native";
import { colors } from "../../theme/colors";

export interface DateTimeFieldProps {
  value: Date;
  mode: "date" | "time";
  onChange: (event: unknown, date?: Date) => void;
  minimumDate?: Date;
}

/** The phone's own date or time picker. The browser version is in DateTimeField.web.tsx. */
export function DateTimeField({ value, mode, onChange, minimumDate }: DateTimeFieldProps) {
  return (
    <DateTimePicker
      value={value}
      mode={mode}
      display={Platform.OS === "ios" ? "spinner" : "default"}
      onChange={onChange}
      minimumDate={minimumDate}
      {...(Platform.OS === "ios" ? { textColor: colors.text } : null)}
    />
  );
}
