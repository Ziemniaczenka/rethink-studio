import { useState } from "react";
import { Button } from "react-aria-components";
import { TriangleAlert } from "lucide-react";

import type { CustomSubsystem } from "../rpc/custom-subsystem";
import { Level, type Action, type Group, type ReadResponse } from "./diag-rpc";
import { useDiagnostics } from "./useDiagnostics";

type Run = (id: number) => Promise<string | undefined>;

const ActionRow = ({ action, onRun }: { action: Action; onRun: Run }) => {
  const [error, setError] = useState<string | undefined>();

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
      <Button
        className="rounded bg-base-200 px-3 py-1.5 enabled:hover:bg-base-300 disabled:opacity-50"
        isDisabled={action.disabled}
        onPress={async () => setError(await onRun(action.id))}
      >
        {action.name}
      </Button>
      {action.help && (
        <p className="min-w-60 flex-1 opacity-70">{action.help}</p>
      )}
      {error && (
        <p role="alert" className="text-amber-700 dark:text-amber-400">
          {error}
        </p>
      )}
    </div>
  );
};

const GroupSection = ({ group, onRun }: { group: Group; onRun: Run }) => (
  <section className="rounded-lg bg-base-100 px-5 py-3">
    <h2 className="font-semibold">{group.name || group.key}</h2>
    <dl className="grid grid-cols-[minmax(8rem,auto)_1fr] gap-x-6 gap-y-1 py-2">
      {group.rows.map((row, i) => (
        <div key={i} className="contents">
          <dt className="opacity-70">{row.name}</dt>
          <dd
            className={`flex items-start gap-1.5 [overflow-wrap:anywhere] ${
              row.level === Level.WARNING
                ? "text-amber-700 dark:text-amber-400"
                : ""
            }`}
          >
            {row.level === Level.WARNING && (
              <TriangleAlert
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-label="Warning"
              />
            )}
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
    {group.actions.length > 0 && (
      <div className="border-t border-base-300 pt-1">
        {group.actions.map((a) => (
          <ActionRow key={a.id} action={a} onRun={onRun} />
        ))}
      </div>
    )}
  </section>
);

export interface DiagnosticsViewProps {
  // undefined: locked or loading
  state?: ReadResponse;
  paused?: boolean;
  onRun: Run;
}

// Drawn from what the keyboard says about itself, so a new line or action in
// the firmware needs nothing here
export const DiagnosticsView = ({
  state,
  paused,
  onRun,
}: DiagnosticsViewProps) => (
  <div className="relative min-h-0 overflow-y-auto bg-base-300 p-4">
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      {paused && (
        <p className="text-center">
          Paused, so that the keyboard can lock itself. Move the mouse to go on.
        </p>
      )}
      {state ? (
        state.groups.map((g) => (
          <GroupSection key={g.key} group={g} onRun={onRun} />
        ))
      ) : (
        <p className="text-center">Asking the keyboard…</p>
      )}
    </div>
  </div>
);

export const DiagnosticsPage = ({
  subsystem,
}: {
  subsystem: CustomSubsystem;
}) => {
  const { state, paused, run } = useDiagnostics(subsystem);

  return <DiagnosticsView state={state} paused={paused} onRun={run} />;
};
