// The settings' messages (proto/settings.proto) over the custom subsystem that
// carries them. Should ZMK get a settings subsystem of its own, this is the
// file to change: nothing else in the page knows how a setting travels.

import {
  callCustomSubsystem,
  type CustomSubsystem,
} from "../rpc/custom-subsystem";
import {
  Notification,
  Request,
  Response,
  SetResponse_Result,
  type ListResponse,
} from "./proto/settings";

export { Type } from "./proto/settings";
export type { Choice, Group, ListResponse, Setting } from "./proto/settings";

export const SETTINGS_SUBSYSTEM = "rethink__settings";

async function request(
  subsystem: CustomSubsystem,
  req: Request,
): Promise<Response | undefined> {
  const payload = await callCustomSubsystem(
    subsystem,
    Request.encode(req).finish(),
  );
  return payload && Response.decode(payload);
}

export async function listSettings(
  s: CustomSubsystem,
): Promise<ListResponse | undefined> {
  return (await request(s, { list: true }))?.list;
}

export interface SetResult {
  ok: boolean;
  // In effect now, also when the new one was refused
  value: number;
  unsavedChanges: boolean;
}

export async function setSetting(
  s: CustomSubsystem,
  id: number,
  value: number,
): Promise<SetResult | undefined> {
  const set = (await request(s, { set: { id, value } }))?.set;
  return (
    set && {
      ok: set.result === SetResponse_Result.OK,
      value: set.value,
      unsavedChanges: set.unsavedChanges,
    }
  );
}

export async function saveSettings(s: CustomSubsystem): Promise<boolean> {
  return (await request(s, { save: true }))?.save ?? false;
}

export async function discardSettings(s: CustomSubsystem): Promise<boolean> {
  return (await request(s, { discard: true }))?.discard ?? false;
}

export const decodeNotification = (payload: Uint8Array) =>
  Notification.decode(payload);
