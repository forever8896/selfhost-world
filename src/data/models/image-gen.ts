import type { ModelEntry } from '../../types/model';

// Seed model for Milestone 0 — Task 02 replaces this file with Image Generation models.
export const IMAGE_GEN_MODELS: ModelEntry[] = [
  {
    slug: 'flux-1-dev',
    name: 'FLUX.1 [dev]',
    subtitle: '12B rectified-flow DiT image generator renowned for prompt adherence and typography',
    publisher: 'Black Forest Labs',
    family: 'FLUX.1',
    releaseDate: '2024-08',
    modality: 'image',
    architecture: 'dit',
    architectureDetail: '12B Multimodal Diffusion Transformer (MMDiT) + T5-XXL & CLIP-L',
    totalParamsB: 12.0,
    activeParamsB: 12.0,
    contextLength: 0,
    defaultContextLength: 0,
    kvCacheGbPer8k: 0,
    license: 'FLUX.1-dev Non-Commercial',
    licenseCategory: 'non-commercial',
    commercialUse: 'Non-commercial weights license; use FLUX.1 [schnell] (Apache-2.0) for commercial self-hosting.',
    runtimes: ['comfyui'],
    runtimeSpec: {
      hfRepo: 'black-forest-labs/FLUX.1-dev',
      hfGgufRepo: 'city96/FLUX.1-dev-gguf',
      comfyuiNotes:
        'Load flux1-dev checkpoint or GGUF UNet with t5xxl_fp8_e4m3fn + clip_l text encoders and ae.safetensors VAE.',
    },
    quants: [
      {
        format: 'BF16',
        bitsPerWeight: 16,
        vramGb: 24.0,
        diskGb: 23.8,
        qualityNote: 'Reference precision; needs 32 GB+ VRAM when paired with FP16 T5-XXL.',
      },
      {
        format: 'FP8',
        bitsPerWeight: 8,
        vramGb: 13.5,
        diskGb: 11.9,
        qualityNote: 'Near-lossless standard on RTX 4090 / 16–24 GB GPUs.',
        recommended: true,
      },
      {
        format: 'GGUF-Q4',
        bitsPerWeight: 4.5,
        vramGb: 8.8,
        diskGb: 6.8,
        qualityNote: 'Runs on 12 GB GPUs via ComfyUI-GGUF with slight fine-texture softening.',
      },
    ],
    summary:
      '12B rectified-flow image generator delivering crisp typography, anatomical coherence, and rich LoRA ecosystem in ComfyUI.',
    goodFor: [
      'Photorealistic generation, readable text rendering, and complex multi-subject prompts',
      'Massive community ecosystem of LoRAs, ControlNets, and Flux Fill inpainting workflows',
    ],
    tradeOffs: [
      'Non-commercial license restricts direct commercial use without a BFL license',
      'Requires 20–28 steps (slower than 4-step FLUX.1 [schnell])',
    ],
    article: {
      overview: [
        'FLUX.1 [dev] is a guidance-distilled 12-billion-parameter rectified flow transformer from Black Forest Labs that redefined open-weights text-to-image quality.',
      ],
      benchmarksAndPositioning: [
        'Substantially surpasses SDXL in prompt following and rendered text while supporting quantized FP8 and GGUF execution on consumer 12–24 GB GPUs.',
      ],
      deploymentNotes: [
        'In ComfyUI, pair the FP8 UNet with FP8 T5-XXL to stay comfortably inside 16–24 GB VRAM without swapping.',
      ],
    },
    tags: ['image-gen', 'dit', 'comfyui', 'lora-ecosystem', 'typography'],
    relatedSlugs: [],
    featured: true,
    popularity: 3,
  },
];
