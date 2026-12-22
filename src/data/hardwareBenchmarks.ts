export interface HardwareBenchmarkNote {
  /** Valid preset ID from HARDWARE_PRESETS */
  presetId: string;
  /** Display name matching the hardware tier */
  label: string;
  /** Theoretical peak memory bandwidth in GB/s */
  memoryBandwidthGBs: number;
  /** Typical measured power draw while actively decoding LLMs (watts) */
  typicalLoadWatts: number;
  /** Idle power draw of the GPU or compact system (watts) */
  idleWatts: number;
  /** Acoustic and thermal characteristics for living-room / desk use */
  acousticsAndThermals: string;
  /** Practical model size sweet spot for daily interactive use */
  sweetSpotModels: string;
  /** Representative Q4_K_M decode speed notes (dense vs. MoE) */
  estimatedSpeedNotes: string;
  /** Real-world value / trade-off summary */
  verdict: string;
}

export const HARDWARE_BENCHMARK_NOTES: HardwareBenchmarkNote[] = [
  {
    presetId: 'apple-m2-16gb',
    label: 'Apple M2 / M3 / M4 · 16 GB Unified',
    memoryBandwidthGBs: 120,
    typicalLoadWatts: 22,
    idleWatts: 4,
    acousticsAndThermals: 'Fanless (Air) or silent; stays cool on battery during chat.',
    sweetSpotModels: '7B–9B Q4/MLX-4bit daily; 14B Q4 solo with light apps open.',
    estimatedSpeedNotes: '~14–22 tok/s on 8B MLX-4bit; ~9–13 tok/s on 14B Q4 (solo active model).',
    verdict: 'Best zero-noise everyday laptop for offline chat, coding helpers, Whisper, and Kokoro.',
  },
  {
    presetId: 'apple-m4-pro-24gb',
    label: 'Apple M4 Pro · 24 GB Unified',
    memoryBandwidthGBs: 273,
    typicalLoadWatts: 38,
    idleWatts: 5,
    acousticsAndThermals: 'Whisper-quiet under burst chat; gentle fan spin during long prefills.',
    sweetSpotModels: '14B–24B Q4, 30B-class sparse MoE (Q4), and 7B–11B VLMs.',
    estimatedSpeedNotes: '~25–38 tok/s on 14B Q4; ~45–65 tok/s on Qwen3-30B-A3B Q4 (3B active).',
    verdict: 'Major bandwidth jump over base M-series; hits a remarkable laptop portability-to-speed ratio.',
  },
  {
    presetId: 'apple-m3-max-64gb',
    label: 'Apple M3 / M4 Max · 64 GB Unified',
    memoryBandwidthGBs: 400,
    typicalLoadWatts: 75,
    idleWatts: 7,
    acousticsAndThermals: 'Quiet-to-audible under sustained batch loads; desktop-class efficiency.',
    sweetSpotModels: '32B at Q8_0, 70B at Q4_K_M/IQ4_XS, and 30B MoE with 32K–64K context.',
    estimatedSpeedNotes: '~16–22 tok/s on 32B Q4; ~8–11 tok/s on 70B Q4; ~60+ tok/s on 30B-A3B MoE.',
    verdict: 'Effortlessly replaces a noisy dual-GPU box if you prioritize silence and 70B capacity on the go.',
  },
  {
    presetId: 'apple-m4-max-128gb',
    label: 'Apple M4 Max · 128 GB Unified',
    memoryBandwidthGBs: 546,
    typicalLoadWatts: 95,
    idleWatts: 8,
    acousticsAndThermals: 'Controlled fans on Mac Studio / MacBook Pro; far cooler than 400 W+ PCIe rigs.',
    sweetSpotModels: '70B Q8_0, 72B VLM Q6_K, and 235B MoE at Q3/IQ4.',
    estimatedSpeedNotes: '~18–26 tok/s on 32B Q8; ~11–14 tok/s on 70B Q4; ~16–22 tok/s on Qwen3-235B-A22B.',
    verdict: 'Premiere quiet desktop tier for huge models, long RAG contexts, and precision coding.',
  },
  {
    presetId: 'apple-m3-ultra-512gb',
    label: 'Mac Studio M3 Ultra · 512 GB Unified',
    memoryBandwidthGBs: 819,
    typicalLoadWatts: 185,
    idleWatts: 15,
    acousticsAndThermals: 'Remarkably quiet aluminum cube even during sustained frontier-model inference.',
    sweetSpotModels: 'DeepSeek-R1/V3 671B Q4_K_M, Qwen3-235B Q8_0, and full BF16 image/video models.',
    estimatedSpeedNotes: '~14–20 tok/s on DeepSeek-R1 671B Q4 (37B active); ~28–38 tok/s on 235B-A22B.',
    verdict: 'Unmatched power-per-GB capacity for running full frontier open-weights models offline in a room.',
  },
  {
    presetId: 'nvidia-rtx-3060-12gb',
    label: 'NVIDIA RTX 3060 · 12 GB VRAM',
    memoryBandwidthGBs: 360,
    typicalLoadWatts: 145,
    idleWatts: 14,
    acousticsAndThermals: 'Easy to keep quiet in standard ATX cases; modest heat output.',
    sweetSpotModels: '7B–14B Q4 LLMs, SDXL, Whisper, BGE-M3 + reranker stacks.',
    estimatedSpeedNotes: '~40–55 tok/s on 8B Q4; ~24–32 tok/s on 14B Q4; partial offload required for 32B.',
    verdict: 'Entry-level CUDA champion—cheapest reliable way to get 12 GB VRAM with full software compatibility.',
  },
  {
    presetId: 'nvidia-rtx-4060ti-16gb',
    label: 'NVIDIA RTX 4060 Ti / 4070 Ti Super · 16 GB',
    memoryBandwidthGBs: 504,
    typicalLoadWatts: 155,
    idleWatts: 12,
    acousticsAndThermals: 'Very efficient Ada silicon; stays cool and quiet in compact builds.',
    sweetSpotModels: '14B–24B Q4 LLMs, FLUX.1 (GGUF-Q4/FP8), and 11B–14B VLMs.',
    estimatedSpeedNotes: '~50–70 tok/s on 8B Q4; ~25–35 tok/s on 14B Q4; ~16–22 tok/s on 24B Q4.',
    verdict: 'Practical 16 GB mid-range tier with native FP8 support and strong image-generation speed.',
  },
  {
    presetId: 'nvidia-rtx-3090-24gb',
    label: 'NVIDIA RTX 3090 · 24 GB VRAM',
    memoryBandwidthGBs: 936,
    typicalLoadWatts: 300,
    idleWatts: 22,
    acousticsAndThermals: 'Warm memory junction temps on backplate; benefits from solid case airflow.',
    sweetSpotModels: '24B–32B Q4 LLMs, 30B MoE Q4/Q5, FLUX.1, and local LoRA training.',
    estimatedSpeedNotes: '~38–48 tok/s on 32B Q4; ~100+ tok/s on Qwen3-30B-A3B Q4.',
    verdict: 'Undisputed value-per-dollar used GPU—24 GB at nearly 1 TB/s unlocks serious self-hosting.',
  },
  {
    presetId: 'nvidia-rtx-4090-24gb',
    label: 'NVIDIA RTX 4090 · 24 GB VRAM',
    memoryBandwidthGBs: 1008,
    typicalLoadWatts: 340,
    idleWatts: 18,
    acousticsAndThermals: 'Large triple-slot coolers run surprisingly quiet; high peak thermal load in small rooms.',
    sweetSpotModels: '32B Q4 with generous context, native FP8 FLUX.1/Kontext, and Wan 2.1 video.',
    estimatedSpeedNotes: '~42–55 tok/s on 32B Q4; ~120+ tok/s on 30B-A3B MoE; ~3–8s per FLUX render.',
    verdict: 'Gold-standard single consumer GPU thanks to native FP8, fast prefill, and 1 TB/s bandwidth.',
  },
  {
    presetId: 'nvidia-rtx-5090-32gb',
    label: 'NVIDIA RTX 5090 · 32 GB VRAM',
    memoryBandwidthGBs: 1792,
    typicalLoadWatts: 480,
    idleWatts: 25,
    acousticsAndThermals: 'High PSU and chassis airflow requirements; substantial sustained heat output.',
    sweetSpotModels: '32B Q6/Q8/FP8 with massive context, 70B IQ3/Q3 tight, and fast video diffusion.',
    estimatedSpeedNotes: '~70–95 tok/s on 32B Q4; ~45–60 tok/s on 32B Q8/FP8.',
    verdict: 'Flagship single-card speed monster—32 GB GDDR7 removes the classic 24 GB ceiling.',
  },
  {
    presetId: 'nvidia-2x-3090-48gb',
    label: 'Dual NVIDIA RTX 3090 · 48 GB VRAM (2×24 GB)',
    memoryBandwidthGBs: 1650,
    typicalLoadWatts: 560,
    idleWatts: 44,
    acousticsAndThermals: 'Dedicated workstation/server tower recommended; ~600 W+ wall draw under heavy load.',
    sweetSpotModels: '70B Q4_K_M/AWQ, 72B VLM Q4, or concurrent 32B Q8 + audio stack.',
    estimatedSpeedNotes: '~25–36 tok/s on 70B Q4 with tensor-parallel vLLM or llama.cpp.',
    verdict: 'Classic homelab powerhouse—48 GB of fast VRAM for less than a single workstation card.',
  },
  {
    presetId: 'amd-rx-7900-xtx-24gb',
    label: 'AMD Radeon RX 7900 XTX · 24 GB (ROCm)',
    memoryBandwidthGBs: 960,
    typicalLoadWatts: 310,
    idleWatts: 20,
    acousticsAndThermals: 'Cool and quiet on AIB triple-fan models; solid Linux desktop behavior.',
    sweetSpotModels: '24B–32B Q4 LLMs and 30B MoE models via Vulkan/ROCm llama.cpp or Ollama.',
    estimatedSpeedNotes: '~34–46 tok/s on 32B Q4; ~95+ tok/s on 30B-A3B MoE (backend-dependent).',
    verdict: 'Strong new-retail 24 GB Linux option; expects slightly more setup tuning than CUDA for edge tools.',
  },
  {
    presetId: 'amd-strix-halo-128gb',
    label: 'AMD Ryzen AI Max+ 395 (Strix Halo) · 128 GB Unified',
    memoryBandwidthGBs: 256,
    typicalLoadWatts: 105,
    idleWatts: 10,
    acousticsAndThermals: 'Compact mini-PC footprint; quiet under typical interactive token generation.',
    sweetSpotModels: 'Large sparse MoE models (30B-A3B, 235B-A22B) and 70B Q4 on Linux ROCm/Vulkan.',
    estimatedSpeedNotes: '~32–48 tok/s on 30B-A3B Q4; ~5–8 tok/s on 70B Q4; ~10–14 tok/s on 235B-A22B.',
    verdict: 'Disruptive x86 mini-PC class—128 GB low-power unified memory at a fraction of Mac Studio pricing.',
  },
  {
    presetId: 'cpu-laptop-16gb',
    label: 'CPU-Only Laptop · 16 GB RAM',
    memoryBandwidthGBs: 45,
    typicalLoadWatts: 28,
    idleWatts: 5,
    acousticsAndThermals: 'Moderate fan spin during continuous generation; noticeably drains battery.',
    sweetSpotModels: '1.7B–4B Q4 edge LLMs, quantized Whisper turbo, Kokoro TTS, and embeddings.',
    estimatedSpeedNotes: '~8–15 tok/s on 3B–4B Q4; ~20–30 tok/s on 1.7B Q4.',
    verdict: 'Proof that zero-GPU machines can still handle offline summarization, notes, and voice tools.',
  },
];
