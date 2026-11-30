import type { ControlTarget } from "@src/features/app/appState";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@src/components/ui/select";
import { TARGET_GROUPS, TARGET_OPTIONS, targetValue } from "@src/features/controls/controls";

type TargetSelectProps = {
  target: ControlTarget | null;
  onChange: (target: ControlTarget | null) => void;
};

export function TargetSelect({ target, onChange }: TargetSelectProps) {
  return (
    <Select
      value={targetValue(target)}
      onValueChange={(selected) =>
        onChange(TARGET_OPTIONS.find((option) => option.value === selected)?.target ?? null)
      }
    >
      <SelectTrigger className="h-8 w-full" aria-label="Action">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {TARGET_GROUPS.map((group) => (
          <SelectGroup key={group.label}>
            <SelectLabel>{group.label}</SelectLabel>
            {group.options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}
