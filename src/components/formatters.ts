import type {
  ArchitectureKind,
  LicenseCategory,
  Modality,
  ModalityMeta,
  ModelEntry,
  RuntimeId,
} from '../types/model';
import { MODALITIES } from '../types/model';
import type {
  HardwareBackend,
  HardwareCategory,
  HostOS,
  KvCacheQuant,
} from '../types/hardware';

export function formatParams(totalB: number, activeB?: number, arch?: ArchitectureKind): string {
  const fmt = (val: number): string => {
    if (val < 1) {
      const m = Math.round(val * 1000);
      return `${m}M`;
    }
    return Number.isInteger(val) ? `${val}B` : `${Number(val.toFixed(1))}B`;
  };

  if (
    activeB !== undefined &&
    activeB > 0 &&
    Math.abs(activeB - totalB) > 0.05 &&
    (arch === 'moe' || activeB < totalB)
  ) {
    return `${fmt(totalB)} · ${fmt(activeB)} active`;
  }
  return fmt(totalB);
}

export function formatContext(tokens: number): string {
  if (!tokens || tokens <= 0) return 'N/A';
  if (tokens >= 1_000_000) {
    const m = tokens / 1_000_000;
    return Number.isInteger(m) ? `${m}M` : `${m.toFixed(1)}M`;
  }
  if (tokens >= 1024) {
    const k = Math.round(tokens / 1024);
    return `${k}K`;
  }
  return String(tokens);
}

export function formatGb(gb: number): string {
  if (gb === 0) return '0 GB';
  if (gb < 10) return `${gb.toFixed(1)} GB`;
  return `${Number(gb.toFixed(1))} GB`;
}

export function getModalityMeta(id: Modality): ModalityMeta {
  return (
    MODALITIES.find((m) => m.id === id) ?? {
      id,
      label: id,
      shortLabel: id,
      description: '',
    }
  );
}

export const LICENSE_LABELS: Record<LicenseCategory, string> = {
  permissive: 'Permissive',
  community: 'Community',
  'non-commercial': 'Non-Commercial',
  research: 'Research',
};

export const RUNTIME_LABELS: Record<RuntimeId, string> = {
  ollama: 'Ollama',
  llamacpp: 'llama.cpp',
  mlx: 'MLX',
  vllm: 'vLLM',
  lmstudio: 'LM Studio',
  sglang: 'SGLang',
  comfyui: 'ComfyUI',
  openwebui: 'Open WebUI',
};

export const BACKEND_LABELS: Record<HardwareBackend, string> = {
  metal: 'Apple Metal',
  cuda: 'NVIDIA CUDA',
  rocm: 'AMD ROCm',
  vulkan: 'Vulkan',
  cpu: 'CPU Only',
};

export const OS_LABELS: Record<HostOS, string> = {
  macos: 'macOS',
  linux: 'Linux',
  windows: 'Windows',
};

export const CONTEXT_OPTIONS: { value: number; label: string }[] = [
  { value: 4096, label: '4K' },
  { value: 8192, label: '8K' },
  { value: 16384, label: '16K' },
  { value: 32768, label: '32K' },
  { value: 65536, label: '64K' },
  { value: 131072, label: '128K' },
];

export const KV_OPTIONS: { value: KvCacheQuant; label: string; hint: string }[] = [
  { value: 'fp16', label: 'FP16', hint: 'Default full precision' },
  { value: 'q8_0', label: 'Q8_0', hint: '~48% less KV RAM' },
  { value: 'q4_0', label: 'Q4_0', hint: '~72% less KV RAM' },
];

export const HARDWARE_CATEGORY_GROUPS: {
  id: string;
  label: string;
  categories: HardwareCategory[];
}[] = [
  { id: 'apple', label: 'Apple Silicon (Unified Memory)', categories: ['apple-silicon'] },
  { id: 'nvidia', label: 'NVIDIA Consumer GPUs', categories: ['nvidia-consumer'] },
  {
    id: 'workstation',
    label: 'Workstation & Multi-GPU',
    categories: ['multi-gpu', 'nvidia-workstation'],
  },
  { id: 'amd', label: 'AMD ROCm & Unified APUs', categories: ['amd-rocm'] },
  { id: 'cpu', label: 'CPU-Only Systems', categories: ['cpu-only'] },
];

export function modelMatchesSearch(model: ModelEntry, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  const terms = q.split(/\s+/).filter(Boolean);
  const haystack = [
    model.name,
    model.slug,
    model.subtitle,
    model.publisher,
    model.family,
    model.modality,
    getModalityMeta(model.modality).label,
    ...(model.secondaryModalities ?? []),
    model.license,
    model.architectureDetail,
    model.summary,
    ...model.tags,
    ...model.runtimes,
    ...model.goodFor,
  ]
    .join(' ')
    .toLowerCase();

  return terms.every((term) => haystack.includes(term));
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  if (typeof document === 'undefined') return false;
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.left = '-9999px';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}
