import { cn } from "@src/lib/utils";
import { DrumSoundIcon } from "@src/features/controls/DrumSoundIcon";
import { ActionPopover } from "@src/features/launchkey/ActionPopover";
import { shortLabel } from "@src/features/launchkey/deviceActions";
import { padVariants } from "@src/features/launchkey/deviceVariants";
import type { DeviceControl } from "@src/features/launchkey/launchkeyLayout";
import { useDeviceControl, useToggleLight } from "@src/features/launchkey/useDeviceControl";
import { useSampleStore } from "@src/features/samples/useSampleStore";

export function DevicePad({ control }: { control: DeviceControl }) {
  const { target, value } = useDeviceControl(control);
  const light = useToggleLight(target);
  const samplePath = useSampleStore((state) =>
    target?.kind === "drum" ? state.drumSamples[target.sound] : undefined,
  );
  const label = shortLabel(target, control.kind, samplePath);

  return (
    <ActionPopover control={control} target={target}>
      <button
        type="button"
        aria-label={`${control.label} : ${label}`}
        className={cn(padVariants({ light }))}
      >
        <span
          className="pointer-events-none absolute inset-0 bg-sky-400 transition-opacity duration-100"
          style={{ opacity: value > 0 ? 0.25 + (0.6 * value) / 127 : 0 }}
        />
        {target?.kind === "drum" && (
          <DrumSoundIcon
            sound={target.sound}
            className="absolute top-1.5 left-1.5 size-4 text-zinc-400"
          />
        )}
        <span className="relative truncate text-[11px] leading-tight text-zinc-100">{label}</span>
      </button>
    </ActionPopover>
  );
}
