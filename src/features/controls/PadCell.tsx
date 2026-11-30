import type { Mapping } from "@src/features/app/appState";
import { sourceKey } from "@src/features/controls/controls";
import { TargetSelect } from "@src/features/controls/TargetSelect";
import { useControlStore } from "@src/features/controls/useControlStore";

export function PadCell({ mapping }: { mapping: Mapping }) {
  const velocity = useControlStore((state) =>
    mapping.source ? (state.values[sourceKey(mapping.source)] ?? 0) : 0,
  );
  const updateMapping = useControlStore((state) => state.updateMapping);

  return (
    <div className="relative flex min-w-0 flex-col gap-2 overflow-hidden rounded-lg border bg-card p-2">
      <div
        className="pointer-events-none absolute inset-0 bg-sky-400 transition-opacity duration-100"
        style={{ opacity: velocity > 0 ? 0.15 + (0.45 * velocity) / 127 : 0 }}
      />
      <span className="relative truncate text-xs text-muted-foreground">{mapping.label}</span>
      <div className="relative">
        <TargetSelect
          target={mapping.target}
          onChange={(target) => updateMapping(mapping.id, { target })}
        />
      </div>
    </div>
  );
}
