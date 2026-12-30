import { ChoiceRow } from "./ui/ChoiceRow";
import { Sheet } from "./ui/Sheet";

export type SortOption = "soonest" | "newest" | "cancelled" | "going" | "pending";

export interface SortSheetProps {
  visible: boolean;
  onClose: () => void;
  value: SortOption;
  onSelect: (value: SortOption) => void;
  /** Hosting: also offer cancelled events. */
  showCancelledOption?: boolean;
  /** Going and pending: also offer each on its own. */
  showGoingPendingOptions?: boolean;
}

export function SortSheet({ visible, onClose, value, onSelect, showCancelledOption, showGoingPendingOptions }: SortSheetProps) {
  const options: { value: SortOption; label: string }[] = [
    { value: "soonest", label: "Soonest first" },
    { value: "newest", label: "Newest first" },
  ];
  if (showGoingPendingOptions) {
    options.push({ value: "going", label: "Only going" }, { value: "pending", label: "Only waiting for the host" });
  }
  if (showCancelledOption) options.push({ value: "cancelled", label: "Only cancelled" });

  return (
    <Sheet visible={visible} onClose={onClose} title="Show">
      {options.map((option, i) => (
        <ChoiceRow
          key={option.value}
          label={option.label}
          selected={option.value === value}
          last={i === options.length - 1}
          onPress={() => {
            onSelect(option.value);
            onClose();
          }}
        />
      ))}
    </Sheet>
  );
}
