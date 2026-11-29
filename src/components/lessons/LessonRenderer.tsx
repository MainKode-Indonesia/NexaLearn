import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  Info,
  Lightbulb,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import type { LessonBlock } from '../../types/lms';
import { cn } from '../../utils/cn';

function renderInlineFormatting(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[#172033] dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[13px] text-[#635BFF] dark:bg-slate-800 dark:text-[#8B85FF]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function CodeBlockView({ block }: { block: LessonBlock }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(block.content || '');
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="my-6 overflow-hidden rounded-xl border border-slate-200 bg-[#0F172A] text-slate-100 dark:border-slate-800">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5 text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <span className="font-mono font-medium text-slate-200">
            {block.language || 'code'}
          </span>
          {block.title && (
            <>
              <span aria-hidden="true">·</span>
              <span>{block.title}</span>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-[#22C55E]" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-relaxed text-slate-100">
        <code>{block.content}</code>
      </pre>
    </div>
  );
}

function KnowledgeCheckBlock({ block }: { block: LessonBlock }) {
  const kc = block.knowledgeCheck;
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);

  if (!kc) return null;
  const isCorrect = selected === kc.correctIndex;

  return (
    <div className="my-7 rounded-xl border border-slate-200 bg-slate-50/70 p-6 dark:border-slate-800 dark:bg-slate-900/60">
      <div className="flex items-center gap-2 text-xs font-semibold text-[#635BFF]">
        <Sparkles className="h-4 w-4" />
        <span>Knowledge Check</span>
      </div>
      <p className="mt-2 text-base font-semibold text-[#172033] dark:text-slate-100">
        {kc.question}
      </p>
      <div className="mt-4 space-y-2.5">
        {kc.options.map((opt, idx) => {
          const isPicked = selected === idx;
          const isRightOption = idx === kc.correctIndex;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setSelected(idx);
                setChecked(false);
              }}
              className={cn(
                'flex w-full items-center gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors cursor-pointer',
                !checked && isPicked && 'border-[#635BFF] bg-[#635BFF]/8 text-[#172033] dark:text-white',
                !checked && !isPicked && 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950',
                checked && isRightOption && 'border-[#22C55E] bg-emerald-50/70 text-[#172033] dark:bg-emerald-950/30 dark:text-emerald-200',
                checked && isPicked && !isRightOption && 'border-[#EF4444] bg-red-50/70 text-[#172033] dark:bg-red-950/30 dark:text-red-200',
                checked && !isPicked && !isRightOption && 'border-slate-200 bg-white opacity-70 dark:border-slate-800 dark:bg-slate-950'
              )}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-current/25 text-xs font-medium tabular-nums">
                {String.fromCharCode(65 + idx)}
              </span>
              <span className="flex-1">{opt}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          disabled={selected === null}
          onClick={() => setChecked(true)}
          className="rounded-lg bg-[#635BFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5249F5] disabled:opacity-40 cursor-pointer"
        >
          Check Understanding
        </button>
        {checked && (
          <span
            className={cn(
              'text-xs font-semibold',
              isCorrect ? 'text-[#22C55E]' : 'text-[#EF4444]'
            )}
          >
            {isCorrect ? 'Correct answer' : 'Review explanation below'}
          </span>
        )}
      </div>

      {checked && (
        <div className="mt-4 rounded-lg border border-slate-200 bg-white p-4 text-sm text-[#64748B] dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
          <span className="font-semibold text-[#172033] dark:text-slate-100">Explanation: </span>
          {kc.explanation}
        </div>
      )}
    </div>
  );
}

function InteractiveExampleBlock({ block }: { block: LessonBlock }) {
  const cfg = block.interactiveConfig;
  const [nValue, setNValue] = useState(cfg?.controls?.[0]?.defaultValue ?? 1024);
  const [outerRadius, setOuterRadius] = useState(cfg?.controls?.[0]?.defaultValue ?? 16);
  const [paddingVal, setPaddingVal] = useState(cfg?.controls?.[1]?.defaultValue ?? 16);
  const [activeStateIdx, setActiveStateIdx] = useState(0);

  if (!cfg) return null;

  if (cfg.kind === 'concept_toggle' && cfg.states?.length) {
    const active = cfg.states[activeStateIdx] || cfg.states[0];
    return (
      <div className="my-7 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#635BFF]">
          <SlidersHorizontal className="h-4 w-4" />
          <span>Interactive Explorer</span>
        </div>
        {block.title && (
          <h4 className="mt-1.5 text-base font-semibold text-[#172033] dark:text-slate-100">
            {block.title}
          </h4>
        )}
        {cfg.description && (
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">{cfg.description}</p>
        )}

        <div className="mt-4 inline-flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          {cfg.states.map((st, idx) => (
            <button
              key={st.label}
              type="button"
              onClick={() => setActiveStateIdx(idx)}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                activeStateIdx === idx
                  ? 'bg-white text-[#172033] shadow-xs dark:bg-slate-950 dark:text-white'
                  : 'text-[#64748B] hover:text-[#172033] dark:text-slate-400 dark:hover:text-white'
              )}
            >
              {st.label}
            </button>
          ))}
        </div>

        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950">
          <p className="text-sm font-semibold text-[#172033] dark:text-slate-100">{active.title}</p>
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">{active.explanation}</p>
          {active.code && (
            <pre className="mt-3 overflow-x-auto rounded-lg bg-[#0F172A] p-3 font-mono text-xs text-slate-100">
              <code>{active.code}</code>
            </pre>
          )}
        </div>
      </div>
    );
  }

  if (cfg.kind === 'grid_playground') {
    const innerRadius = Math.max(4, outerRadius - Math.round(paddingVal / 2));
    return (
      <div className="my-7 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#635BFF]">
          <SlidersHorizontal className="h-4 w-4" />
          <span>Interactive Spacing Simulator</span>
        </div>
        {block.title && (
          <h4 className="mt-1.5 text-base font-semibold text-[#172033] dark:text-slate-100">
            {block.title}
          </h4>
        )}
        {cfg.description && (
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">{cfg.description}</p>
        )}

        <div className="mt-5 grid gap-6 md:grid-cols-2">
          <div className="space-y-4">
            <label className="block">
              <div className="mb-1.5 flex justify-between text-xs font-medium">
                <span>Outer Radius</span>
                <span className="font-mono tabular-nums">{outerRadius}px</span>
              </div>
              <input
                type="range"
                min={8}
                max={28}
                value={outerRadius}
                onChange={(e) => setOuterRadius(Number(e.target.value))}
                className="w-full accent-[#635BFF]"
              />
            </label>
            <label className="block">
              <div className="mb-1.5 flex justify-between text-xs font-medium">
                <span>Container Padding</span>
                <span className="font-mono tabular-nums">{paddingVal}px</span>
              </div>
              <input
                type="range"
                min={8}
                max={32}
                value={paddingVal}
                onChange={(e) => setPaddingVal(Number(e.target.value))}
                className="w-full accent-[#635BFF]"
              />
            </label>
            <p className="font-mono text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
              Calculated inner radius: {innerRadius}px
            </p>
          </div>

          <div className="flex items-center justify-center rounded-lg bg-slate-100 p-4 dark:bg-slate-950">
            <div
              className="w-full border border-slate-300 bg-white transition-all dark:border-slate-700 dark:bg-slate-900"
              style={{ borderRadius: `${outerRadius}px`, padding: `${paddingVal}px` }}
            >
              <div
                className="bg-[#635BFF]/10 p-4 text-center text-xs font-medium text-[#635BFF]"
                style={{ borderRadius: `${innerRadius}px` }}
              >
                Nested Surface Preview
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Default: complexity_explorer
  const o1 = 1;
  const oLogN = Math.max(1, Math.round(Math.log2(nValue)));
  const oN = nValue;
  const oNLogN = Math.round(nValue * Math.log2(nValue));

  return (
    <div className="my-7 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center gap-2 text-xs font-semibold text-[#635BFF]">
        <SlidersHorizontal className="h-4 w-4" />
        <span>Interactive Complexity Explorer</span>
      </div>
      {block.title && (
        <h4 className="mt-1.5 text-base font-semibold text-[#172033] dark:text-slate-100">
          {block.title}
        </h4>
      )}
      {cfg.description && (
        <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">{cfg.description}</p>
      )}
      <div className="mt-4">
        <div className="mb-1.5 flex justify-between text-xs font-medium">
          <span>Input Size (N)</span>
          <span className="font-mono tabular-nums">{nValue.toLocaleString()} items</span>
        </div>
        <input
          type="range"
          min={16}
          max={10000}
          step={16}
          value={nValue}
          onChange={(e) => setNValue(Number(e.target.value))}
          className="w-full accent-[#635BFF]"
        />
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'O(1) Constant', ops: o1, tone: 'text-[#22C55E]' },
          { label: 'O(log N) Binary Search', ops: oLogN, tone: 'text-[#635BFF]' },
          { label: 'O(N) Linear Scan', ops: oN, tone: 'text-[#F59E0B]' },
          { label: 'O(N log N) Merge Sort', ops: oNLogN, tone: 'text-[#EF4444]' },
        ].map((metric) => (
          <div
            key={metric.label}
            className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950"
          >
            <p className="text-[11px] font-medium text-[#64748B] dark:text-slate-400">
              {metric.label}
            </p>
            <p className={cn('mt-1 font-mono text-lg font-bold tabular-nums', metric.tone)}>
              {metric.ops.toLocaleString()}
            </p>
            <p className="text-[11px] text-[#64748B]">approx. ops</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function AccordionBlock({ block }: { block: LessonBlock }) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  if (!block.accordionItems?.length) return null;

  return (
    <div className="my-6 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
      {block.title && (
        <div className="px-5 py-3.5 text-sm font-semibold text-[#172033] dark:text-slate-100">
          {block.title}
        </div>
      )}
      {block.accordionItems.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={idx}>
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? null : idx)}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-medium text-[#172033] hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800/60 cursor-pointer"
            >
              <span>{item.title}</span>
              <ChevronDown
                className={cn('h-4 w-4 shrink-0 text-[#64748B] transition-transform', isOpen && 'rotate-180')}
              />
            </button>
            {isOpen && (
              <div className="px-5 pb-4 text-sm leading-relaxed text-[#64748B] dark:text-slate-300">
                {renderInlineFormatting(item.content)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function LessonRenderer({ blocks }: { blocks: LessonBlock[] }) {
  if (!blocks || blocks.length === 0) {
    return (
      <p className="text-sm text-[#64748B] dark:text-slate-400">
        This lesson has no content blocks yet.
      </p>
    );
  }

  return (
    <div className="space-y-4 text-[16px] leading-[1.7] text-[#172033] dark:text-slate-200">
      {blocks.map((block) => {
        switch (block.type) {
          case 'heading': {
            const Tag = block.level === 3 ? 'h3' : block.level === 4 ? 'h4' : 'h2';
            return (
              <Tag
                key={block.id}
                className={cn(
                  'font-display font-bold tracking-tight text-[#172033] dark:text-white',
                  block.level === 3 ? 'mt-7 text-xl' : block.level === 4 ? 'mt-5 text-lg' : 'mt-8 text-2xl'
                )}
              >
                {block.content}
              </Tag>
            );
          }

          case 'paragraph':
          case 'rich_text':
            return (
              <p key={block.id} className="text-[#334155] dark:text-slate-300">
                {renderInlineFormatting(block.content || '')}
              </p>
            );

          case 'image':
            return (
              <figure key={block.id} className="my-6 overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                {block.url && (
                  <img
                    src={block.url}
                    alt={block.alt || block.caption || 'Lesson visual'}
                    referrerPolicy="no-referrer"
                    className="w-full max-h-[460px] object-cover"
                  />
                )}
                {block.caption && (
                  <figcaption className="border-t border-slate-100 px-4 py-2.5 text-xs text-[#64748B] dark:border-slate-800 dark:text-slate-400">
                    {block.caption}
                  </figcaption>
                )}
              </figure>
            );

          case 'image_gallery':
            return (
              <div key={block.id} className="my-6">
                {block.title && (
                  <h4 className="mb-3 text-sm font-semibold text-[#172033] dark:text-slate-100">
                    {block.title}
                  </h4>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  {(block.images || []).map((img, i) => (
                    <figure
                      key={i}
                      className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                    >
                      <img
                        src={img.url}
                        alt={img.alt}
                        referrerPolicy="no-referrer"
                        className="aspect-[4/3] w-full object-cover"
                      />
                      {img.caption && (
                        <figcaption className="border-t border-slate-100 px-3.5 py-2 text-xs text-[#64748B] dark:border-slate-800 dark:text-slate-400">
                          {img.caption}
                        </figcaption>
                      )}
                    </figure>
                  ))}
                </div>
              </div>
            );

          case 'quote':
            return (
              <blockquote
                key={block.id}
                className="my-6 rounded-xl border border-slate-200 bg-slate-50/70 p-6 dark:border-slate-800 dark:bg-slate-900/60"
              >
                <p className="font-display text-lg font-medium italic text-[#172033] dark:text-slate-100">
                  “{block.content}”
                </p>
                {block.author && (
                  <footer className="mt-2 text-xs font-medium text-[#64748B] dark:text-slate-400">
                    — {block.author}
                  </footer>
                )}
              </blockquote>
            );

          case 'callout': {
            const tone = block.calloutType || 'info';
            return (
              <div
                key={block.id}
                className={cn(
                  'my-6 rounded-xl border p-5',
                  tone === 'warning' &&
                    'border-amber-200 bg-amber-50/60 dark:border-amber-900/60 dark:bg-amber-950/20',
                  tone === 'key_takeaway' &&
                    'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/20',
                  tone === 'tip' &&
                    'border-indigo-200 bg-indigo-50/50 dark:border-indigo-900/60 dark:bg-indigo-950/20',
                  tone === 'info' &&
                    'border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-900/70'
                )}
              >
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide">
                  {tone === 'warning' && <AlertTriangle className="h-4 w-4 text-[#F59E0B]" />}
                  {tone === 'key_takeaway' && <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />}
                  {tone === 'tip' && <Lightbulb className="h-4 w-4 text-[#635BFF]" />}
                  {tone === 'info' && <Info className="h-4 w-4 text-[#635BFF]" />}
                  <span>{block.title || tone.replace('_', ' ')}</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[#334155] dark:text-slate-300">
                  {renderInlineFormatting(block.content || '')}
                </p>
              </div>
            );
          }

          case 'code':
            return <CodeBlockView key={block.id} block={block} />;

          case 'table':
            return (
              <div key={block.id} className="my-6 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
                {block.title && (
                  <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-[#172033] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
                    {block.title}
                  </div>
                )}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-[#64748B] dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-400">
                      <tr>
                        {(block.headers || []).map((h, i) => (
                          <th key={i} className="px-4 py-3">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800 dark:bg-slate-950">
                      {(block.rows || []).map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="px-4 py-3 text-sm text-[#334155] dark:text-slate-300">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );

          case 'bullet_list':
            return (
              <div key={block.id} className="my-4">
                {block.title && (
                  <h4 className="mb-2 text-base font-semibold text-[#172033] dark:text-slate-100">
                    {block.title}
                  </h4>
                )}
                <ul className="list-disc space-y-2 pl-6 text-[#334155] dark:text-slate-300">
                  {(block.items || []).map((item, i) => (
                    <li key={i}>{renderInlineFormatting(item)}</li>
                  ))}
                </ul>
              </div>
            );

          case 'numbered_list':
            return (
              <div key={block.id} className="my-4">
                {block.title && (
                  <h4 className="mb-2 text-base font-semibold text-[#172033] dark:text-slate-100">
                    {block.title}
                  </h4>
                )}
                <ol className="list-decimal space-y-2 pl-6 text-[#334155] dark:text-slate-300">
                  {(block.items || []).map((item, i) => (
                    <li key={i}>{renderInlineFormatting(item)}</li>
                  ))}
                </ol>
              </div>
            );

          case 'comparison':
            return (
              <div key={block.id} className="my-6">
                {block.title && (
                  <h4 className="mb-3 text-base font-semibold text-[#172033] dark:text-slate-100">
                    {block.title}
                  </h4>
                )}
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#EF4444]">
                      {block.comparison?.leftTitle}
                    </p>
                    <ul className="mt-3 space-y-2 text-sm text-[#64748B] dark:text-slate-300">
                      {(block.comparison?.leftItems || []).map((it, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span aria-hidden="true">•</span>
                          <span>{it}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#22C55E]">
                      {block.comparison?.rightTitle}
                    </p>
                    <ul className="mt-3 space-y-2 text-sm text-[#334155] dark:text-slate-200">
                      {(block.comparison?.rightItems || []).map((it, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#22C55E]" />
                          <span>{it}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            );

          case 'steps':
            return (
              <div key={block.id} className="my-6 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                {block.title && (
                  <h4 className="mb-4 text-base font-semibold text-[#172033] dark:text-slate-100">
                    {block.title}
                  </h4>
                )}
                <div className="space-y-4">
                  {(block.steps || []).map((st, idx) => (
                    <div key={idx} className="flex gap-4">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#635BFF]/10 font-mono text-xs font-bold text-[#635BFF] tabular-nums">
                        {idx + 1}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-[#172033] dark:text-slate-100">
                          {st.title}
                        </p>
                        <p className="mt-0.5 text-sm text-[#64748B] dark:text-slate-400">
                          {st.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );

          case 'interactive_example':
            return <InteractiveExampleBlock key={block.id} block={block} />;

          case 'knowledge_check':
            return <KnowledgeCheckBlock key={block.id} block={block} />;

          case 'accordion':
            return <AccordionBlock key={block.id} block={block} />;

          case 'downloadable_resource':
            if (!block.resource) return null;
            return (
              <div
                key={block.id}
                className="my-6 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <p className="text-sm font-semibold text-[#172033] dark:text-slate-100">
                    {block.resource.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
                    {block.resource.fileType}
                    {block.resource.fileSize ? ` · ${block.resource.fileSize}` : ''}
                    {block.resource.description ? ` — ${block.resource.description}` : ''}
                  </p>
                </div>
                {block.resource.url.startsWith('/') ? (
                  <Link
                    to={block.resource.url}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-[#172033] hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Open Resource
                  </Link>
                ) : (
                  <a
                    href={block.resource.url}
                    download
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-[#172033] hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </a>
                )}
              </div>
            );

          default:
            return null;
        }
      })}
    </div>
  );
}
