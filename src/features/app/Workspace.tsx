import { Tabs, TabsContent, TabsList, TabsTrigger } from "@src/components/ui/tabs";
import { AudioErrorBanner } from "@src/features/audio/AudioErrorBanner";
import { ControlsPanel } from "@src/features/controls/ControlsPanel";
import { PadsPanel } from "@src/features/controls/PadsPanel";
import { KeyboardSettingsBar } from "@src/features/keyboard/KeyboardSettingsBar";
import { PianoKeyboard } from "@src/features/keyboard/PianoKeyboard";
import { MidiInputPicker } from "@src/features/midi/MidiInputPicker";
import { SequencerPanel } from "@src/features/sequencer/SequencerPanel";
import { SustainIndicator } from "@src/features/midi/SustainIndicator";
import { useMidiEvents } from "@src/features/midi/useMidiEvents";
import { SynthPanel } from "@src/features/synth/SynthPanel";

type WorkspaceProps = {
  connectedInput: string | null;
  audioError: string | null;
};

export function Workspace({ connectedInput, audioError }: WorkspaceProps) {
  useMidiEvents();

  return (
    <main className="flex min-h-screen flex-col gap-5 bg-background p-6 text-foreground">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <h1 className="m-0 text-xl font-semibold tracking-tight">Con1ro2s</h1>
        <div className="flex flex-wrap items-center gap-4">
          <SustainIndicator />
          <MidiInputPicker initialInput={connectedInput} />
        </div>
      </header>
      <AudioErrorBanner error={audioError} />
      <section className="flex flex-col gap-3">
        <KeyboardSettingsBar />
        <PianoKeyboard />
      </section>
      <Tabs defaultValue="sequencer">
        <TabsList>
          <TabsTrigger value="sequencer">Séquenceur</TabsTrigger>
          <TabsTrigger value="pads">Pads</TabsTrigger>
          <TabsTrigger value="controls">Contrôles</TabsTrigger>
          <TabsTrigger value="synth">Synthé</TabsTrigger>
        </TabsList>
        <TabsContent value="sequencer">
          <SequencerPanel />
        </TabsContent>
        <TabsContent value="pads">
          <PadsPanel />
        </TabsContent>
        <TabsContent value="controls">
          <ControlsPanel />
        </TabsContent>
        <TabsContent value="synth">
          <SynthPanel />
        </TabsContent>
      </Tabs>
    </main>
  );
}
