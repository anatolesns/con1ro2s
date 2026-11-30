import { Trash2Icon } from "lucide-react";
import type { Mapping } from "@src/features/app/appState";
import { Button } from "@src/components/ui/button";
import { Input } from "@src/components/ui/input";
import { describeSource, sourceKey } from "@src/features/controls/controls";
import { TargetSelect } from "@src/features/controls/TargetSelect";
import { useControlStore } from "@src/features/controls/useControlStore";

export function ControlRow({ mapping }: { mapping: Mapping }) {
  const value = useControlStore((state) =>
    mapping.source ? (state.values[sourceKey(mapping.source)] ?? 0) : 0,
  );
  const learning = useControlStore((state) => state.learningId === mapping.id);
  const updateMapping = useControlStore((state) => state.updateMapping);
  const removeMapping = useControlStore((state) => state.removeMapping);
  const setLearningId = useControlStore((state) => state.setLearningId);

  return (
    <tr className="border-b border-border/50">
      <td className="py-1.5 pr-3">
        <Input
          key={mapping.label}
          defaultValue={mapping.label}
          aria-label="Nom du contrôle"
          className="h-8"
          onBlur={(event) => {
            const label = event.currentTarget.value.trim();
            if (label && label !== mapping.label) updateMapping(mapping.id, { label });
          }}
        />
      </td>
      <td className="py-1.5 pr-3">
        <div className="flex flex-col gap-1">
          <span className="truncate text-xs text-muted-foreground">
            {describeSource(mapping.source)}
          </span>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full bg-sky-400 transition-[width] duration-75"
              style={{ width: `${(value / 127) * 100}%` }}
            />
          </div>
        </div>
      </td>
      <td className="py-1.5 pr-3">
        <TargetSelect
          target={mapping.target}
          onChange={(target) => updateMapping(mapping.id, { target })}
        />
      </td>
      <td className="py-1.5 pr-3">
        <Button
          variant={learning ? "default" : "outline"}
          size="sm"
          className="w-full"
          onClick={() => setLearningId(learning ? null : mapping.id)}
        >
          {learning ? "Touche un contrôle…" : "Apprendre"}
        </Button>
      </td>
      <td className="py-1.5 text-right">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => removeMapping(mapping.id)}
          aria-label="Supprimer le contrôle"
        >
          <Trash2Icon />
        </Button>
      </td>
    </tr>
  );
}
