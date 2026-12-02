'use client';

// Docs (docs/DEVELOPER_PORTAL_PLAN.md, P2.9): written for developers, with the real addresses filled in, and three
// workflow templates to download. Content is in lib/developer-docs.ts.
import { useState } from 'react';
import { CodeBlock, DataTable, DevHeader, Td } from '@/components/developer/dev-ui';
import { SectionCard } from '@/components/ds';
import { Download, FileText } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented';
import { dev } from '@/lib/copy-dev';
import { useDevEnv } from '@/lib/developer-client';
import { docsFor, TEMPLATES, type DocsSection, type DocsTab } from '@/lib/developer-docs';

const d = dev.docs;
const TABS: DocsTab[] = ['start', 'n8n', 'api', 'a2a', 'limits'];

export function DocsPanel() {
  const { gatewayUrl, n8nUrl } = useDevEnv();
  const [tab, setTab] = useState<DocsTab>('start');
  const sections = docsFor({ gatewayUrl: gatewayUrl || 'https://gateway.zynd.ai', n8nUrl: n8nUrl || 'https://n8n-gateway.zynd.ai' })[tab];

  return (
    <>
      <DevHeader title={d.title} subtitle={d.subtitle} />
      <div className="mb-5 overflow-x-auto">
        <SegmentedControl label={d.title} kind="tabs" value={tab} onChange={setTab} options={TABS.map((t) => ({ value: t, label: d.tabs[t], controls: `docs-${t}` }))} />
      </div>
      <div id={`docs-${tab}`} role="tabpanel" className="space-y-4">
        {sections.map((s) => (
          <Section key={s.id} section={s} />
        ))}
        {tab === 'start' ? (
          <SectionCard icon={FileText} title={d.templates.title}>
            <p className="mb-3 text-small text-muted-foreground">{d.templates.body}</p>
            <ul className="divide-y divide-border">
              {TEMPLATES.map((t) => (
                <li key={t.file} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="text-small font-medium">{t.title}</p>
                    <p className="text-small text-muted-foreground">{t.body}</p>
                  </div>
                  <Button asChild variant="outline" size="sm">
                    <a href={`/templates/${t.file}`} download={t.file}>
                      <Download aria-hidden />
                      {d.templates.download}
                    </a>
                  </Button>
                </li>
              ))}
            </ul>
          </SectionCard>
        ) : null}
      </div>
    </>
  );
}

function Section({ section }: { section: DocsSection }) {
  return (
    <section aria-labelledby={section.id} className="space-y-3 rounded-card border border-border bg-card p-5">
      <h2 id={section.id} className="text-title">
        {section.title}
      </h2>
      {section.body?.map((p) => (
        <p key={p} className="max-w-3xl text-small text-muted-foreground">
          {p}
        </p>
      ))}
      {section.steps ? (
        <ol className="max-w-3xl list-decimal space-y-2 pl-5 text-small">
          {section.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      ) : null}
      {section.code?.map((c) => (
        <div key={c.label} className="space-y-1">
          <p className="text-caption font-medium text-muted-foreground">{c.label}</p>
          <CodeBlock code={c.code} />
        </div>
      ))}
      {section.table ? (
        <DataTable label={section.title} columns={section.table.head.map((label) => ({ label }))} className="bg-surface">
          {section.table.rows.map((row) => (
            <tr key={row[0]}>
              {row.map((cell, i) => (
                <Td key={i} className={i === 0 ? 'font-mono text-caption whitespace-nowrap' : 'text-muted-foreground'}>
                  {cell}
                </Td>
              ))}
            </tr>
          ))}
        </DataTable>
      ) : null}
    </section>
  );
}
