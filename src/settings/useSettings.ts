import { useCallback, useContext, useEffect, useState } from "react";
import { produce } from "immer";
import { LockState } from "@zmkfirmware/zmk-studio-ts-client/core";

import { useCustomSubsystem } from "../rpc/custom-subsystem";
import { LockStateContext } from "../rpc/LockStateContext";
import {
  decodeNotification,
  discardSettings,
  listSettings,
  saveSettings,
  setSetting,
  SETTINGS_SUBSYSTEM,
  type Group,
} from "./settings-rpc";

export interface Settings {
  // The keyboard has settings; false until it answered
  available: boolean;
  // undefined while locked or loading
  groups?: Group[];
  unsaved: boolean;
  // The value in effect after it, which is the old one if it was refused
  set: (id: number, value: number) => Promise<number | undefined>;
  // Both do nothing, successfully, on a keyboard without settings
  save: () => Promise<boolean>;
  discard: () => Promise<boolean>;
}

// The connected keyboard's settings, kept up to date with changes made on it
export function useSettings(): Settings {
  const lockState = useContext(LockStateContext);
  const [groups, setGroups] = useState<Group[] | undefined>();
  const [unsaved, setUnsaved] = useState(false);

  const applyValue = useCallback((id: number, value: number) => {
    setGroups(
      produce((draft: Group[] | undefined) => {
        for (const group of draft ?? []) {
          const setting = group.settings.find((s) => s.id === id);
          if (setting) {
            setting.value = value;
          }
        }
      }),
    );
  }, []);

  const subsystem = useCustomSubsystem(
    SETTINGS_SUBSYSTEM,
    useCallback(
      (payload) => {
        const { changed, unsavedChanges } = decodeNotification(payload);
        if (changed) {
          applyValue(changed.id, changed.value);
        }
        if (unsavedChanges !== undefined) {
          setUnsaved(unsavedChanges);
        }
      },
      [applyValue],
    ),
  );

  useEffect(() => {
    let ignore = false;

    setGroups(undefined);
    setUnsaved(false);
    if (
      subsystem &&
      lockState === LockState.ZMK_STUDIO_CORE_LOCK_STATE_UNLOCKED
    ) {
      listSettings(subsystem).then((list) => {
        if (!ignore && list) {
          setGroups(list.groups);
          setUnsaved(list.unsavedChanges);
        }
      });
    }
    return () => {
      ignore = true;
    };
  }, [subsystem, lockState]);

  const set = useCallback(
    async (id: number, value: number) => {
      const result = subsystem && (await setSetting(subsystem, id, value));
      if (!result) {
        return undefined;
      }
      if (!result.ok) {
        console.error("The keyboard refused a setting", id, value);
      }
      applyValue(id, result.value);
      setUnsaved(result.unsavedChanges);
      return result.value;
    },
    [subsystem, applyValue],
  );

  const save = useCallback(async () => {
    const ok = !subsystem || (await saveSettings(subsystem));
    if (ok) {
      setUnsaved(false);
    }
    return ok;
  }, [subsystem]);

  // The values follow as notifications
  const discard = useCallback(
    async () => !subsystem || (await discardSettings(subsystem)),
    [subsystem],
  );

  return { available: !!subsystem, groups, unsaved, set, save, discard };
}
