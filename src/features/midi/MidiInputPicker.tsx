import { RefreshCwIcon } from "lucide-react";
import { Button } from "@src/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@src/components/ui/select";
import { useMidiConnection } from "@src/features/midi/useMidiConnection";
import { useMidiInputs } from "@src/features/midi/useMidiInputs";

const NO_INPUT = "__none__";

export function MidiInputPicker({ initialInput }: { initialInput: string | null }) {
  const { inputs, refresh } = useMidiInputs();
  const { connection, connect, disconnect } = useMidiConnection(initialInput);
  const selected = connection.status === "disconnected" ? NO_INPUT : connection.name;

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex items-center gap-2">
        <Select
          value={selected}
          onValueChange={(name) => (name === NO_INPUT ? disconnect() : connect(name))}
          disabled={inputs.status !== "ready"}
        >
          <SelectTrigger className="w-80">
            <SelectValue
              placeholder={inputs.status === "loading" ? "Recherche…" : "Choisir une entrée MIDI"}
            />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_INPUT}>Aucune entrée</SelectItem>
            {inputs.status === "ready" &&
              inputs.names.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
        <Button variant="outline" size="icon" onClick={refresh} aria-label="Actualiser les entrées">
          <RefreshCwIcon />
        </Button>
      </div>
      {inputs.status === "ready" && inputs.names.length === 0 && (
        <p className="text-xs text-muted-foreground">Aucune entrée MIDI détectée.</p>
      )}
      {inputs.status === "error" && (
        <p className="text-xs text-destructive">
          Impossible de lister les entrées : {inputs.error}
        </p>
      )}
      {connection.status === "error" && (
        <p className="text-xs text-destructive">Connexion impossible : {connection.error}</p>
      )}
    </div>
  );
}
