import {
  type PropsWithChildren,
  type ReactNode,
  useContext,
  useId,
} from "react";
import { Button } from "react-aria-components";
import { RotateCcw, TriangleAlert } from "lucide-react";

import { useLocalStorageState } from "../misc/useLocalStorageState";
import { UndoRedoContext } from "../undoRedo";
import { describe } from "./describe";
import { SettingControl } from "./SettingControl";
import { type Group, type Setting } from "./settings-rpc";

type SetSetting = (id: number, value: number) => Promise<number | undefined>;

const SettingRow = ({
  setting,
  onChange,
}: {
  setting: Setting;
  onChange: (value: number) => void;
}) => {
  const labelId = useId();
  const changed = setting.value !== setting.defaultValue;

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
      <div className="min-w-60 flex-1">
        <span id={labelId}>{setting.name || setting.key}</span>
        {setting.help && <p className="opacity-70">{setting.help}</p>}
        {setting.warning && (
          <p className="mt-1 flex items-start gap-1.5 text-amber-700 dark:text-amber-400">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            {setting.warning}
          </p>
        )}
      </div>
      <div className="flex items-center gap-2">
        <SettingControl
          setting={setting}
          labelId={labelId}
          onChange={onChange}
        />
        <Button
          className={`rounded p-1.5 hover:bg-base-300 ${changed ? "" : "invisible"}`}
          aria-label={`${setting.name}: back to ${describe(setting, setting.defaultValue)}`}
          onPress={() => onChange(setting.defaultValue)}
        >
          <RotateCcw className="w-4" />
        </Button>
      </div>
    </div>
  );
};

// Folds away under its title, and stays as it was left: the page is unmounted
// while the keymap shows
const Fold = ({
  id,
  title,
  initially,
  className,
  children,
}: PropsWithChildren<{
  id: string;
  title: ReactNode;
  initially: "open" | "closed";
  className: string;
}>) => {
  const [state, setState] = useLocalStorageState<"open" | "closed">(
    `settingsFold.${id}`,
    initially,
  );

  return (
    <details
      className={className}
      open={state === "open"}
      onToggle={(e) => setState(e.currentTarget.open ? "open" : "closed")}
    >
      <summary className="cursor-pointer">{title}</summary>
      {children}
    </details>
  );
};

const GroupSection = ({
  group,
  onChange,
}: {
  group: Group;
  onChange: (setting: Setting, value: number) => void;
}) => {
  const rows = (settings: Setting[]) => (
    <div className="divide-y divide-base-300">
      {settings.map((s) => (
        <SettingRow key={s.key} setting={s} onChange={(v) => onChange(s, v)} />
      ))}
    </div>
  );
  const basic = group.settings.filter((s) => !s.advanced);
  const advanced = group.settings.filter((s) => s.advanced);

  return (
    <Fold
      id={group.key}
      title={
        <h2 className="inline font-semibold">{group.name || group.key}</h2>
      }
      initially="open"
      className="rounded-lg bg-base-100 px-5 py-3"
    >
      {rows(basic)}
      {advanced.length > 0 && (
        <Fold
          id={`${group.key}.advanced`}
          title="Advanced"
          initially="closed"
          className="border-t border-base-300 py-3"
        >
          {rows(advanced)}
        </Fold>
      )}
    </Fold>
  );
};

export interface SettingsPageProps {
  // undefined: locked or loading
  groups?: Group[];
  onSet: SetSetting;
}

// Drawn from what the keyboard says about its settings, so a new one in the
// firmware needs nothing here
export const SettingsPage = ({ groups, onSet }: SettingsPageProps) => {
  const undoRedo = useContext(UndoRedoContext);

  const change = (setting: Setting, value: number) => {
    const before = setting.value ?? setting.defaultValue;

    undoRedo?.(async () => {
      await onSet(setting.id, value);
      return async () => {
        await onSet(setting.id, before);
      };
    });
  };

  return (
    <div className="relative min-h-0 overflow-y-auto bg-base-300 p-4">
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        {groups ? (
          groups.map((g) => (
            <GroupSection key={g.key} group={g} onChange={change} />
          ))
        ) : (
          <p className="text-center">Reading the settings…</p>
        )}
      </div>
    </div>
  );
};
