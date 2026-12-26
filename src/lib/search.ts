import type {
  ArchitectureKind,
  LicenseCategory,
  Modality,
  ModelEntry,
  RuntimeId,
} from '../types/model';
import type { GuideEntry } from '../types/guide';
import type { FitStatus, ModelPairingResult } from '../types/hardware';

export interface ModelSearchFilters {
  modality?: Modality | Modality[];
  runtime?: RuntimeId | RuntimeId[];
  licenseCategory?: LicenseCategory | LicenseCategory[];
  architecture?: ArchitectureKind | ArchitectureKind[];
  minParamsB?: number;
  maxParamsB?: number;
  minContextLength?: number;
  featuredOnly?: boolean;
  tag?: string;
  fitStatuses?: FitStatus[];
  pairingBySlug?: Record<string, ModelPairingResult>;
}

export interface ScoredResult<T> {
  item: T;
  score: number;
}

export interface SearchAllResult {
  models: ModelEntry[];
  guides: GuideEntry[];
}

interface FieldWeight {
  raw: string;
  normalized: string;
  words: Set<string>;
  exactWordWeight: number;
  substringWeight: number;
}

const MODEL_WEIGHTS = {
  exactSlugFull: 240,
  exactNameFull: 220,
  slugPrefix: 70,
  namePrefix: 60,
  slugExactWord: 45,
  slugSubstring: 32,
  nameExactWord: 40,
  nameSubstring: 28,
  publisherFamilyExactWord: 20,
  publisherFamilySubstring: 14,
  tagsExactWord: 16,
  tagsSubstring: 10,
  metaExactWord: 10,
  metaSubstring: 6,
  textExactWord: 5,
  textSubstring: 3,
} as const;

const GUIDE_WEIGHTS = {
  exactSlugFull: 240,
  exactTitleFull: 220,
  slugPrefix: 70,
  titlePrefix: 60,
  slugExactWord: 45,
  slugSubstring: 32,
  titleExactWord: 40,
  titleSubstring: 28,
  categoryExactWord: 20,
  categorySubstring: 14,
  summaryExactWord: 12,
  summarySubstring: 8,
  takeawaysExactWord: 8,
  takeawaysSubstring: 5,
  bodyExactWord: 4,
  bodySubstring: 2,
} as const;

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function makeField(
  text: string,
  exactWordWeight: number,
  substringWeight: number
): FieldWeight {
  const raw = text.toLowerCase();
  const normalized = normalizeText(text);
  const words = new Set(normalized ? normalized.split(' ') : []);
  return { raw, normalized, words, exactWordWeight, substringWeight };
}

function tokenizeQuery(query: string): string[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return [];
  return trimmed.split(/\s+/).filter(Boolean);
}

function tokenMatchScore(token: string, field: FieldWeight): number {
  const normToken = normalizeText(token);
  if (!normToken && !token) return 0;

  // Exact word match on normalized single word
  if (normToken && !normToken.includes(' ') && field.words.has(normToken)) {
    return field.exactWordWeight;
  }

  // Exact multi-segment phrase match inside normalized text (e.g. "qwen2.5" -> "qwen2 5")
  if (
    normToken &&
    normToken.includes(' ') &&
    ` ${field.normalized} `.includes(` ${normToken} `)
  ) {
    return field.exactWordWeight;
  }

  // Substring match against either raw lowercase text or normalized text
  if (
    field.raw.includes(token) ||
    (normToken && field.normalized.includes(normToken))
  ) {
    return field.substringWeight;
  }

  return 0;
}

function scoreFields(
  fields: FieldWeight[],
  tokens: string[],
  exactFullMatches: Array<{ raw: string; normalized: string; exactBonus: number; prefixBonus: number }>,
  rawQuery: string,
  normQuery: string
): number {
  let totalScore = 0;

  for (const token of tokens) {
    let bestTokenScore = 0;
    let tokenMatched = false;

    for (const field of fields) {
      const s = tokenMatchScore(token, field);
      if (s > 0) {
        tokenMatched = true;
        if (s > bestTokenScore) {
          bestTokenScore = s;
        }
      }
    }

    // AND semantics: every query token must match at least one indexed field
    if (!tokenMatched) {
      return 0;
    }

    totalScore += bestTokenScore;
  }

  for (const target of exactFullMatches) {
    if (
      target.raw === rawQuery ||
      (normQuery.length > 0 && target.normalized === normQuery)
    ) {
      totalScore += target.exactBonus;
    } else if (
      target.raw.startsWith(rawQuery) ||
      (normQuery.length > 0 && target.normalized.startsWith(normQuery))
    ) {
      totalScore += target.prefixBonus;
    }
  }

  return totalScore;
}

