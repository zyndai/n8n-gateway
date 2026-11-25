import { Badge } from '@/components/ui/badge';
import { copy } from '@/lib/copy';
import type { AgentStatus } from '@/lib/types';

export function StatusBadge({ status, className }: { status: AgentStatus; className?: string }) {
  return (
    <Badge variant={status} className={className}>
      {copy.status[status]}
    </Badge>
  );
}
