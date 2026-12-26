import type { RpcConnection } from "@zmkfirmware/zmk-studio-ts-client";
import type { GetBehaviorDetailsResponse } from "@zmkfirmware/zmk-studio-ts-client/behaviors";

import { call_rpc } from "../rpc/logging";

export type BehaviorMap = Record<number, GetBehaviorDetailsResponse>;

// Every behavior the keyboard offers, by the number it has there. One request
// each, so it takes a moment; stops early once cancelled.
export async function listBehaviors(
  conn: RpcConnection,
  cancelled: () => boolean = () => false,
): Promise<BehaviorMap> {
  const list = await call_rpc(conn, { behaviors: { listAllBehaviors: true } });
  const map: BehaviorMap = {};

  for (const behaviorId of list.behaviors?.listAllBehaviors?.behaviors ?? []) {
    if (cancelled()) {
      break;
    }
    const resp = await call_rpc(conn, {
      behaviors: { getBehaviorDetails: { behaviorId } },
    });
    const details = resp.behaviors?.getBehaviorDetails;
    if (details) {
      map[details.id] = details;
    }
  }

  return map;
}
