import { MODEL_BY_SLUG } from '../data/models';
import { INTERFACE_CHOICES, type InterfaceChoiceId } from '../types/cart';
import { getPresetById } from './hardwarePresets';

export interface ParsedShareState {
  stackSlugs?: string[];
  interfaceId?: InterfaceChoiceId;
  hardwareId?: string;
  compareSlugs?: string[];
}

const MAX_STACK = 8;
const MAX_COMPARE = 4;

function cleanSlugs(raw: string | null, cap: number): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  for (const token of raw.split(',')) {
    const slug = token.trim();
    if (slug && MODEL_BY_SLUG[slug]) seen.add(slug);
  }
  return Array.from(seen).slice(0, cap);
}

export function parseShareParams(rawHash: string): ParsedShareState {
  const hash = rawHash.replace(/^#/, '');
  const qIndex = hash.indexOf('?');
  if (qIndex < 0) return {};
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(hash.slice(qIndex + 1));
  } catch {
    return {};
  }
  const state: ParsedShareState = {};

  const stack = cleanSlugs(params.get('stack'), MAX_STACK);
  if (stack.length > 0) state.stackSlugs = stack;

  const compare = cleanSlugs(params.get('models'), MAX_COMPARE);
  if (compare.length > 0) state.compareSlugs = compare;

  const ui = params.get('ui');
  const iface = INTERFACE_CHOICES.find((c) => c.id === ui);
  if (iface) state.interfaceId = iface.id;

  const hw = params.get('hw');
  if (hw && getPresetById(hw)) state.hardwareId = hw;

  return state;
}

function baseUrl(): string {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}${window.location.pathname}`;
}

export function buildStackShareUrl(
  slugs: string[],
  interfaceId: InterfaceChoiceId,
  hardwareId: string
): string {
  const hwPart = hardwareId && hardwareId !== 'custom' ? `&hw=${hardwareId}` : '';
  return `${baseUrl()}#/?stack=${slugs.join(',')}&ui=${interfaceId}${hwPart}`;
}

export function buildCompareShareUrl(slugs: string[]): string {
  return `${baseUrl()}#/compare?models=${slugs.join(',')}`;
}
