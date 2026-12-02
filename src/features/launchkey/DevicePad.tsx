import { cn } from "@src/lib/utils";
import { ActionPopover } from "@src/features/launchkey/ActionPopover";
import { shortLabel } from "@src/features/launchkey/deviceActions";
import type { DeviceControl } from "@src/features/launchkey/launchkeyLayout";
import { useDeviceControl, useToggleLight } from "@src/features/launchkey/useDeviceControl";
import { fileName } from "@src/features/samples/fileName";
import { useSampleStore } from "@src/features/samples/useSampleStore";

export function DevicePad({ control }: { control: DeviceControl }) {
  const { target, value } = useDeviceControl(control);
  const light = useToggleLight(target);
  const samplePath = useSampleStore((state) =>
    target?.kind === "drum" ? state.drumSamples[target.sound] : undefined,
  );
  const label = samplePath ? fileName(samplePath) : shortLabel(target, control.kind);

  return (
    <ActionPopover control={control} target={target}>
      <button
        type="button"
        aria-label={`${control.label} : ${label}`}
        className={cn(
          "relative flex h-14 min-w-0 items-end overflow-hidden rounded-md border border-zinc-700 bg-zinc-800 p-1.5 text-left outline-none hover:border-zinc-500 focus-visible:ring-2 focus-visible:ring-ring",
          light === "play" && "border-emerald-400",
          light === "record" && "border-red-500",
          light === "metronome" && "border-sky-400",
        )}
      >
        <span
          className="pointer-events-none absolute inset-0 bg-sky-400 transition-opacity duration-100"
          style={{ opacity: value > 0 ? 0.25 + (0.6 * value) / 127 : 0 }}
        />
        <span className="relative truncate text-[11px] leading-tight text-zinc-100">{label}</span>
      </button>
    </ActionPopover>
  );
}
