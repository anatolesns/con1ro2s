import { cn } from "@src/lib/utils";
import { ActionPopover } from "@src/features/launchkey/ActionPopover";
import { shortLabel } from "@src/features/launchkey/deviceActions";
import { buttonCapVariants, controlArea } from "@src/features/launchkey/deviceVariants";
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
        className={controlArea({ size: "button" })}
      >
        <span
          className={cn(
            buttonCapVariants({
              shape: Icon ? "arrow" : "round",
              pressed: value > 0,
              light,
            }),
          )}
        >
          {Icon ? <Icon className="size-4" /> : <span className="size-2 rounded-full bg-current" />}
        </span>
        <span className="max-w-full truncate text-[11px] leading-tight text-zinc-300">{label}</span>
      </button>
    </ActionPopover>
  );
}
