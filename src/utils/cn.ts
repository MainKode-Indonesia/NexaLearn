import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTimestampMillis(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'number') return value;
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'object' && value !== null && 'toMillis' in value) {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (typeof value === 'object' && value !== null && 'seconds' in value) {
    return Number((value as { seconds: number }).seconds) * 1000;
  }
  return 0;
}

export function formatFirestoreDate(value: unknown): string {
  const ms = getTimestampMillis(value);
  if (!ms) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(ms));
}

export function formatDuration(minutes: number): string {
  if (!minutes || minutes <= 0) return '15m';
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export function computeLevelProgress(totalXP: number, xpPerLevel = 250) {
  const safeXP = Math.max(0, totalXP || 0);
  const safePerLevel = Math.max(50, xpPerLevel);
  const level = Math.floor(safeXP / safePerLevel) + 1;
  const currentLevelXP = safeXP % safePerLevel;
  const xpForNextLevel = safePerLevel - currentLevelXP;
  const progressPercent = Math.min(100, Math.round((currentLevelXP / safePerLevel) * 100));
  return {
    level,
    currentLevelXP,
    xpForNextLevel,
    xpPerLevel: safePerLevel,
    progressPercent,
  };
}

export function buildSearchKeywords(parts: Array<string | string[] | undefined>): string[] {
  const tokens = new Set<string>();
  for (const part of parts) {
    if (!part) continue;
    const list = Array.isArray(part) ? part : [part];
    for (const item of list) {
      const cleaned = item
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 2);
      for (const word of cleaned) {
        tokens.add(word);
        if (tokens.size >= 40) return Array.from(tokens);
      }
    }
  }
  return Array.from(tokens);
}
