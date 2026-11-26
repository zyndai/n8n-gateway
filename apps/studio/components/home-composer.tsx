'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { ChatComposer } from '@/components/ds';
import type { MentionOption } from '@/lib/contracts';
import { copy } from '@/lib/copy';
import { newKey } from '@/lib/chat-client';
import { mentionOptions, type MentionSource } from '@/lib/mention';
import { savePendingAsk } from '@/lib/pending-ask';

/**
 * The ask box on Home. Sending opens the chat page with the message and a key for it: the chat page starts the run,
 * once, even across a reload (DESIGN §9). Nothing is sent from here.
 */
export function HomeComposer({ assistants }: { assistants: MentionSource[] }) {
  const router = useRouter();
  const options = useMemo(() => mentionOptions(assistants), [assistants]);
  const [value, setValue] = useState('');
  const [target, setTarget] = useState<MentionOption | null>(null);

  return (
    <div>
      <ChatComposer
        variant="home"
        options={options}
        target={target}
        onTargetChange={(o) => {
          setTarget(o);
          if (o) router.prefetch(`/chat/${encodeURIComponent(o.id)}`); // ready before Send is pressed
        }}
        value={value}
        onValueChange={setValue}
        placeholder={copy.home.composerLabel}
        onSend={(text, to) => {
          savePendingAsk({ assistantId: to.id, message: text, key: newKey() });
          router.push(`/chat/${encodeURIComponent(to.id)}`);
        }}
      />
    </div>
  );
}
