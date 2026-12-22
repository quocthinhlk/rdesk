// A drawn cover for each course: a motif per category, laid out from the course slug so no two
// covers are the same.
import { cn } from '@rdesk/ui';
import { useId } from 'react';
import type { CategoryId, Course } from './catalog.ts';
import { CategoryIcon } from './category.tsx';

const color: Record<CategoryId, { main: string; soft: string; bg: string }> = {
  marketing: { main: '#fb7185', soft: '#fda4af', bg: '#1d1117' },
  ai: { main: '#a78bfa', soft: '#c4b5fd', bg: '#15121f' },
  web: { main: '#38bdf8', soft: '#7dd3fc', bg: '#0f1720' },
  tech: { main: '#34d399', soft: '#6ee7b7', bg: '#0f1a17' },
};

/** A small seeded random generator (mulberry32). */
function random(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let x = Math.imul(h ^ (h >>> 15), 1 | h);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export function CourseCover({
  course,
  className,
  icon = true,
}: {
  course: Course;
  className?: string;
  icon?: boolean;
}) {
  const id = useId();
  const c = color[course.category];
  const rnd = random(course.slug);
  const gx = 260 + rnd() * 120;
  const gy = 20 + rnd() * 80;
  return (
    <div className={cn('relative overflow-hidden', className)} style={{ background: c.bg }}>
      <svg
        viewBox="0 0 400 200"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full"
        aria-hidden
      >
        <defs>
          <radialGradient id={`${id}g`} cx={gx / 400} cy={gy / 200} r="0.75">
            <stop offset="0" stopColor={c.main} stopOpacity="0.35" />
            <stop offset="1" stopColor={c.main} stopOpacity="0" />
          </radialGradient>
          <pattern id={`${id}d`} width="16" height="16" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="1" fill={c.soft} fillOpacity="0.12" />
          </pattern>
        </defs>
        <rect width="400" height="200" fill={`url(#${id}d)`} />
        <rect width="400" height="200" fill={`url(#${id}g)`} />
        <Motif category={course.category} rnd={rnd} main={c.main} soft={c.soft} />
      </svg>
      {icon && <CategoryIcon id={course.category} className="absolute bottom-4 left-4 bg-black/30 backdrop-blur" />}
    </div>
  );
}

type MotifProps = { category: CategoryId; rnd: () => number; main: string; soft: string };

function Motif({ category, rnd, main, soft }: MotifProps) {
  switch (category) {
    case 'ai': {
      const nodes = Array.from({ length: 11 }, () => [170 + rnd() * 210, 20 + rnd() * 160] as const);
      const edges: [number, number][] = [];
      nodes.forEach(([x, y], i) => {
        nodes.forEach(([x2, y2], j) => {
          if (j > i && Math.hypot(x - x2, y - y2) < 85) edges.push([i, j]);
        });
      });
      return (
        <g>
          {edges.map(([i, j]) => {
            const a = nodes[i];
            const b = nodes[j];
            if (!a || !b) return null;
            return (
              <line key={`${i}-${j}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={soft} strokeOpacity="0.35" />
            );
          })}
          {nodes.map(([x, y], i) => (
            <circle
              // biome-ignore lint/suspicious/noArrayIndexKey: generated points have no identity
              key={i}
              cx={x}
              cy={y}
              r={i % 3 === 0 ? 6 : 3.5}
              fill={i % 3 === 0 ? main : soft}
              fillOpacity={i % 3 === 0 ? 0.9 : 0.6}
            />
          ))}
        </g>
      );
    }
    case 'marketing': {
      const cx = 280 + rnd() * 70;
      const cy = 70 + rnd() * 50;
      const bars = Array.from({ length: 6 }, () => 20 + rnd() * 70);
      return (
        <g>
          {[30, 55, 80, 105, 130].map((r, i) => (
            <circle key={r} cx={cx} cy={cy} r={r} fill="none" stroke={main} strokeOpacity={0.5 - i * 0.08} />
          ))}
          <circle cx={cx} cy={cy} r="9" fill={main} />
          {bars.map((h, i) => (
            <rect
              // biome-ignore lint/suspicious/noArrayIndexKey: generated bars have no identity
              key={i}
              x={150 + i * 18}
              y={190 - h}
              width="11"
              height={h}
              rx="2"
              fill={soft}
              fillOpacity={0.25 + i * 0.08}
            />
          ))}
        </g>
      );
    }
    case 'web': {
      const windows = [0, 1, 2].map((i) => ({ x: 150 + i * 55 + rnd() * 20, y: 20 + i * 38 + rnd() * 10 }));
      return (
        <g>
          {windows.map(({ x, y }, i) => (
            <g key={`${x}-${y}`} opacity={0.45 + i * 0.25}>
              <rect x={x} y={y} width="170" height="105" rx="8" fill="#0b0d12" stroke={soft} strokeOpacity="0.5" />
              <line x1={x} y1={y + 18} x2={x + 170} y2={y + 18} stroke={soft} strokeOpacity="0.3" />
              {[0, 1, 2].map((d) => (
                <circle key={d} cx={x + 12 + d * 10} cy={y + 9} r="2.5" fill={soft} fillOpacity="0.6" />
              ))}
              <rect x={x + 14} y={y + 32} width={60 + rnd() * 60} height="7" rx="3.5" fill={main} fillOpacity="0.8" />
              <rect x={x + 14} y={y + 48} width={90 + rnd() * 50} height="5" rx="2.5" fill={soft} fillOpacity="0.3" />
              <rect x={x + 14} y={y + 60} width={70 + rnd() * 60} height="5" rx="2.5" fill={soft} fillOpacity="0.3" />
              <rect x={x + 14} y={y + 76} width="44" height="16" rx="4" fill={main} fillOpacity="0.5" />
            </g>
          ))}
        </g>
      );
    }
    case 'tech': {
      const rows = Array.from({ length: 6 }, () => 40 + rnd() * 130);
      return (
        <g>
          <rect x="170" y="24" width="210" height="152" rx="10" fill="#0b0d12" stroke={soft} strokeOpacity="0.4" />
          {rows.map((w, i) => (
            <g key={`${w}`}>
              <text
                x="184"
                y={55 + i * 20}
                fill={main}
                fontFamily="ui-monospace, monospace"
                fontSize="12"
                fillOpacity="0.9"
              >
                $
              </text>
              <rect
                x="198"
                y={47 + i * 20}
                width={w}
                height="7"
                rx="3.5"
                fill={i === rows.length - 1 ? main : soft}
                fillOpacity={i === rows.length - 1 ? 0.8 : 0.3}
              />
            </g>
          ))}
        </g>
      );
    }
  }
}
