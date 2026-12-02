import { useState, type ReactNode } from "react";
import type { ControlTarget } from "@src/features/app/appState";
import { MenuLabel } from "@src/components/MenuLabel";
import { Button } from "@src/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@src/components/ui/popover";
import { DrumSoundIcon } from "@src/features/controls/DrumSoundIcon";
import { targetKey } from "@src/features/controls/controls";
import { useControlStore } from "@src/features/controls/useControlStore";
import { actionGroups } from "@src/features/launchkey/deviceActions";
import type { DeviceControl } from "@src/features/launchkey/launchkeyLayout";
import { useSampleStore } from "@src/features/samples/useSampleStore";
import { useSequencerStore } from "@src/features/sequencer/useSequencerStore";

type ActionPopoverProps = {
  control: DeviceControl;
  target: ControlTarget | null;
  /** The control drawn on the device, opening the choice when clicked. */
  children: ReactNode;
};

export function ActionPopover({ control, target, children }: ActionPopoverProps) {
  const [open, setOpen] = useState(false);
  const setTarget = useControlStore((state) => state.setTarget);
  const audition = useSequencerStore((state) => state.audition);
  const drumSamples = useSampleStore((state) => state.drumSamples);
  const current = targetKey(target);

  const pick = (picked: ControlTarget | null) => {
    setTarget(control, picked);
    if (picked?.kind === "drum") audition(picked.sound);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent className="w-80 p-3">
        <p className="m-0 mb-3 text-sm font-medium">{control.label}</p>
        <div className="flex flex-col gap-3">
          {actionGroups(control.kind, drumSamples).map((group) => (
            <div key={group.label} className="flex flex-col gap-1">
              <MenuLabel>{group.label}</MenuLabel>
              <div className="grid grid-cols-2 gap-1">
                {group.options.map((option) => {
                  const key = targetKey(option.target);
                  return (
                    <Button
                      key={key}
                      size="menu"
                      variant={key === current ? "default" : "ghost"}
                      onClick={() => pick(option.target)}
                    >
                      {option.target?.kind === "drum" && (
                        <DrumSoundIcon sound={option.target.sound} />
                      )}
                      <span className="truncate">{option.label}</span>
                    </Button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
