// Custom subsystems: RPCs of a firmware's own modules, which ZMK's messages
// carry as bytes. The protocol is cormoran's (github.com/cormoran/zmk, branch
// main+custom-studio-protocol). Firmware without it answers with an error,
// which reads here as "no such subsystem".

import { useCallback, useContext, useEffect, useState } from "react";
import type { RpcConnection } from "@zmkfirmware/zmk-studio-ts-client";
import type { CustomNotification } from "@zmkfirmware/zmk-studio-ts-client/custom";

import { ConnectionContext } from "./ConnectionContext";
import { call_rpc } from "./logging";
import { useSub } from "../usePubSub";

export interface CustomSubsystem {
  conn: RpcConnection;
  // Its number on this connection
  index: number;
}

async function findCustomSubsystem(
  conn: RpcConnection,
  identifier: string,
): Promise<CustomSubsystem | undefined> {
  const resp = await call_rpc(conn, { custom: { listCustomSubsystems: {} } });
  const info = resp?.custom?.listCustomSubsystems?.subsystems.find(
    (s) => s.identifier === identifier,
  );
  return info && { conn, index: info.index };
}

// undefined: not carried out (locked, disconnected, not understood)
export async function callCustomSubsystem(
  { conn, index }: CustomSubsystem,
  payload: Uint8Array,
): Promise<Uint8Array | undefined> {
  const resp = await call_rpc(conn, {
    custom: { call: { subsystemIndex: index, payload } },
  });
  return resp?.custom?.call?.payload;
}

// The connected keyboard's subsystem of that name, undefined if it has none.
// onNotification gets what it sends by itself.
export function useCustomSubsystem(
  identifier: string,
  onNotification: (payload: Uint8Array) => void,
): CustomSubsystem | undefined {
  // Not the context object, which is a new one after each discard and reset
  const { conn } = useContext(ConnectionContext);
  const [subsystem, setSubsystem] = useState<CustomSubsystem | undefined>();

  useEffect(() => {
    let ignore = false;

    setSubsystem(undefined);
    if (conn) {
      findCustomSubsystem(conn, identifier).then((s) => {
        if (!ignore) {
          setSubsystem(s);
        }
      });
    }
    return () => {
      ignore = true;
    };
  }, [conn, identifier]);

  useSub(
    "rpc_notification.custom.customNotification",
    useCallback(
      (n: CustomNotification) => {
        if (subsystem && n.subsystemIndex === subsystem.index) {
          onNotification(n.payload);
        }
      },
      [subsystem, onNotification],
    ),
  );

  return subsystem;
}
