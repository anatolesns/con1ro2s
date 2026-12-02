import { ActionPopover } from "@src/features/launchkey/ActionPopover";
import { shortLabel } from "@src/features/launchkey/deviceActions";
import { knobAngle, knobArcPath } from "@src/features/launchkey/knobArc";
import type { DeviceControl } from "@src/features/launchkey/launchkeyLayout";
import { useDeviceControl, useTargetLevel } from "@src/features/launchkey/useDeviceControl";

export function DeviceKnob({ control }: { control: DeviceControl }) {
  const { target, value } = useDeviceControl(control);
  const driven = useTargetLevel(target);
  // Show what the knob drives; without an action, where the knob physically is.
  const angle = knobAngle(driven?.level ?? value / 127);
  const label = shortLabel(target, control.kind);

  return (
    <ActionPopover control={control} target={target}>
      <button
        type="button"
        aria-label={`${control.label} : ${label}`}
        className="flex min-w-0 flex-col items-center gap-1 rounded-lg p-1.5 outline-none hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-ring"
      >
        <svg viewBox="0 0 40 40" className="size-12" aria-hidden>
          <path
            d={knobArcPath(20, 18, 135)}
            className="fill-none stroke-zinc-700"
            strokeWidth={3}
          />
          {target && (
            <path
              d={knobArcPath(20, 18, angle)}
              className="fill-none stroke-sky-400"
              strokeWidth={3}
            />
          )}
          <circle cx={20} cy={20} r={13} className="fill-zinc-800 stroke-zinc-600" />
          <line
            x1={20}
            y1={20}
            x2={20}
            y2={9}
            transform={`rotate(${angle} 20 20)`}
            className="stroke-zinc-100"
            strokeWidth={2.5}
            strokeLinecap="round"
          />
        </svg>
        <span className="max-w-full truncate text-[11px] leading-tight text-zinc-200">{label}</span>
        <span className="h-3 text-[10px] leading-tight text-zinc-500 tabular-nums">
          {driven?.caption}
        </span>
      </button>
    </ActionPopover>
  );
}
