import { useEffect, useState } from "react";
import {
  Slider,
  SliderOutput,
  SliderThumb,
  SliderTrack,
  Switch,
} from "react-aria-components";

import { nameOf } from "./describe";
import { Type, type Setting } from "./settings-rpc";

export interface SettingControlProps {
  setting: Setting;
  labelId: string;
  onChange: (value: number) => void;
}

const withUnit = (value: number | string, unit: string) =>
  unit ? `${value} ${unit}` : `${value}`;

const NumberControl = ({ setting, labelId, onChange }: SettingControlProps) => {
  const value = setting.value ?? setting.defaultValue;
  // While dragging or typing; the keyboard hears of it at the end
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);

  const commit = (v: number) => {
    const next = Math.min(setting.max, Math.max(setting.min, Math.round(v)));
    setDraft(next);
    if (next !== value) {
      onChange(next);
    }
  };

  return (
    <div className="flex items-center gap-3">
      <Slider
        className="w-40"
        aria-labelledby={labelId}
        minValue={setting.min}
        maxValue={setting.max}
        value={draft}
        onChange={(v) => setDraft(v as number)}
        onChangeEnd={(v) => commit(v as number)}
      >
        <SliderOutput className="sr-only" />
        <SliderTrack className="relative h-6 w-full before:absolute before:top-1/2 before:h-1 before:w-full before:-translate-y-1/2 before:rounded before:bg-base-300 before:content-['']">
          <SliderThumb
            aria-labelledby={labelId}
            className="top-1/2 h-4 w-4 rounded-full bg-primary outline-offset-2 rac-focus-visible:outline rac-focus-visible:outline-2 rac-focus-visible:outline-primary"
          />
        </SliderTrack>
      </Slider>
      <input
        className="h-8 w-20 rounded bg-base-200 px-2 text-right"
        type="number"
        aria-labelledby={labelId}
        min={setting.min}
        max={setting.max}
        value={Number.isNaN(draft) ? "" : draft}
        onChange={(e) => setDraft(e.target.valueAsNumber)}
        onBlur={() => commit(Number.isNaN(draft) ? value : draft)}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
      {/* As wide with a name as with the unit, so nothing moves while dragging */}
      <span className="w-16 opacity-70">
        {nameOf(setting, draft) || setting.unit}
      </span>
    </div>
  );
};

// The keyboard's description decides the control. A type this page doesn't
// know yet is a number, as proto/settings.proto promises.
export const SettingControl = (props: SettingControlProps) => {
  const { setting, labelId, onChange } = props;
  const value = setting.value ?? setting.defaultValue;

  switch (setting.type) {
    case Type.BOOL:
      return (
        <Switch
          className="group flex cursor-pointer items-center"
          aria-labelledby={labelId}
          isSelected={value !== 0}
          onChange={(on) => onChange(on ? 1 : 0)}
        >
          <div className="h-6 w-11 rounded-full bg-base-300 p-1 outline-offset-2 transition-colors group-rac-selected:bg-primary group-rac-focus-visible:outline group-rac-focus-visible:outline-2 group-rac-focus-visible:outline-primary">
            <div className="h-4 w-4 rounded-full bg-base-100 transition-transform group-rac-selected:translate-x-5" />
          </div>
        </Switch>
      );
    case Type.CHOICE:
      return (
        <select
          className="h-8 rounded bg-base-200 px-2"
          aria-labelledby={labelId}
          value={value}
          onChange={(e) => onChange(parseInt(e.target.value))}
        >
          {setting.choices.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label || withUnit(c.value, setting.unit)}
            </option>
          ))}
        </select>
      );
    default:
      return <NumberControl {...props} />;
  }
};
