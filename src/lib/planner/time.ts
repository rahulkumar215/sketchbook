/**
 * Time tracking on the Eisenhower matrix. Each entry is urgent and/or
 * important; the day's time score weights where the counted time went.
 */

export type Quadrant = "plan" | "do" | "interruption" | "drop";

/**
 * In the order the breakdown bar draws them. Colours are the dataviz-checked
 * categorical slots (blue, orange, aqua, yellow), always shown with labels.
 * Weight is each quadrant's share in the score: important-but-not-urgent
 * time counts most, as the usual advice is to grow it.
 */
export const QUADRANTS: {
  key: Quadrant;
  label: string;
  hint: string;
  color: string;
  weight: number;
}[] = [
  {
    key: "plan",
    label: "Plan",
    hint: "Important, not urgent",
    color: "var(--chart-1)",
    weight: 1,
  },
  {
    key: "do",
    label: "Do",
    hint: "Urgent and important",
    color: "var(--chart-2)",
    weight: 0.75,
  },
  {
    key: "interruption",
    label: "Interruption",
    hint: "Urgent, not important",
    color: "var(--chart-3)",
    weight: 0.25,
  },
  {
    key: "drop",
    label: "Drop",
    hint: "Neither urgent nor important",
    color: "var(--quadrant-drop)",
    weight: 0,
  },
];

export function quadrantOf(urgent: boolean, important: boolean): Quadrant {
  if (important) return urgent ? "do" : "plan";
  return urgent ? "interruption" : "drop";
}

export function quadrantInfo(key: Quadrant) {
  return QUADRANTS.find((q) => q.key === key)!;
}

/** "09:30" → 570. */
export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function duration(start: string, end: string): number {
  return Math.max(0, toMinutes(end) - toMinutes(start));
}

/** 95 → "1h 35m", 60 → "1h", 20 → "20m". */
export function formatMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}

/** For tight spots like a tab badge: "45m", "2h", "8.8h". */
export function formatMinutesShort(total: number): string {
  if (total < 60) return `${total}m`;
  const hours = Math.round((total / 60) * 10) / 10;
  return `${hours}h`;
}

type Scorable = {
  start: string;
  end: string;
  urgent: boolean;
  important: boolean;
  counted: boolean;
};

export type TimeSummary = {
  /** All logged minutes, counted or not. */
  minutes: number;
  /** Minutes per quadrant, counted entries only. */
  byQuadrant: Record<Quadrant, number>;
  /** 0-100, or null when no counted time is logged. */
  score: number | null;
};

export function summarizeTime(entries: Scorable[]): TimeSummary {
  const byQuadrant: Record<Quadrant, number> = {
    plan: 0,
    do: 0,
    interruption: 0,
    drop: 0,
  };
  let minutes = 0;
  for (const e of entries) {
    const length = duration(e.start, e.end);
    minutes += length;
    if (e.counted) byQuadrant[quadrantOf(e.urgent, e.important)] += length;
  }
  const counted = QUADRANTS.reduce((sum, q) => sum + byQuadrant[q.key], 0);
  const weighted = QUADRANTS.reduce(
    (sum, q) => sum + byQuadrant[q.key] * q.weight,
    0,
  );
  return {
    minutes,
    byQuadrant,
    score: counted ? Math.round((weighted / counted) * 100) : null,
  };
}

/** A 0-100 score as a heat step 1-5. */
export function scoreLevel(score: number): 1 | 2 | 3 | 4 | 5 {
  return Math.min(5, Math.max(1, Math.ceil(score / 20))) as 1 | 2 | 3 | 4 | 5;
}

/** Index pairs of entries whose times overlap. */
export function overlapping(
  entries: { id: string; start: string; end: string }[],
): Set<string> {
  const ids = new Set<string>();
  const sorted = [...entries].sort((a, b) => a.start.localeCompare(b.start));
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      if (sorted[j].start >= sorted[i].end) break;
      ids.add(sorted[i].id);
      ids.add(sorted[j].id);
    }
  }
  return ids;
}
