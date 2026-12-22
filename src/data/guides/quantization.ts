import type { GuideEntry } from '../../types/guide';

// Seed guide for Milestone 0 — Task 03 replaces this file with the complete reference article.
export const GUIDE_QUANTIZATION: GuideEntry | null = {
  slug: 'quantization-explained',
  title: 'Quantization Explained: GGUF, MLX, FP8, AWQ & EXL2',
  subtitle: 'How weight compression lets 32B–70B models run on consumer hardware — and where quality actually drops.',
  category: 'Fundamentals',
  readingTimeMin: 8,
  updatedDate: '2026-04',
  summary:
    'A practical encyclopedia reference on neural-network weight quantization formats, bits-per-weight math, importance matrices (imatrix), and which format to pick for your runtime.',
  keyTakeaways: [
    'Q4_K_M (~4.85 bpw) is the universal sweet spot for consumer GPUs and Macs.',
    'Q8_0 / FP8 is effectively lossless for almost every real-world task.',
    'Avoid going below 4-bit (Q3/Q2) for coding, math, or strict JSON tool calling.',
  ],
  sections: [
    {
      id: 'what-is-quantization',
      heading: 'What Quantization Actually Does',
      paragraphs: [
        'Open-weights models are typically trained and published in 16-bit floating point (BF16 or FP16), where every parameter occupies 2 bytes. A 32-billion-parameter model therefore needs roughly 64 GB just to store its weights — well beyond any single consumer GPU.',
        'Quantization maps groups of floating-point weights onto lower-precision integer or compact floating-point scales (8-bit, 6-bit, 4-bit), slashing both VRAM footprint and memory-bandwidth requirements per generated token.',
      ],
    },
  ],
  relatedModelSlugs: ['qwen3-32b', 'qwen2.5-coder-32b'],
  relatedGuideSlugs: [],
};
