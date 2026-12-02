import { cn } from "@src/lib/utils";
import { ActionPopover } from "@src/features/launchkey/ActionPopover";
import { shortLabel } from "@src/features/launchkey/deviceActions";
import type { DeviceControl } from "@src/features/launchkey/launchkeyLayout";
import { useDeviceControl, useToggleLight } from "@src/features/launchkey/useDeviceControl";

export function DeviceButton({ control }: { control: DeviceControl }) {
  const { target, value } = useDeviceControl(control);
  const Icon = control.icon;
  const light = useToggleLight(target);
  const label = shortLabel(target, control.kind);

  return (
    <ActionPopover control={control} target={target}>
      <button
        type="button"
        aria-label={`${control.label} : ${label}`}
        className="flex w-[4.5rem] min-w-0 flex-col items-center gap-1 rounded-lg p-1 outline-none hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span
          className={cn(
            "flex items-center justify-center border border-zinc-600 bg-zinc-800 text-xs text-zinc-300 transition-colors",
            Icon ? "h-7 w-11 rounded-md" : "size-8 rounded-full",
            value > 0 && "border-zinc-300 bg-zinc-600",
            light === "play" && "border-emerald-400 bg-emerald-500/40 text-emerald-100",
            light === "record" && "border-red-500 bg-red-500/40 text-red-100",
            light === "metronome" && "border-sky-400 bg-sky-500/40 text-sky-100",
          )}
        >
          {Icon ? <Icon className="size-4" /> : <span className="size-2 rounded-full bg-current" />}
        </span>
        <span className="max-w-full truncate text-[11px] leading-tight text-zinc-300">{label}</span>
      </button>
    </ActionPopover>
  );
}
