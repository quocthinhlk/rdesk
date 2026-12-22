// Renders lesson text: blocks from lesson-types.ts and the three inline marks `code`, **bold**
// and [label](https://url).
import { cn } from '@rdesk/ui';
import { Check, Copy, Lightbulb, TriangleAlert } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { t } from '../strings/index.ts';
import type { Block } from './lesson-types.ts';

const inline = /(`[^`]+`)|(\*\*[^*]+\*\*)|\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g;

export function Inline({ text }: { text: string }) {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(inline)) {
    const at = m.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    if (m[1]) {
      out.push(
        <code key={at} className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[0.88em] text-slate-100">
          {m[1].slice(1, -1)}
        </code>,
      );
    } else if (m[2]) {
      out.push(
        <strong key={at} className="font-semibold text-white">
          {m[2].slice(2, -2)}
        </strong>,
      );
    } else {
      out.push(
        <a
          key={at}
          href={m[4]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-brand underline decoration-brand/40 underline-offset-4 hover:decoration-brand"
        >
          {m[3]}
        </a>,
      );
    }
    last = at + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <div className="space-y-5">
      {blocks.map((b, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: blocks are static content in a fixed order
        <BlockView key={i} block={b} />
      ))}
    </div>
  );
}

function BlockView({ block }: { block: Block }) {
  switch (block.kind) {
    case 'p':
      return (
        <p className="text-[1.03rem] leading-[1.8] text-slate-300">
          <Inline text={block.text} />
        </p>
      );
    case 'h':
      return (
        <h2 className="pt-4 text-xl font-semibold tracking-tight text-white">
          <Inline text={block.text} />
        </h2>
      );
    case 'list': {
      const Tag = block.ordered ? 'ol' : 'ul';
      return (
        <Tag
          className={cn(
            'space-y-2 pl-6 text-[1.03rem] leading-[1.75] text-slate-300 marker:text-brand',
            block.ordered ? 'list-decimal' : 'list-disc',
          )}
        >
          {block.items.map((item) => (
            <li key={item} className="pl-1">
              <Inline text={item} />
            </li>
          ))}
        </Tag>
      );
    }
    case 'code':
      return <CodeBlock lang={block.lang} code={block.code} caption={block.caption} />;
    case 'note':
      return (
        <div
          className={cn(
            'flex gap-3 rounded-lg border px-4 py-3.5 text-[0.97rem] leading-relaxed',
            block.tone === 'tip'
              ? 'border-brand/25 bg-brand/[0.07] text-slate-200'
              : 'border-amber-400/25 bg-amber-400/[0.07] text-amber-50',
          )}
        >
          {block.tone === 'tip' ? (
            <Lightbulb className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
          ) : (
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-300" aria-hidden />
          )}
          <p>
            <Inline text={block.text} />
          </p>
        </div>
      );
    case 'table':
      return (
        <div className="overflow-x-auto rounded-lg border border-white/[0.08]">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/[0.04] text-slate-200">
              <tr>
                {block.head.map((h) => (
                  <th key={h} className="px-4 py-2.5 font-semibold">
                    <Inline text={h} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-slate-300">
              {block.rows.map((row, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: rows are static content
                <tr key={i}>
                  {row.map((cell, j) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: cells are static content
                    <td key={j} className="px-4 py-2.5 align-top">
                      <Inline text={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

function CodeBlock({ lang, code, caption }: { lang: string; code: string; caption?: string | undefined }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // The clipboard can be blocked; the code is still selectable.
    }
  };
  return (
    <figure className="overflow-hidden rounded-lg border border-white/[0.08] bg-site-code">
      <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-2">
        <span className="font-mono text-xs text-slate-500">{lang}</span>
        <button
          type="button"
          onClick={() => void copy()}
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white"
        >
          {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
          {copied ? t.landing.lesson.copied : t.landing.lesson.copy}
        </button>
      </div>
      <pre className="overflow-x-auto px-4 py-3.5 font-mono text-[13px] leading-relaxed text-slate-200">
        <code>{code.replace(/^\n+|\s+$/g, '')}</code>
      </pre>
      {caption && (
        <figcaption className="border-t border-white/[0.06] px-4 py-2 text-xs text-slate-500">
          <Inline text={caption} />
        </figcaption>
      )}
    </figure>
  );
}
