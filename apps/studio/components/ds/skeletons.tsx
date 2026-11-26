// Loading placeholders (docs/STUDIO_UX_PLAN.md, step 3b): one skeleton per page, all built from `Bone` and `PageFrame`, so a
// loader has the same padding and width as the page it stands in for and never scrolls sideways. Sizes are percentages
// capped with `max-w-full`; blocks use the card radius and the --track grey (see `.skeleton` in app/globals.css),
// with a soft shimmer that stops when reduced motion is turned on.
import { AssistantMessage } from '@/components/ds/conversation';
import { PageFrame } from '@/components/page-frame';
import { cn } from '@/lib/utils';

/** One grey block. Give it a height and a width in percent; it never grows past its container. */
export function Bone({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="bone" aria-hidden className={cn('skeleton h-4 w-full max-w-full rounded-md', className)} {...props} />;
}

/** A card-shaped block with a hairline, like the real cards. */
function CardBone({ className, children }: { className?: string; children?: React.ReactNode }) {
  return (
    <div aria-hidden className={cn('rounded-card border border-border bg-card p-5', className)}>
      {children}
    </div>
  );
}

/** Wraps a skeleton so a screen reader hears one "loading" and not a list of empty blocks. */
function Busy({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className={className}>
      {children}
    </div>
  );
}

/** A few lines of text, the last one shorter. */
function Lines({ count = 3, className }: { count?: number; className?: string }) {
  return (
    <div className={cn('space-y-2.5', className)}>
      {Array.from({ length: count }, (_, i) => (
        <Bone key={i} className={i === count - 1 ? 'w-3/5' : 'w-full'} />
      ))}
    </div>
  );
}

/** A table-like list: a dot, a title and a time on each row. */
export function RowsSkeleton({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div aria-hidden className={cn('divide-y divide-border', className)}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 py-3.5">
          <Bone className="size-2.5 shrink-0 rounded-full" />
          <Bone className="h-4 w-1/2" />
          <span className="flex-1" />
          <Bone className="h-4 w-1/6" />
        </div>
      ))}
    </div>
  );
}

/** The assistants in the sidebar while the list has not been read yet. */
export function SidebarListSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-1">
      {[70, 55, 62].map((w, i) => (
        <div key={i} className="flex h-9 items-center gap-3 px-3">
          <Bone className="size-2.5 shrink-0 rounded-full" />
          <Bone className="h-4" style={{ width: `${w}%` }} />
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------- pages

/** Home, in Chat mode: the switch, the headline, the composer, three shortcuts and the recent list. */
export function HomeSkeleton() {
  return (
    <PageFrame className="space-y-5">
      <Busy label="Loading Home" className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <Bone className="h-9 w-48 rounded-md" />
          <Bone className="h-7 w-24 rounded-full" />
        </div>
        <div className="mx-auto flex w-full max-w-[var(--chat-column)] flex-col gap-8 pt-[clamp(1.5rem,7vh,4.5rem)] pb-10">
          <div className="flex flex-col items-center gap-3">
            <Bone className="h-5 w-1/4" />
            <Bone className="h-11 w-3/4" />
          </div>
          <Bone className="h-28 rounded-card" />
          <div className="grid gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <CardBone key={i} className="space-y-3">
                <Bone className="h-5 w-2/5" />
                <Lines count={2} />
              </CardBone>
            ))}
          </div>
          <div className="space-y-2">
            <Bone className="h-4 w-1/4" />
            <RowsSkeleton rows={3} />
          </div>
        </div>
      </Busy>
    </PageFrame>
  );
}

/** An assistant's page: its name and status, the tabs, and the overview cards. */
export function AssistantSkeleton() {
  return (
    <PageFrame className="space-y-6">
      <Busy label="Loading the assistant" className="space-y-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <Bone className="h-8 w-1/3" />
            <Bone className="h-6 w-16 rounded-full" />
          </div>
          <Bone className="h-5 w-2/3" />
        </div>
        <Bone className="h-10 w-full max-w-sm rounded-md" />
        <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <CardBone className="space-y-4">
            <Bone className="h-5 w-1/3" />
            <Lines count={4} />
            <div className="grid grid-cols-2 gap-4 pt-2">
              <Bone className="h-12" />
              <Bone className="h-12" />
            </div>
          </CardBone>
          <CardBone className="hidden space-y-4 lg:block">
            <Bone className="h-5 w-1/2" />
            <Lines count={3} />
          </CardBone>
        </div>
      </Busy>
    </PageFrame>
  );
}

