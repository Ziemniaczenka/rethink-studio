import { Type, type Setting } from "./settings-rpc";

// What the keyboard calls a value, such as "Never" for 0
export const nameOf = (setting: Setting, value: number) =>
  setting.choices.find((c) => c.value === value)?.label;

export const describe = (setting: Setting, value: number) => {
  if (setting.type === Type.BOOL) {
    return value ? "on" : "off";
  }
  return (
    nameOf(setting, value) || [value, setting.unit].filter(Boolean).join(" ")
  );
};
