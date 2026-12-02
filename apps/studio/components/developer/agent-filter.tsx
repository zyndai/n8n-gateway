'use client';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAgents } from '@/lib/developer-client';

const ALL = 'all';

/** "All agents" or one of the person's agents. The value is '' for all (what the data hooks take). */
export function AgentFilter({ value, onChange, label, allLabel }: { value: string; onChange: (id: string) => void; label: string; allLabel: string }) {
  const { data: agents } = useAgents();
  return (
    <Select value={value || ALL} onValueChange={(v) => onChange(v === ALL ? '' : v)}>
      <SelectTrigger size="sm" aria-label={label} className="min-w-40">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{allLabel}</SelectItem>
        {(agents ?? []).map((a) => (
          <SelectItem key={a.id} value={a.id}>
            {a.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
