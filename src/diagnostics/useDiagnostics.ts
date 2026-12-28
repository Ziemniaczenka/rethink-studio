import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { LockState } from "@zmkfirmware/zmk-studio-ts-client/core";

import {
  useCustomSubsystem,
  type CustomSubsystem,
} from "../rpc/custom-subsystem";
import { LockStateContext } from "../rpc/LockStateContext";
import {
  DIAG_SUBSYSTEM,
  readDiagnostics,
  runAction,
  type ReadResponse,
} from "./diag-rpc";

const PERIOD_MS = 2000;
const BUSY_PERIOD_MS = 700;

// Every request puts off the keyboard's locking itself. So a page left alone
// for this long stops asking, or it would never lock.
const UNUSED_MS = 3 * 60 * 1000;

export interface Diagnostics {
  // undefined while locked or loading
  state?: ReadResponse;
  // Not asking any more: the page was left alone
  paused: boolean;
  // Why it wasn't started, undefined if it was
  run: (id: number) => Promise<string | undefined>;
}

// undefined on a keyboard without diagnostics
export const useDiagSubsystem = () =>
  useCustomSubsystem(
    DIAG_SUBSYSTEM,
    useCallback(() => {}, []),
  );

// The keyboard's state, asked for again and again while this is mounted
export function useDiagnostics(subsystem: CustomSubsystem): Diagnostics {
  const unlocked =
    useContext(LockStateContext) ===
    LockState.ZMK_STUDIO_CORE_LOCK_STATE_UNLOCKED;
  const [state, setState] = useState<ReadResponse | undefined>();
  const [paused, setPaused] = useState(false);
  const refresh = useRef<() => void>(() => {});

  useEffect(() => {
    if (!unlocked) {
      setState(undefined);
      return;
    }

    let ended = false;
    let asking = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let lastUse = Date.now();

    const ask = async () => {
      if (asking) {
        return;
      }
      clearTimeout(timer);
      asking = true;
      const answer = await readDiagnostics(subsystem);
      asking = false;
      if (ended) {
        return;
      }
      if (answer) {
        setState(answer);
      }
      timer = setTimeout(next, answer?.busy ? BUSY_PERIOD_MS : PERIOD_MS);
    };
    const next = () => {
      const left = document.hidden || Date.now() - lastUse > UNUSED_MS;
      setPaused(left);
      if (left) {
        timer = undefined;
      } else {
        ask();
      }
    };
    const use = () => {
      if (document.hidden) {
        return;
      }
      lastUse = Date.now();
      // Paused
      if (!timer) {
        next();
      }
    };
    const events = ["pointermove", "pointerdown", "keydown"] as const;

    refresh.current = ask;
    ask();
    events.forEach((e) => window.addEventListener(e, use));
    document.addEventListener("visibilitychange", use);
    return () => {
      ended = true;
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, use));
      document.removeEventListener("visibilitychange", use);
    };
  }, [subsystem, unlocked]);

  const run = useCallback(
    async (id: number) => {
      const error = await runAction(subsystem, id);
      refresh.current();
      return error;
    },
    [subsystem],
  );

  return { state, paused, run };
}
