// The file that Export writes and Import reads: a keymap, settings, or both.
// Behaviors and settings are in it by name, as a keyboard gives out their
// numbers itself; layers by their id, which other parts of the firmware refer
// to and which stays when layers are reordered.

export const FORMAT = "zmk-studio-config";
export const VERSION = 1;

export interface FileBinding {
  behavior: string;
  param1: number;
  param2: number;
}

export interface FileLayer {
  id: number;
  name: string;
  bindings: FileBinding[];
}

export interface FileKeymap {
  // In the order in which they lie on top of each other
  layers: FileLayer[];
}

// Group, setting, value. All groups the keyboard had, but only the settings
// that weren't at their default.
export type FileSettings = Record<string, Record<string, number>>;

export interface ConfigFile {
  format: typeof FORMAT;
  version: typeof VERSION;
  keyboard: string;
  exported: string;
  keymap?: FileKeymap;
  settings?: FileSettings;
}

type Json = Record<string, unknown>;

const isObject = (v: unknown): v is Json =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const isUint32 = (v: unknown): v is number =>
  Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 0xffffffff;

const isInt32 = (v: unknown): v is number =>
  Number.isInteger(v) && (v as number) === ((v as number) | 0);

const isBinding = (v: unknown): v is FileBinding =>
  isObject(v) &&
  typeof v.behavior === "string" &&
  isUint32(v.param1) &&
  isUint32(v.param2);

const isLayer = (v: unknown): v is FileLayer =>
  isObject(v) &&
  isUint32(v.id) &&
  typeof v.name === "string" &&
  Array.isArray(v.bindings) &&
  v.bindings.every(isBinding);

const isKeymap = (v: unknown): v is FileKeymap =>
  isObject(v) &&
  Array.isArray(v.layers) &&
  v.layers.length > 0 &&
  v.layers.every(isLayer) &&
  new Set(v.layers.map((l) => l.id)).size === v.layers.length;

const isSettings = (v: unknown): v is FileSettings =>
  isObject(v) &&
  Object.values(v).every((g) => isObject(g) && Object.values(g).every(isInt32));

// Throws an Error to show to the user
export function parseConfigFile(text: string): ConfigFile {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    data = undefined;
  }

  if (!isObject(data) || data.format !== FORMAT) {
    throw new Error("This isn't a file exported from this Studio.");
  }
  if (data.version !== VERSION) {
    throw new Error("The file comes from a newer Studio than this one.");
  }
  if (
    typeof data.keyboard !== "string" ||
    typeof data.exported !== "string" ||
    (data.keymap !== undefined && !isKeymap(data.keymap)) ||
    (data.settings !== undefined && !isSettings(data.settings)) ||
    (data.keymap === undefined && data.settings === undefined)
  ) {
    throw new Error("The file is damaged.");
  }

  return data as unknown as ConfigFile;
}

export function downloadConfigFile(file: ConfigFile) {
  const day = new Date(file.exported).toLocaleDateString("sv"); // 2026-12-31
  const name = file.keyboard.replace(/[^\w-]+/g, "-") || "keyboard";
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(file, null, 2)], { type: "application/json" }),
  );
  const link = document.createElement("a");

  link.href = url;
  link.download = `${name}-${day}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function pickFile(onPick: (file: File) => void) {
  const input = document.createElement("input");

  input.type = "file";
  input.accept = ".json,application/json";
  input.onchange = () => input.files?.[0] && onPick(input.files[0]);
  input.click();
}
