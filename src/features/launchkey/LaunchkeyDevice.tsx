import { PianoKeyboard } from "@src/features/keyboard/PianoKeyboard";
import { useKeyboardStore } from "@src/features/keyboard/useKeyboardStore";
import { DeviceButton } from "@src/features/launchkey/DeviceButton";
import { DeviceKnob } from "@src/features/launchkey/DeviceKnob";
import { DevicePad } from "@src/features/launchkey/DevicePad";
import {
  KNOBS,
  PAD_ROWS,
  ROUND_BUTTONS,
  SCENE_BUTTONS,
  TRACK_BUTTONS,
} from "@src/features/launchkey/launchkeyLayout";
import { InstrumentMenu } from "@src/features/samples/InstrumentMenu";

/** The Launchkey Mini as it sits on the desk: every control shows and edits what it does. */
export function LaunchkeyDevice() {
  const keyboardVisible = useKeyboardStore((state) => state.visible);

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-zinc-700 bg-zinc-900 p-5 shadow-lg">
      <div className="flex items-start gap-6">
        <div className="flex w-40 shrink-0 flex-col gap-4">
          <p className="m-0 text-sm font-semibold tracking-tight text-zinc-100">
            Launchkey <span className="font-normal text-zinc-400">Mini</span>
          </p>
          <InstrumentMenu />
          <div className="grid grid-cols-2 gap-x-1 gap-y-2">
            {[...TRACK_BUTTONS, ...SCENE_BUTTONS].map((control) => (
              <DeviceButton key={control.id} control={control} />
            ))}
          </div>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="grid grid-cols-[repeat(8,minmax(0,1fr))_4.5rem] gap-2">
            {KNOBS.map((control) => (
              <DeviceKnob key={control.id} control={control} />
            ))}
          </div>
          {PAD_ROWS.map((row, index) => (
            <div
              key={index}
              className="grid grid-cols-[repeat(8,minmax(0,1fr))_4.5rem] items-center gap-2"
            >
              {row.map((control) => (
                <DevicePad key={control.id} control={control} />
              ))}
              <DeviceButton control={ROUND_BUTTONS[index]} />
            </div>
          ))}
        </div>
      </div>
      {keyboardVisible && <PianoKeyboard />}
    </section>
  );
}
