import type {
  RequestResponse,
  RpcConnection,
} from "@zmkfirmware/zmk-studio-ts-client";
import {
  SetLayerBindingResponse,
  SetLayerPropsResponse,
  type BehaviorBinding,
  type Keymap,
  type Request as KeymapRequest,
} from "@zmkfirmware/zmk-studio-ts-client/keymap";

import type { BehaviorMap } from "../behaviors/list-behaviors";
import { call_rpc } from "../rpc/logging";
import type { FileKeymap } from "./config-file";

export interface TargetLayer {
  id: number;
  // undefined, here and for a key: leave it as it is
  name?: string;
  bindings: (BehaviorBinding | undefined)[];
}

export interface KeymapPlan {
  target: TargetLayer[];
  // To show: what changes, and what can't be taken over
  changes: string[];
  skipped: string[];
}

const same = (a: BehaviorBinding, b: BehaviorBinding) =>
  a.behaviorId === b.behaviorId &&
  a.param1 === b.param1 &&
  a.param2 === b.param2;

const count = (n: number, what: string) => `${n} ${what}${n === 1 ? "" : "s"}`;

export const layerLabel = (layer: { id: number; name?: string }) =>
  layer.name || `Layer ${layer.id}`;

export const keymapToFile = (
  keymap: Keymap,
  behaviors: BehaviorMap,
): FileKeymap => ({
  layers: keymap.layers.map(({ id, name, bindings }) => ({
    id,
    name,
    bindings: bindings.map(({ behaviorId, param1, param2 }) => ({
      behavior: behaviors[behaviorId]?.displayName ?? "",
      param1,
      param2,
    })),
  })),
});

// The keymap as it is, to go back to
export const targetOf = (keymap: Keymap): TargetLayer[] =>
  keymap.layers.map(({ id, name, bindings }) => ({ id, name, bindings }));

// Changes nothing yet. Throws an Error to show if the file's keymap is for
// another kind of keyboard.
export function planKeymap(
  file: FileKeymap,
  keymap: Keymap,
  behaviors: BehaviorMap,
): KeymapPlan {
  const keys = keymap.layers[0]?.bindings.length ?? 0;
  const other = file.layers.find((l) => l.bindings.length !== keys);
  if (other) {
    throw new Error(
      `It is for a keyboard with ${count(other.bindings.length, "key")}, this one has ${keys}.`,
    );
  }

  const skipped: string[] = [];
  const changes: string[] = [];

  // A name that several share says nothing
  const idByName = new Map<string, number | undefined>();
  for (const { id, displayName } of Object.values(behaviors)) {
    idByName.set(displayName, idByName.has(displayName) ? undefined : id);
  }

  const room = keymap.layers.length + keymap.availableLayers;
  const layers = file.layers.filter((layer) => {
    if (layer.id >= room) {
      skipped.push(`${layerLabel(layer)}: this keyboard has no such layer`);
    }
    return layer.id < room;
  });
  if (layers.length === 0) {
    throw new Error("None of its layers exist on this keyboard.");
  }

  const target = layers.map((layer): TargetLayer => {
    const label = layerLabel(layer);
    // The keyboard keeps the end of the string in it, too
    const fits =
      new TextEncoder().encode(layer.name).length < keymap.maxLayerNameLength;
    if (!fits) {
      skipped.push(`${label}: the name is too long`);
    }
    return {
      id: layer.id,
      name: fits ? layer.name : undefined,
      bindings: layer.bindings.map(({ behavior, param1, param2 }, key) => {
        const behaviorId = idByName.get(behavior);
        if (behaviorId === undefined) {
          skipped.push(
            `${label}, key ${key + 1}: this keyboard has no “${behavior}”`,
          );
          return undefined;
        }
        return { behaviorId, param1, param2 };
      }),
    };
  });

  for (const layer of target) {
    const now = keymap.layers.find((l) => l.id === layer.id);
    if (!now) {
      changes.push(`${layerLabel(layer)}: layer added`);
      continue;
    }
    if (layer.name !== undefined && layer.name !== now.name) {
      changes.push(`${layerLabel(now)}: renamed to ${layerLabel(layer)}`);
    }
    const n = layer.bindings.filter(
      (b, key) => b && !same(b, now.bindings[key]),
    ).length;
    if (n > 0) {
      changes.push(`${layerLabel(now)}: ${count(n, "key")}`);
    }
  }
  for (const now of keymap.layers) {
    if (!target.some((l) => l.id === now.id)) {
      changes.push(`${layerLabel(now)}: layer removed`);
    }
  }
  const stay = keymap.layers.filter((l) => target.some((t) => t.id === l.id));
  const wanted = target.filter((t) => stay.some((l) => l.id === t.id));
  if (stay.some((l, i) => l.id !== wanted[i].id)) {
    changes.push("Order of the layers");
  }

  return { target, changes, skipped };
}

