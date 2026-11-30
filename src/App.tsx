import { AudioErrorBanner } from "@src/features/audio/AudioErrorBanner";
import { VolumeSlider } from "@src/features/audio/VolumeSlider";
import { PianoKeyboard } from "@src/features/keyboard/PianoKeyboard";
import { MidiInputPicker } from "@src/features/midi/MidiInputPicker";
import { SustainIndicator } from "@src/features/midi/SustainIndicator";
import { useMidiEvents } from "@src/features/midi/useMidiEvents";

export function App() {
  useMidiEvents();

  return (
    <main className="flex min-h-screen flex-col gap-6 bg-background p-6 text-foreground">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <h1 className="text-xl font-semibold tracking-tight">Con1ro2s</h1>
        <div className="flex flex-wrap items-center gap-4">
          <SustainIndicator />
          <VolumeSlider />
          <MidiInputPicker />
        </div>
      </header>
      <AudioErrorBanner />
      <PianoKeyboard />
    </main>
  );
}
