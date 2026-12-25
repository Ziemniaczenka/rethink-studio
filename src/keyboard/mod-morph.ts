import type { GetBehaviorDetailsResponse } from "@zmkfirmware/zmk-studio-ts-client/behaviors";
import type { BehaviorBinding } from "@zmkfirmware/zmk-studio-ts-client/keymap";

import { describeBinding, type LayerInfo } from "./binding-label-parts";

type BehaviorMap = Record<number, GetBehaviorDetailsResponse>;

/** One of the things a key does, depending on the modifiers held. */
export interface ModMorphLine {
  /** "Ctrl", "Shift/Win", "Alt+Shift"; empty for the key alone. */
  mods: string;
  binding: BehaviorBinding;
}

// HID modifier flags: the left one, and the right one four bits up
const MODIFIERS: [number, string][] = [
  [0x01, "Ctrl"],
  [0x04, "Alt"],
  [0x02, "Shift"],
  [0x08, "Win"],
];

/** Any of these modifiers: "Shift", or "LShift" where only one side counts. */
const anyOf = (mods: number): string =>
  MODIFIERS.flatMap(([left, name]) => {
    const l = mods & left;
    const r = mods & (left << 4);
    return l && r ? [name] : l ? [`L${name}`] : r ? [`R${name}`] : [];
  }).join("/");

// The firmware can't nest them without end, but a broken answer could
const MAX_DEPTH = 8;

const walk = (
  binding: BehaviorBinding,
  behaviors: BehaviorMap,
  held: string[],
  depth: number,
): ModMorphLine[] => {
  const { mods, normal, morph } = behaviors[binding.behaviorId]?.modMorph ?? {};

  if (!mods || !normal || !morph || depth >= MAX_DEPTH) {
    return [{ mods: held.join("+"), binding }];
  }

  return [
    ...walk(normal, behaviors, held, depth + 1),
    ...walk(morph, behaviors, [...held, anyOf(mods)], depth + 1),
  ];
};

/**
 * What a mod-morph key does alone and with each modifier, following mod-morphs
 * inside it. Undefined for other behaviors, and with firmware that doesn't
 * tell (only ReThink's does, patches/zmk/0005).
 */
export const modMorphLines = (
  binding: BehaviorBinding,
  behaviors: BehaviorMap,
): ModMorphLine[] | undefined =>
  behaviors[binding.behaviorId]?.modMorph
    ? walk(binding, behaviors, [], 0)
    : undefined;

/** The whole name of what a binding does, e.g. "Pointing Stick: On/Off". */
export const bindingTitle = (
  binding: BehaviorBinding,
  behaviors: BehaviorMap,
  layers: LayerInfo[],
): string => {
  const behavior = behaviors[binding.behaviorId];
  const name = behavior?.displayName ?? "Unknown";
  const { primary, secondary } = describeBinding(binding, behavior, layers);
  const values = [secondary, primary]
    .map((l) => l?.title ?? l?.text)
    .filter((t) => t && t !== name)
    .join(", ");

  return values ? `${name}: ${values}` : name;
};

/**
 * Mod-morphs that only serve inside another one: no use on a key of their
 * own, so left out of the list to pick from.
 */
export const innerModMorphs = (
  behaviors: GetBehaviorDetailsResponse[],
): Set<number> => {
  const morphs = new Set(behaviors.filter((b) => b.modMorph).map((b) => b.id));

  return new Set(
    behaviors
      .flatMap((b) => [b.modMorph?.normal, b.modMorph?.morph])
      .flatMap((b) => (b && morphs.has(b.behaviorId) ? [b.behaviorId] : [])),
  );
};