function toArray<T>(value: T | T[] | undefined): T[] | undefined {
  if (value === undefined) return undefined;
  return Array.isArray(value) ? value : [value];
}

export function filterModels(
  models: ModelEntry[],
  filters?: ModelSearchFilters
): ModelEntry[] {
  if (!filters) return [...models];

  const modalities = toArray(filters.modality);
  const runtimes = toArray(filters.runtime);
  const licenseCategories = toArray(filters.licenseCategory);
  const architectures = toArray(filters.architecture);
  const fitStatuses =
    filters.fitStatuses && filters.fitStatuses.length > 0
      ? new Set(filters.fitStatuses)
      : undefined;
  const tagLower = filters.tag?.trim().toLowerCase();

  return models.filter((model) => {
    if (modalities && modalities.length > 0) {
      const matchesModality = modalities.some(
        (mod) =>
          model.modality === mod ||
          (model.secondaryModalities?.includes(mod) ?? false)
      );
      if (!matchesModality) return false;
    }

    if (runtimes && runtimes.length > 0) {
      const matchesRuntime = runtimes.some((rt) => model.runtimes.includes(rt));
      if (!matchesRuntime) return false;
    }

    if (licenseCategories && licenseCategories.length > 0) {
      if (!licenseCategories.includes(model.licenseCategory)) return false;
    }

    if (architectures && architectures.length > 0) {
      if (!architectures.includes(model.architecture)) return false;
    }

    if (filters.minParamsB !== undefined && model.totalParamsB < filters.minParamsB) {
      return false;
    }

    if (filters.maxParamsB !== undefined && model.totalParamsB > filters.maxParamsB) {
      return false;
    }

    if (
      filters.minContextLength !== undefined &&
      model.contextLength < filters.minContextLength
    ) {
      return false;
    }

    if (filters.featuredOnly && !model.featured) {
      return false;
    }

    if (tagLower) {
      const hasTag = model.tags.some((t) => t.toLowerCase() === tagLower);
      if (!hasTag) return false;
    }

    if (fitStatuses) {
      const pairing = filters.pairingBySlug?.[model.slug];
      if (!pairing || !fitStatuses.has(pairing.bestStatus)) {
        return false;
      }
    }

    return true;
  });
}

function buildModelFields(model: ModelEntry): FieldWeight[] {
  const modalityTokens = [
    model.modality,
    ...(model.secondaryModalities ?? []),
  ].join(' ');
  const metaText = [
    modalityTokens,
    model.runtimes.join(' '),
    model.architecture,
    model.architectureDetail,
    model.license,
    model.licenseCategory,
  ].join(' ');
  const bodyText = [
    model.subtitle,
    model.summary,
    model.goodFor.join(' '),
  ].join(' ');

  return [
    makeField(model.slug, MODEL_WEIGHTS.slugExactWord, MODEL_WEIGHTS.slugSubstring),
    makeField(model.name, MODEL_WEIGHTS.nameExactWord, MODEL_WEIGHTS.nameSubstring),
    makeField(
      `${model.publisher} ${model.family}`,
      MODEL_WEIGHTS.publisherFamilyExactWord,
      MODEL_WEIGHTS.publisherFamilySubstring
    ),
    makeField(model.tags.join(' '), MODEL_WEIGHTS.tagsExactWord, MODEL_WEIGHTS.tagsSubstring),
    makeField(metaText, MODEL_WEIGHTS.metaExactWord, MODEL_WEIGHTS.metaSubstring),
    makeField(bodyText, MODEL_WEIGHTS.textExactWord, MODEL_WEIGHTS.textSubstring),
  ];
}

function buildGuideFields(guide: GuideEntry): FieldWeight[] {
  const sectionText = guide.sections
    .map((s) =>
      [
        s.heading,
        s.paragraphs.join(' '),
        s.bullets?.join(' ') ?? '',
        s.callout?.title ?? '',
        s.callout?.body ?? '',
      ].join(' ')
    )
    .join(' ');

  return [
    makeField(guide.slug, GUIDE_WEIGHTS.slugExactWord, GUIDE_WEIGHTS.slugSubstring),
    makeField(guide.title, GUIDE_WEIGHTS.titleExactWord, GUIDE_WEIGHTS.titleSubstring),
    makeField(guide.category, GUIDE_WEIGHTS.categoryExactWord, GUIDE_WEIGHTS.categorySubstring),
    makeField(
      `${guide.subtitle} ${guide.summary}`,
      GUIDE_WEIGHTS.summaryExactWord,
      GUIDE_WEIGHTS.summarySubstring
    ),
    makeField(
      guide.keyTakeaways.join(' '),
      GUIDE_WEIGHTS.takeawaysExactWord,
      GUIDE_WEIGHTS.takeawaysSubstring
    ),
    makeField(sectionText, GUIDE_WEIGHTS.bodyExactWord, GUIDE_WEIGHTS.bodySubstring),
  ];
}

