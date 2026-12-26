import { type ReactNode, useEffect, useState } from "react";
import { Button } from "react-aria-components";

import { GenericModal } from "../GenericModal";
import { useModalRef } from "../misc/useModalRef";
import type { KeymapPlan } from "./keymap-part";
import type { SettingsPlan } from "./settings-part";
import type { ConfigFileState, Review } from "./useConfigFile";

const Lines = ({ lines }: { lines: string[] }) => (
  <ul className="list-disc pl-6">
    {lines.map((line, i) => (
      <li key={i}>{line}</li>
    ))}
  </ul>
);

const Actions = ({ children }: { children: ReactNode }) => (
  <div className="mt-4 flex justify-end gap-3">{children}</div>
);

const Action = ({
  label,
  isDisabled,
  onPress,
}: {
  label: string;
  isDisabled?: boolean;
  onPress: () => void;
}) => (
  <Button
    className="rounded bg-base-200 px-3 py-2 enabled:hover:bg-base-300 disabled:opacity-50"
    isDisabled={isDisabled}
    onPress={onPress}
  >
    {label}
  </Button>
);

type Plan = KeymapPlan | SettingsPlan;

// What there is to import of a part, if anything
const usable = <P extends Plan>(part?: P | string): P | undefined =>
  typeof part === "object" && part.changes.length > 0 ? part : undefined;

const Part = ({
  title,
  part,
  chosen,
  onChoose,
}: {
  title: string;
  part?: Plan | string;
  chosen: boolean;
  onChoose: (chosen: boolean) => void;
}) => {
  if (part === undefined) {
    return null;
  }

  const canImport = !!usable(part);

  return (
    <section className="mt-4">
      <label className="flex items-center gap-2 font-semibold">
        <input
          type="checkbox"
          className="accent-primary"
          checked={canImport && chosen}
          disabled={!canImport}
          onChange={(e) => onChoose(e.target.checked)}
        />
        {title}
      </label>
      {typeof part === "string" ? (
        <p>{part}</p>
      ) : (
        <>
          {canImport ? (
            <Lines lines={part.changes} />
          ) : (
            <p>Nothing would change.</p>
          )}
          {part.skipped.length > 0 && (
            <>
              <p className="mt-2">Left out, these stay as they are:</p>
              <Lines lines={part.skipped} />
            </>
          )}
        </>
      )}
    </section>
  );
};

const ReviewImport = ({
  review,
  onImport,
  onClose,
}: {
  review: Review;
  onImport: (keymap?: KeymapPlan, settings?: SettingsPlan) => void;
  onClose: () => void;
}) => {
  const [withKeymap, setWithKeymap] = useState(true);
  const [withSettings, setWithSettings] = useState(true);
  const keymap = withKeymap ? usable(review.keymap) : undefined;
  const settings = withSettings ? usable(review.settings) : undefined;
  const exported = new Date(review.exported);

  return (
    <>
      <h2 className="text-lg">Import</h2>
      <p>
        From {review.keyboard || "a keyboard without a name"}
        {!isNaN(exported.getTime()) && `, ${exported.toLocaleString()}`}
      </p>
      {review.otherKeyboard !== undefined && (
        <p className="font-semibold">
          This keyboard is another one: {review.otherKeyboard}
        </p>
      )}
      <div className="max-h-[55vh] overflow-y-auto">
        <Part
          title="Keymap"
          part={review.keymap}
          chosen={withKeymap}
          onChoose={setWithKeymap}
        />
        <Part
          title="Settings"
          part={review.settings}
          chosen={withSettings}
          onChoose={setWithSettings}
        />
      </div>
      <p className="mt-4 opacity-70">
        In effect at once. Save keeps it, Undo takes it back.
      </p>
      <Actions>
        <Action label="Cancel" onPress={onClose} />
        <Action
          label="Import"
          isDisabled={!keymap && !settings}
          onPress={() => onImport(keymap, settings)}
        />
      </Actions>
    </>
  );
};

export interface ConfigFileModalProps {
  state?: ConfigFileState;
  onImport: (keymap?: KeymapPlan, settings?: SettingsPlan) => void;
  onClose: () => void;
}

export const ConfigFileModal = ({
  state,
  onImport,
  onClose,
}: ConfigFileModalProps) => {
  const ref = useModalRef(!!state);
  const busy = state?.step === "busy";

  // Escape would hide that it is still reading or writing
  useEffect(() => {
    const dialog = ref.current;
    const stay = (e: Event) => busy && e.preventDefault();

    dialog?.addEventListener("cancel", stay);
    return () => dialog?.removeEventListener("cancel", stay);
  }, [ref, busy]);

  return (
    <GenericModal
      ref={ref}
      className="min-w-80 max-w-[min(40rem,90vw)]"
      onClose={onClose}
    >
      {state?.step === "busy" && <p role="status">{state.text}</p>}
      {state?.step === "review" && (
        <ReviewImport
          review={state.review}
          onImport={onImport}
          onClose={onClose}
        />
      )}
      {state?.step === "problems" && (
        <>
          <h2 className="text-lg">{state.title}</h2>
          <div className="max-h-[55vh] overflow-y-auto">
            <Lines lines={state.problems} />
          </div>
          <Actions>
            <Action label="Close" onPress={onClose} />
          </Actions>
        </>
      )}
    </GenericModal>
  );
};
