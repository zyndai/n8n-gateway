const DAY = 86_400_000;
const SNAPSHOT_END = Date.UTC(2026, 10, 26);
const dayLabel = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const periodLabel = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

export const ANALYTICS_RANGES = [7, 30, 90] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];

const ASSISTANTS = [
  { id: 'supplier', name: 'Supplier Check', share: 0.37, failureRate: 0.021, model: 2.1, hired: 3.5, data: 1.4 },
  { id: 'flight', name: 'Flight Watch', share: 0.28, failureRate: 0.059, model: 1.5, hired: 0.9, data: 2.1 },
  { id: 'summary', name: 'Page Summariser', share: 0.22, failureRate: 0.009, model: 1.2, hired: 0, data: 0 },
  { id: 'address', name: 'Address Screener', share: 0.13, failureRate: 0.034, model: 1.6, hired: 1.7, data: 1.3 },
] as const;

export type SampleAssistant = (typeof ASSISTANTS)[number]['id'];

interface Usage {
  runs: number;
  failed: number;
  model: number;
  hired: number;
  data: number;
}

// Fixed volumes with slower earlier months, plus different cost profiles for each assistant.
const RUN_VOLUME = [28, 38, 33, 41, 29, 24, 36, 47, 40, 51, 44, 31, 35, 44, 56, 46, 58, 42, 33, 45, 61, 48, 67, 54, 43, 39, 59, 71, 57, 64];
const HISTORY = Array.from({ length: 180 }, (_, index) => {
  const daysAgo = 179 - index;
  const month = Math.floor(daysAgo / RUN_VOLUME.length);
  const volume = RUN_VOLUME[(index + month * 3) % RUN_VOLUME.length]! * (1 - month * 0.08);
  const costFactor = 1 + Math.floor(daysAgo / 7) * 0.025;

  return {
    date: SNAPSHOT_END - daysAgo * DAY,
    assistants: ASSISTANTS.map((assistant, assistantIndex): Usage => {
      const variation = ((index * (assistantIndex + 2)) % 11) - 5;
      const runs = Math.max(1, Math.round(volume * assistant.share + variation * 0.6));
      return {
        runs,
        failed: Math.floor(runs * (assistant.failureRate + month * 0.005) + ((index * 17 + assistantIndex * 23) % 100) / 100),
        model: Math.round(runs * assistant.model * costFactor),
        hired: Math.round(runs * assistant.hired * costFactor),
        data: Math.round(runs * assistant.data * costFactor),
      };
    }),
  };
});

function summarize(rows: Usage[]) {
  const total = { runs: 0, failed: 0, model: 0, hired: 0, data: 0 };
  for (const row of rows) {
    total.runs += row.runs;
    total.failed += row.failed;
    total.model += row.model;
    total.hired += row.hired;
    total.data += row.data;
  }

  const spend = total.model + total.hired + total.data;
  return {
    ...total,
    spend,
    successRate: total.runs ? ((total.runs - total.failed) / total.runs) * 100 : 0,
    costPerRun: total.runs ? spend / total.runs : 0,
  };
}

export function getSampleAnalytics(range: AnalyticsRange) {
  const current = HISTORY.slice(-range);
  const previous = HISTORY.slice(-range * 2, -range);
  const bucketSize = range === 90 ? 7 : 1;
  const series = [];

  for (let index = 0; index < range; index += bucketSize) {
    const end = Math.min(index + bucketSize, range);
    const startDate = current[index]!.date;
    const endDate = current[end - 1]!.date;
    const currentBucket = summarize(current.slice(index, end).flatMap((day) => day.assistants));
    const previousBucket = summarize(previous.slice(index, end).flatMap((day) => day.assistants));
    series.push({
      date: startDate,
      label: startDate === endDate ? formatAnalyticsDay(startDate) : `${formatAnalyticsDay(startDate)} – ${formatAnalyticsDay(endDate)}`,
      runs: currentBucket.runs,
      previousRuns: previousBucket.runs,
      spend: currentBucket.spend,
      previousSpend: previousBucket.spend,
    });
  }

  return {
    dates: `${formatAnalyticsDay(current[0]!.date)} – ${periodLabel.format(SNAPSHOT_END)}`,
    current: summarize(current.flatMap((day) => day.assistants)),
    previous: summarize(previous.flatMap((day) => day.assistants)),
    assistants: ASSISTANTS.map(({ id, name }, index) => ({ id, name, ...summarize(current.map((day) => day.assistants[index]!)) })),
    series,
  };
}

export function formatAnalyticsDay(date: number) {
  return dayLabel.format(date);
}

// ------------------------------------------------------------------------------------------------ Activity log

export type SampleStatus = 'done' | 'running' | 'waiting';

export interface SampleActivityRow {
  id: string;
  /** Shown as written ("Today, 9:42"): sample rows are never "live". */
  time: string;
  assistant: SampleAssistant;
  task: string;
  status: SampleStatus;
  duration: string;
  /** Cents. */
  cost: number;
}

/** The rows of the Overview activity log. Sample data: the real feed is still recorded, just not shown here. */
export const SAMPLE_ACTIVITY: SampleActivityRow[] = [
  { id: 'a1', time: 'Today, 9:42', assistant: 'supplier', task: 'Checked a new supplier before the first order', status: 'running', duration: '18 s', cost: 6 },
  { id: 'a2', time: 'Today, 9:15', assistant: 'flight', task: 'Watched flight BA 117 and drafted an update', status: 'waiting', duration: '41 s', cost: 9 },
  { id: 'a3', time: 'Today, 8:50', assistant: 'summary', task: 'Summarised a client’s pricing page', status: 'done', duration: '12 s', cost: 3 },
  { id: 'a4', time: 'Today, 8:21', assistant: 'address', task: 'Screened 3 delivery addresses', status: 'done', duration: '27 s', cost: 7 },
  { id: 'a5', time: 'Yesterday, 17:36', assistant: 'supplier', task: 'Checked a supplier’s trading history', status: 'done', duration: '22 s', cost: 6 },
  { id: 'a6', time: 'Yesterday, 16:02', assistant: 'flight', task: 'Watched flight LH 902 for delays', status: 'done', duration: '35 s', cost: 8 },
  { id: 'a7', time: 'Yesterday, 14:18', assistant: 'summary', task: 'Summarised a long email thread', status: 'done', duration: '9 s', cost: 2 },
  { id: 'a8', time: 'Yesterday, 11:47', assistant: 'supplier', task: 'Compared two supplier quotes', status: 'waiting', duration: '48 s', cost: 11 },
  { id: 'a9', time: '24 Nov, 15:30', assistant: 'address', task: 'Screened a new customer address', status: 'done', duration: '16 s', cost: 4 },
  { id: 'a10', time: '24 Nov, 10:05', assistant: 'flight', task: 'Watched flight AF 1480 and drafted an update', status: 'done', duration: '39 s', cost: 9 },
];

export const SAMPLE_ASSISTANT_NAMES: Record<SampleAssistant, string> = Object.fromEntries(ASSISTANTS.map((a) => [a.id, a.name])) as Record<SampleAssistant, string>;