export function scoreModel(model: ModelEntry, query: string): number {
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) return 0;

  const rawQuery = query.trim().toLowerCase();
  const normQuery = normalizeText(rawQuery);
  const fields = buildModelFields(model);

  return scoreFields(
    fields,
    tokens,
    [
      {
        raw: model.slug.toLowerCase(),
        normalized: normalizeText(model.slug),
        exactBonus: MODEL_WEIGHTS.exactSlugFull,
        prefixBonus: MODEL_WEIGHTS.slugPrefix,
      },
      {
        raw: model.name.toLowerCase(),
        normalized: normalizeText(model.name),
        exactBonus: MODEL_WEIGHTS.exactNameFull,
        prefixBonus: MODEL_WEIGHTS.namePrefix,
      },
    ],
    rawQuery,
    normQuery
  );
}

export function scoreGuide(guide: GuideEntry, query: string): number {
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) return 0;

  const rawQuery = query.trim().toLowerCase();
  const normQuery = normalizeText(rawQuery);
  const fields = buildGuideFields(guide);

  return scoreFields(
    fields,
    tokens,
    [
      {
        raw: guide.slug.toLowerCase(),
        normalized: normalizeText(guide.slug),
        exactBonus: GUIDE_WEIGHTS.exactSlugFull,
        prefixBonus: GUIDE_WEIGHTS.slugPrefix,
      },
      {
        raw: guide.title.toLowerCase(),
        normalized: normalizeText(guide.title),
        exactBonus: GUIDE_WEIGHTS.exactTitleFull,
        prefixBonus: GUIDE_WEIGHTS.titlePrefix,
      },
    ],
    rawQuery,
    normQuery
  );
}

export function searchModelsScored(
  models: ModelEntry[],
  query: string,
  filters?: ModelSearchFilters
): ScoredResult<ModelEntry>[] {
  const candidates = filterModels(models, filters);
  const tokens = tokenizeQuery(query);

  if (tokens.length === 0) {
    return candidates.map((item) => ({ item, score: 0 }));
  }

  const results: ScoredResult<ModelEntry>[] = [];
  for (const model of candidates) {
    const score = scoreModel(model, query);
    if (score > 0) {
      results.push({ item: model, score });
    }
  }

  results.sort((a, b) => {
    // Retired models always rank below active ones, whatever their keyword score.
    const retiredDiff = Number(Boolean(a.item.deprecatedNote)) - Number(Boolean(b.item.deprecatedNote));
    if (retiredDiff !== 0) return retiredDiff;
    if (b.score !== a.score) return b.score - a.score;
    const popA = a.item.popularity ?? Number.POSITIVE_INFINITY;
    const popB = b.item.popularity ?? Number.POSITIVE_INFINITY;
    if (popA !== popB) return popA - popB;
    return a.item.name.localeCompare(b.item.name);
  });

  return results;
}

export function searchModels(
  models: ModelEntry[],
  query: string,
  filters?: ModelSearchFilters
): ModelEntry[] {
  return searchModelsScored(models, query, filters).map((entry) => entry.item);
}

export function searchGuidesScored(
  guides: GuideEntry[],
  query: string,
  category?: GuideEntry['category']
): ScoredResult<GuideEntry>[] {
  const candidates = category
    ? guides.filter((guide) => guide.category === category)
    : [...guides];
  const tokens = tokenizeQuery(query);

  if (tokens.length === 0) {
    return candidates.map((item) => ({ item, score: 0 }));
  }

  const results: ScoredResult<GuideEntry>[] = [];
  for (const guide of candidates) {
    const score = scoreGuide(guide, query);
    if (score > 0) {
      results.push({ item: guide, score });
    }
  }

  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.item.title.localeCompare(b.item.title);
  });

  return results;
}

export function searchGuides(
  guides: GuideEntry[],
  query: string,
  category?: GuideEntry['category']
): GuideEntry[] {
  return searchGuidesScored(guides, query, category).map((entry) => entry.item);
}

export function searchAll(
  models: ModelEntry[],
  guides: GuideEntry[],
  query: string
): SearchAllResult {
  return {
    models: searchModels(models, query),
    guides: searchGuides(guides, query),
  };
}
