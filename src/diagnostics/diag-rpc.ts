// The diagnostics' messages (proto/diag.proto) over the custom subsystem that
// carries them

import {
  callCustomSubsystem,
  type CustomSubsystem,
} from "../rpc/custom-subsystem";
import { Request, Response, type ReadResponse } from "./proto/diag";

export { Level } from "./proto/diag";
export type { Action, Group, ReadResponse, Row } from "./proto/diag";

export const DIAG_SUBSYSTEM = "rethink__diag";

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

export async function readDiagnostics(
  s: CustomSubsystem,
): Promise<ReadResponse | undefined> {
  return (await request(s, { read: true }))?.read;
}

// Why it wasn't started; undefined: it was
export async function runAction(
  s: CustomSubsystem,
  id: number,
): Promise<string | undefined> {
  const run = (await request(s, { run: id }))?.run;
  return run ? run.error || undefined : "The keyboard didn't answer";
}
