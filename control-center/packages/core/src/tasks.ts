// §6 task states and the only allowed transitions between them.

import { Forbidden } from "./types";

export type TaskStatus =
  | "new"
  | "planned"
  | "awaiting_approval"
  | "queued"
  | "running"
  | "in_review"
  | "done"
  | "failed"
  | "cancelled"
  | "paused";

export const TASK_STATUS_HE: Record<TaskStatus, string> = {
  new: "חדשה",
  planned: "מתוכננת",
  awaiting_approval: "ממתינה לאישור",
  queued: "בתור",
  running: "בביצוע",
  in_review: "בבדיקה",
  done: "הושלמה",
  failed: "נכשלה",
  cancelled: "בוטלה",
  paused: "מושהית",
};

const T: Record<TaskStatus, TaskStatus[]> = {
  new: ["planned", "cancelled"],
  planned: ["awaiting_approval", "queued", "cancelled", "paused"],
  awaiting_approval: ["queued", "cancelled", "paused"],
  queued: ["running", "cancelled", "paused"],
  running: ["in_review", "done", "failed", "paused", "awaiting_approval"],
  in_review: ["done", "running", "failed", "cancelled"],
  paused: ["queued", "cancelled"],
  // A failed task may be queued again only through an explicit retry decision.
  failed: ["queued", "cancelled"],
  done: [],
  cancelled: [],
};

export function canTransition(from: TaskStatus, to: TaskStatus): boolean {
  return T[from].includes(to);
}

export function transition(from: TaskStatus, to: TaskStatus): TaskStatus {
  if (!canTransition(from, to)) throw new Forbidden("invalid_task_transition", `${from} → ${to}`);
  return to;
}
