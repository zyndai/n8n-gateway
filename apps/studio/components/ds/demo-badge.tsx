import { Badge } from '@/components/ui/badge';
import { copy } from '@/lib/copy';

/** The label every staged value carries (studio demo rule: staged data is always labelled). */
export function DemoBadge({ className }: { className?: string }) {
  return (
    <Badge variant="sample" className={className} title={copy.demo.note}>
      {copy.demo.badge}
    </Badge>
  );
}