const ask = async (
  conn: RpcConnection,
  keymap: KeymapRequest,
): Promise<NonNullable<RequestResponse["keymap"]>> => {
  const resp = await call_rpc(conn, { keymap });
  if (!resp?.keymap) {
    throw new Error("The keyboard stopped answering or locked itself.");
  }
  return resp.keymap;
};

export async function readKeymap(conn: RpcConnection): Promise<Keymap> {
  const keymap = (await ask(conn, { getKeymap: true })).getKeymap;
  if (!keymap) {
    throw new Error("The keyboard didn't tell its keymap.");
  }
  return keymap;
}

// Makes the keyboard's keymap the target, writing only what differs. Nothing
// is saved. Returns what the keyboard refused; throws if it stops answering.
export async function applyKeymap(
  conn: RpcConnection,
  target: TargetLayer[],
): Promise<string[]> {
  const refused: string[] = [];
  const { layers } = await readKeymap(conn);
  const isWanted = (id: number) => target.some((l) => l.id === id);

  // Missing ones first, so that there is always a layer. The keyboard doesn't
  // mind restoring one twice, so only those that aren't there.
  for (const { id, name } of target) {
    if (layers.some((l) => l.id === id)) {
      continue;
    }
    const { restoreLayer } = await ask(conn, {
      restoreLayer: { layerId: id, atIndex: layers.length },
    });
    if (restoreLayer?.ok) {
      layers.push(restoreLayer.ok);
    } else {
      refused.push(`${layerLabel({ id, name })}: adding the layer`);
    }
  }

  for (let i = layers.length - 1; i >= 0; i--) {
    if (isWanted(layers[i].id)) {
      continue;
    }
    const { removeLayer } = await ask(conn, {
      removeLayer: { layerIndex: i },
    });
    if (removeLayer?.ok) {
      layers.splice(i, 1);
    } else {
      refused.push(`${layerLabel(layers[i])}: removing the layer`);
    }
  }

  const wanted = target.filter(({ id }) => layers.some((l) => l.id === id));
  for (let i = 0; i < wanted.length; i++) {
    const from = layers.findIndex((l) => l.id === wanted[i].id);
    if (from === i) {
      continue;
    }
    const { moveLayer } = await ask(conn, {
      moveLayer: { startIndex: from, destIndex: i },
    });
    if (!moveLayer?.ok) {
      refused.push("Order of the layers");
      break;
    }
    layers.splice(i, 0, ...layers.splice(from, 1));
  }

  for (const { id, name, bindings } of wanted) {
    const now = layers.find((l) => l.id === id)!;

    if (name !== undefined && name !== now.name) {
      const { setLayerProps } = await ask(conn, {
        setLayerProps: { layerId: id, name },
      });
      if (setLayerProps !== SetLayerPropsResponse.SET_LAYER_PROPS_RESP_OK) {
        refused.push(`${layerLabel(now)}: the name ${name}`);
      }
    }

    for (const [keyPosition, binding] of bindings.entries()) {
      if (!binding || same(binding, now.bindings[keyPosition])) {
        continue;
      }
      const { setLayerBinding } = await ask(conn, {
        setLayerBinding: { layerId: id, keyPosition, binding },
      });
      if (
        setLayerBinding !== SetLayerBindingResponse.SET_LAYER_BINDING_RESP_OK
      ) {
        refused.push(`${layerLabel({ id, name })}, key ${keyPosition + 1}`);
      }
    }
  }

  return refused;
}
