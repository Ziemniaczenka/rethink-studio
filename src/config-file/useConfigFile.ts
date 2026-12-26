import { useCallback, useContext, useEffect, useState } from "react";

import { listBehaviors } from "../behaviors/list-behaviors";
import { ConnectionContext } from "../rpc/ConnectionContext";
import type { Settings } from "../settings/useSettings";
import { UndoRedoContext } from "../undoRedo";
import { usePub } from "../usePubSub";
import {
  downloadConfigFile,
  FORMAT,
  parseConfigFile,
  pickFile,
  VERSION,
} from "./config-file";
import {
  applyKeymap,
  keymapToFile,
  layerLabel,
  planKeymap,
  readKeymap,
  targetOf,
  type KeymapPlan,
  type TargetLayer,
} from "./keymap-part";
import {
  planSettings,
  settingsToFile,
  type SettingsPlan,
} from "./settings-part";

export interface Review {
  // The file's
  keyboard: string;
  exported: string;
  // This one's, if it is another
  otherKeyboard?: string;
  // A string says why it can't be imported; undefined: not in the file
  keymap?: KeymapPlan | string;
  settings?: SettingsPlan | string;
}

export type ConfigFileState =
  | { step: "busy"; text: string }
  | { step: "review"; review: Review }
  | { step: "problems"; title: string; problems: string[] };

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

const attempt = <T>(plan: () => T): T | string => {
  try {
    return plan();
  } catch (e) {
    return messageOf(e);
  }
};

// Export and import of the connected keyboard's keymap and settings. `state`
// is what to show about it, if anything.
export function useConfigFile(settings: Settings, keyboard: string) {
  const { conn } = useContext(ConnectionContext);
  const undoRedo = useContext(UndoRedoContext);
  const pub = usePub();
  const [state, setState] = useState<ConfigFileState | undefined>();
  const { available, groups, set: setSetting } = settings;

  useEffect(() => {
    if (!conn) {
      setState(undefined);
    }
  }, [conn]);

  const close = useCallback(() => setState(undefined), []);

  const showProblems = (title: string, problems: string[]) =>
    setState(
      problems.length > 0 ? { step: "problems", title, problems } : undefined,
    );

  const exportFile = async () => {
    if (!conn) {
      return;
    }
    setState({ step: "busy", text: "Reading the keyboard…" });
    try {
      if (available && !groups) {
        throw new Error("The settings are still loading. Try again.");
      }
      const behaviors = await listBehaviors(conn);
      const keymap = keymapToFile(await readKeymap(conn), behaviors);
      downloadConfigFile({
        format: FORMAT,
        version: VERSION,
        keyboard,
        exported: new Date().toISOString(),
        keymap,
        settings: groups && settingsToFile(groups),
      });
      showProblems(
        "Exported, but an import will leave out these keys",
        keymap.layers.flatMap((layer) =>
          layer.bindings.flatMap(({ behavior }, key) =>
            behavior ? [] : [`${layerLabel(layer)}, key ${key + 1}`],
          ),
        ),
      );
    } catch (e) {
      showProblems("Nothing was exported", [messageOf(e)]);
    }
  };

  const review = async (picked: File) => {
    if (!conn) {
      return;
    }
    setState({ step: "busy", text: "Comparing with the keyboard…" });
    try {
      const file = parseConfigFile(await picked.text());
      const keymap = file.keymap && (await readKeymap(conn));
      const behaviors = file.keymap && (await listBehaviors(conn));
      setState({
        step: "review",
        review: {
          keyboard: file.keyboard,
          exported: file.exported,
          otherKeyboard: file.keyboard === keyboard ? undefined : keyboard,
          keymap:
            keymap &&
            attempt(() => planKeymap(file.keymap!, keymap, behaviors!)),
          settings:
            file.settings &&
            (groups
              ? planSettings(file.settings, groups)
              : "This keyboard has no settings."),
        },
      });
    } catch (e) {
      showProblems("Nothing was imported", [messageOf(e)]);
    }
  };

  // Never throws, as Undo and Redo would stay locked
  const write = async (
    target: TargetLayer[] | undefined,
    values: { id: number; label: string; value: number }[],
  ): Promise<string[]> => {
    const problems: string[] = [];
    if (!conn) {
      return ["The keyboard isn't connected."];
    }
    try {
      if (target) {
        problems.push(...(await applyKeymap(conn, target)));
      }
      for (const { id, label, value } of values) {
        if ((await setSetting(id, value)) !== value) {
          problems.push(label);
        }
      }
    } catch (e) {
      problems.push(messageOf(e));
    }
    if (target) {
      // Also after half an import: the page shows what the keyboard has
      await readKeymap(conn).then(
        (keymap) => pub("keymap.replaced", keymap),
        () => undefined,
      );
    }
    return problems;
  };

  const importReviewed = async (keymap?: KeymapPlan, chosen?: SettingsPlan) => {
    const values = chosen?.values ?? [];

    await undoRedo?.(async () => {
      setState({ step: "busy", text: "Writing to the keyboard…" });
      let before: TargetLayer[] | undefined;
      try {
        before = keymap && conn ? targetOf(await readKeymap(conn)) : undefined;
      } catch (e) {
        showProblems("Nothing was imported", [messageOf(e)]);
        return async () => {};
      }

      showProblems(
        "The keyboard didn't take everything",
        await write(keymap?.target, values),
      );

      return async () => {
        setState({ step: "busy", text: "Undoing the import…" });
        showProblems(
          "Not everything could be undone",
          await write(
            before,
            values.map((v) => ({ ...v, value: v.before })),
          ),
        );
      };
    });
  };

  return {
    state,
    close,
    exportFile,
    importFile: () => pickFile(review),
    importReviewed,
  };
}
