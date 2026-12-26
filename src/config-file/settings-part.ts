import { describe } from "../settings/describe";
import { Type, type Group, type Setting } from "../settings/settings-rpc";
import type { FileSettings } from "./config-file";

export interface SettingChange {
  id: number;
  label: string;
  before: number;
  value: number;
}

export interface SettingsPlan {
  values: SettingChange[];
  // To show: what changes, and what can't be taken over
  changes: string[];
  skipped: string[];
}

const valueOf = (s: Setting) => s.value ?? s.defaultValue;

const accepts = (s: Setting, value: number) => {
  switch (s.type) {
    case Type.BOOL:
      return value === 0 || value === 1;
    case Type.CHOICE:
      return s.choices.some((c) => c.value === value);
    default:
      return value >= s.min && value <= s.max;
  }
};

export const settingsToFile = (groups: Group[]): FileSettings =>
  Object.fromEntries(
    groups.map((g) => [
      g.key,
      Object.fromEntries(
        g.settings
          .filter((s) => valueOf(s) !== s.defaultValue)
          .map((s) => [s.key, valueOf(s)]),
      ),
    ]),
  );

// A setting that its group in the file doesn't have goes back to its default,
// as only the others are in there. Groups the file lacks stay as they are: its
// keyboard didn't have them.
export function planSettings(file: FileSettings, groups: Group[]) {
  const plan: SettingsPlan = { values: [], changes: [], skipped: [] };

  for (const [groupKey, values] of Object.entries(file)) {
    const group = groups.find((g) => g.key === groupKey);

    for (const [key, value] of Object.entries(values)) {
      const setting = group?.settings.find((s) => s.key === key);
      if (!setting) {
        plan.skipped.push(`${groupKey}/${key}: this keyboard doesn't have it`);
      } else if (!accepts(setting, value)) {
        plan.skipped.push(
          `${group!.name}, ${setting.name}: ${value} isn't possible here`,
        );
      }
    }

    for (const setting of group?.settings ?? []) {
      const inFile = Object.entries(values).find(([k]) => k === setting.key);
      const value = inFile ? inFile[1] : setting.defaultValue;
      const before = valueOf(setting);

      if (value !== before && accepts(setting, value)) {
        const label = `${group!.name}, ${setting.name}`;
        plan.values.push({ id: setting.id, label, before, value });
        plan.changes.push(
          `${label}: ${describe(setting, before)} → ${describe(setting, value)}`,
        );
      }
    }
  }

  return plan;
}
