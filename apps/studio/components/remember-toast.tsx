'use client';

// "Remember this?" (C12): an assistant suggested a note. Nothing is saved unless the person says yes.
import { toast } from 'sonner';
import { copy } from '@/lib/copy';

export function showRememberToast(proposal: { id: string; text: string }, actions: { save(id: string): Promise<boolean>; forget(id: string): Promise<boolean> }): void {
  toast(copy.notebook.remember(proposal.text), {
    id: `remember-${proposal.id}`,
    duration: Number.POSITIVE_INFINITY,
    action: {
      label: copy.notebook.rememberYes,
      onClick: () => {
        void actions.save(proposal.id).then((ok) => (ok ? toast.success(copy.notebook.saved) : toast.error(copy.notebook.failed)));
      },
    },
    cancel: {
      label: copy.notebook.rememberNo,
      onClick: () => {
        void actions.forget(proposal.id);
      },
    },
  });
}