/** The review page: title, subtitle and the inbox card. */
export function ReviewSkeleton() {
  return (
    <PageFrame narrow className="space-y-6">
      <Busy label="Loading your review list" className="space-y-6">
        <div className="space-y-2">
          <Bone className="h-8 w-1/3" />
          <Bone className="h-5 w-2/3" />
        </div>
        <CardBone className="space-y-2">
          <Bone className="mb-3 h-5 w-1/4" />
          <RowsSkeleton rows={5} />
        </CardBone>
      </Busy>
    </PageFrame>
  );
}

/** The activity list inside an assistant's Activity tab. */
export function ActivitySkeleton() {
  return (
    <Busy label="Loading activity">
      <RowsSkeleton rows={5} />
    </Busy>
  );
}

/** Settings: the account card. */
export function SettingsSkeleton() {
  return (
    <PageFrame narrow>
      <Busy label="Loading settings">
        <CardBone className="space-y-5">
          <Bone className="h-5 w-1/4" />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Bone className="h-4 w-1/3" />
              <Bone className="h-5 w-2/3" />
            </div>
            <div className="space-y-2">
              <Bone className="h-4 w-1/3" />
              <Bone className="h-5 w-2/3" />
            </div>
          </div>
          <Bone className="h-4 w-4/5" />
          <Bone className="h-10 w-28 rounded-md" />
        </CardBone>
      </Busy>
    </PageFrame>
  );
}

/** The chat page: the header, a question and an answer, and the composer at the bottom. */
/** With `ask`, the question just sent shows at once with the thinking indicator, instead of grey blocks. */
export function ChatSkeleton({ className, ask }: { className?: string; ask?: string }) {
  return (
    <Busy label="Loading the chat" className={cn('relative flex min-h-[calc(100dvh-var(--toolbar-height))] flex-col', className)}>
      <div aria-hidden className="flex h-14 items-center gap-3 border-b border-border px-4 sm:px-6">
        <Bone className="size-8 shrink-0 rounded-md" />
        <Bone className="h-5 w-16" />
        <Bone className="h-7 w-1/4 rounded-md" />
      </div>
      <div className="flex-1 px-4 pt-10 sm:px-6">
        <div className="mx-auto flex w-full max-w-[var(--chat-column)] flex-col gap-8">
          <div className="flex items-start gap-3">
            <Bone className="size-9 shrink-0 rounded-full" />
            {ask ? (
              <p className="min-w-0 flex-1 pt-1 text-lead break-words whitespace-pre-wrap">{ask}</p>
            ) : (
              <div className="min-w-0 flex-1 space-y-2.5 pt-1">
                <Bone className="h-6 w-4/5" />
              </div>
            )}
          </div>
          {ask ? (
            <AssistantMessage name="" status="thinking" />
          ) : (
            <div className="flex items-start gap-3">
              <Bone className="size-9 shrink-0 rounded-full" />
              <Lines count={4} className="min-w-0 flex-1 pt-1" />
            </div>
          )}
        </div>
      </div>
      <div aria-hidden className="border-t border-border px-4 pt-4 pb-5">
        <Bone className="mx-auto h-14 w-full max-w-[var(--chat-column)] rounded-card" />
      </div>
    </Busy>
  );
}

/** The builder (new assistant, or changing one): the title, the chat card and the preview card. */
export function BuilderSkeleton({ title = true }: { title?: boolean }) {
  return (
    <PageFrame className="space-y-6">
      <Busy label="Loading the builder" className="space-y-6">
        {title ? <Bone className="h-8 w-1/3" /> : null}
        <BuilderBodySkeleton />
      </Busy>
    </PageFrame>
  );
}

/** The two cards of the builder, without the page frame (used inside the page, while its saved chat is read). */
export function BuilderBodySkeleton() {
  return (
    <div aria-hidden className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <CardBone className="min-h-[28rem] space-y-4">
        <Bone className="h-5 w-1/3" />
        <Lines count={2} />
        <div className="space-y-3 pt-4">
          <Bone className="ml-auto h-10 w-3/5 rounded-2xl" />
          <Bone className="h-16 w-4/5 rounded-2xl" />
        </div>
      </CardBone>
      <CardBone className="hidden space-y-4 lg:block">
        <Bone className="h-5 w-1/2" />
        <Lines count={3} />
        <Bone className="h-2 w-full" />
      </CardBone>
    </div>
  );
}

/** A single value that is still being read (a balance, a count): a short bar the height of the text. */
export function ValueSkeleton({ className }: { className?: string }) {
  return <Bone className={cn('inline-block h-5 w-20 align-middle', className)} />;
}
