// The owner's decisions (docs/06-open-decisions.md), 19.12.2026. Changing one of these is an owner decision.

export const DECISIONS = {
  /** D-10: the main manager prepares the daily report at 08:00 Israel time, shown in the control center. */
  dailyReportHour: 8,
  /** D-17: a combined report every 3 days. */
  rollupEveryDays: 3,
  /** D-11: content days, Sunday, Tuesday, Thursday, Saturday (0 = Sunday). A post is a video; images on request only. */
  contentDays: [0, 2, 4, 6] as number[],
  /** Hour of the content run on a content day. The post is a draft and always waits for the owner's approval. */
  contentHour: 9,
  /** Weekly inspiration report from market research, Friday 10:00, ready before Sunday's post. */
  researchDay: 5,
  researchHour: 10,
  /** D-13: weekly marketing goal, posts (videos) approved and published. */
  weeklyPostTarget: 4,
  /** D-08: monthly budget cap for the whole system, in shekels. */
  monthlyBudgetIls: 200,
  /** D-12: immediate alerts. */
  budgetWarnAt: 0.8,
  escalateAfterFailures: 3,
  approvalStaleHours: 24,
  /** D-09 / D-19: outputs are kept 90 days; the audit log is kept forever. */
  outputRetentionDays: 90,
  /** The brain (Claude through a connected assistant) works in small batches, so it does not burn the owner's usage. */
  brainDraftsPerDay: 12,
  brainTasksShown: 5,
  /** The brain that works by itself (an API key in the secret store): drafts per run, how often, and the hours (Israel time). */
  brainBatch: 4,
  /** The chat with the main manager: messages a day (owner decision, 20.12.2026). */
  chatMessagesPerDay: 100,
  brainEveryHours: 3,
  brainHours: [8, 22] as [number, number],
} as const;

const fmt = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Jerusalem",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  weekday: "short",
  hourCycle: "h23",
});
const WD: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** Israel local calendar fields for a moment. */
export function local(t: number): { day: string; hour: number; minute: number; weekday: number; dayNo: number } {
  const p = Object.fromEntries(fmt.formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  const day = `${p.year}-${p.month}-${p.day}`;
  return { day, hour: Number(p.hour), minute: Number(p.minute), weekday: WD[p.weekday!] ?? 0, dayNo: Math.round(Date.UTC(+p.year!, +p.month! - 1, +p.day!) / 86_400_000) };
}

/** The Sunday that starts the local week of `t`, as YYYY-MM-DD, and that day's number. */
export function weekStart(t: number): { day: string; dayNo: number } {
  const l = local(t);
  const n = l.dayNo - l.weekday;
  return { day: new Date(n * 86_400_000).toISOString().slice(0, 10), dayNo: n };
}

/** Day numbers count from 1970-01-01, the same scale local().dayNo uses. */
export function dayNoOf(t: number): number {
  return local(t).dayNo;
}

export const HE_WEEKDAY = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];

export function heDate(day: string): string {
  const [y, m, d] = day.split("-");
  return `${Number(d)}.${Number(m)}.${y}`;
}
