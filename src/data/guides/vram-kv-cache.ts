import type { GuideEntry } from '../../types/guide';

export const GUIDE_VRAM_KV_CACHE: GuideEntry = {
  slug: 'vram-kv-cache-math',
  title: 'VRAM & KV Cache Math: Fitting Models on Real Hardware',
  subtitle:
    'Exact formulas for weight size, GQA vs MLA KV-cache scaling, Flash Attention cache quantization, Apple Silicon wired-memory limits, and MoE active-vs-total parameter math.',
  category: 'Hardware & Math',
  readingTimeMin: 15,
  updatedDate: '2026-12',
  summary:
    'A worksheet-grade explanation of local inference memory: how to compute weight footprints from bits per weight, how KV cache scales with layers, KV heads, head dimension and context length for GQA and MLA architectures, how Flash Attention and Q8_0/Q4_0 cache quantization change the budget, how to raise the Apple Silicon wired-memory limit, and why MoE models need total-parameter memory but active-parameter bandwidth.',
  keyTakeaways: [
    'Weight size ≈ parameters × bits-per-weight ÷ 8; add 5–10% for embeddings/metadata plus 0.5–2 GB of compute buffers before adding KV cache.',
    'KV cache bytes = 2 × layers × KV heads × head_dim × bytes_per_value × context × batch. GQA cuts this by the head ratio, and DeepSeek’s MLA cuts it ~55× versus MHA.',
    'Q8_0 KV cache costs ~53% of BF16 and Q4_0 ~28%; both require Flash Attention in llama.cpp, and the V cache is more quantization-sensitive than K.',
    'Apple Silicon caps GPU-wired memory (roughly 75% of RAM on larger Macs, often less on 16 GB configs); `sysctl iogpu.wired_limit_mb` raises it, at the cost of OS headroom.',
    'MoE models need memory for all total parameters but only read active parameters per token — so a 30B-A3B fits like a 30B model but can generate like a 3B one.',
  ],
  sections: [
    {
      id: 'weight-size-formula',
      heading: 'The Exact Weight Size Formula',
      paragraphs: [
        'Every capacity plan starts with the weights. Because quantization specifies bits per weight (bpw), the decimal size in gigabytes is simply: `size_GB = params_B × bpw / 8`. Divide by 1.0737 to get GiB. For a 32.8B model at Q4_K_M (4.85 bpw) that is 32.8 × 4.85 ÷ 8 ≈ 19.9 GB (18.5 GiB). For 70.6B at Q4_K_M it is about 42.8 GB (39.9 GiB).',
        'Published file sizes run slightly above this formula because token embeddings, the output projection, normalization weights, and quantizer scales are stored at higher precision or add metadata. A practical correction is +3–5% for dense K-quants and +1–2% for pure transformer stacks; benchmarks like “70B Q4_K_M is 42.5 GB” already include this overhead.',
        'The full VRAM budget has four terms: weights, KV cache, compute/KV scratch buffers, and runtime context. Compute buffers grow with batch size and prompt length during prefill (often 0.5–1.5 GB for 8K context, 1–2 GB at 32K+), CUDA context adds roughly 0.3–0.8 GB on NVIDIA, and vision-language models add a separate `mmproj` (0.5–1.5 GB). Leave at least 0.5–1 GB of headroom on a GPU to avoid driver-level OOM surprises.',
        'For unified-memory machines (Apple Silicon, AMD Strix Halo, Grace), the same sum applies, but it is subtracted from one shared RAM pool alongside the OS and applications instead of dedicated VRAM.',
      ],
      bullets: [
        '`weights_GB = params_B × bpw / 8` (decimal GB); GiB = GB ÷ 1.0737.',
        'BF16 = 16 bpw; Q8_0 = 8.5 bpw; Q6_K = 6.56; Q5_K_M = 5.69; Q4_K_M = 4.85; IQ4_XS = 4.25.',
        '`total_needed ≈ weights × 1.05 + KV_cache + compute_buffer + runtime_overhead`.',
        'Prefill needs roughly 2× the KV capacity of steady-state decoding for very long prompts if the runtime does not chunk prefill; llama.cpp and vLLM chunk or stream to bound this.',
      ],
    },
    {
      id: 'kv-cache-gqa-mla',
      heading: 'KV Cache Scaling: GQA vs MHA vs MLA',
      paragraphs: [
        'During generation, every token attends to all previous tokens. To avoid recomputing keys and values, runtimes cache them. For standard multi-head attention (MHA), each layer stores one key and one value vector per attention head per token. With grouped-query attention (GQA), several query heads share one key/value head, shrinking the cache by the ratio of query heads to KV heads. Almost every modern open-weights model uses GQA.',
        'The exact per-token cache size for a standard (non-MLA) model is: `bytes_per_token = 2 × n_layers × n_kv_heads × head_dim × bytes_per_element`. Multiply by context length and batch size. `bytes_per_element` is 2 for FP16/BF16, ~1.0625 for Q8_0 (8.5 bits including scales), and ~0.5625 for Q4_0 (4.5 bits).',
        'DeepSeek V3/R1 uses Multi-head Latent Attention (MLA). Instead of caching per-head K and V, it caches a compressed latent `c_KV` of rank 512 plus a decoupled RoPE key of dimension 64 — 576 values per layer per token, shared across all 128 attention heads. That is the same formula with an “effective KV width” of 576 instead of `n_kv_heads × head_dim`. MLA’s cache is tiny per token but the model has 61 layers and 671B parameters, so weights dominate.',
        'Worked examples in BF16 show how much architecture matters: Qwen3-32B (64 layers, 8 KV heads, head_dim 128) uses 256 KiB per token, or 8 GiB at 32K context. Llama 3.3 70B (80 layers, 8 KV heads, 128) uses 320 KiB per token, or 10 GiB at 32K and 40 GiB at 128K. DeepSeek-R1 (61 layers, MLA width 576) uses only ~68.6 KiB per token — about 2.14 GiB at 32K context — roughly 55× smaller than an MHA-equivalent with 128 heads.',
      ],
      table: {
        caption: 'KV cache per token and at 32K context (BF16 vs Q8_0), single sequence',
        headers: ['Model', 'Architecture / KV shape', 'BF16 per token', '32K BF16', '32K Q8_0'],
        rows: [
          [
            'Qwen3-32B',
            '64 layers, 8 KV heads × 128',
            '256 KiB',
            '8.0 GiB',
            '4.25 GiB',
          ],
          [
            'Llama 3.3 70B',
            '80 layers, 8 KV heads × 128',
            '320 KiB',
            '10.0 GiB',
            '5.31 GiB',
          ],
          [
            'Qwen3-30B-A3B',
            '48 layers, 4 KV heads × 128',
            '96 KiB',
            '3.0 GiB',
            '1.59 GiB',
          ],
          [
            'Qwen3-235B-A22B',
            '94 layers, 4 KV heads × 128',
            '188 KiB',
            '5.88 GiB',
            '3.12 GiB',
          ],
          [
            'DeepSeek-R1 (671B)',
            '61 layers, MLA 512 + 64 RoPE',
            '~68.6 KiB',
            '2.14 GiB',
            '1.14 GiB',
          ],
          [
            'Gemma 3 27B',
            '62 layers, 16 KV heads × 128; 5/6 layers sliding-window 1024',
            '~496 KiB full; ~83 KiB effective long-ctx',
            '~2.6 GiB effective',
            '~1.4 GiB effective',
          ],
        ],
      },
      callout: {
        kind: 'note',
        title: 'Batch size multiplies everything',
        body: 'These numbers are for one sequence. Serving 8 concurrent users at 8K context on Qwen3-32B needs 8 × 8K × 256 KiB = 16 GiB of BF16 KV cache — often more than the weights after quantization. Size concurrency from the KV table, not from the model file.',
      },
    },
    {
      id: 'flash-attention-kv-quant',
      heading: 'Flash Attention and Q8_0 / Q4_0 KV Cache Quantization',
      paragraphs: [
        'Flash Attention is an IO-aware attention kernel that never materializes the full attention matrix in high-bandwidth memory. It cuts memory traffic and scratch-buffer usage, enables much longer contexts, and is a prerequisite for quantized KV caches in llama.cpp. In llama.cpp enable it with `-fa on` (older builds use `-fa`); in vLLM it is selected automatically for supported GPUs.',
        'Once KV cache is quantized, its cost scales almost linearly with bit width. Q8_0 uses 8.5 bits per value including per-block scales — about 53% of BF16 — and is generally indistinguishable in quality even at long context. Q4_0 uses 4.5 bits — about 28% of BF16 — but starts to show degradation beyond modest contexts, especially if applied to the value (V) cache.',
        'A widely used balanced configuration is K at Q8_0 and V at Q8_0, or K at Q4_0 and V at Q8_0 when memory is tight. The reason is that K errors affect attention logits uniformly, while V errors directly corrupt the weighted sum of values; empirically V is more sensitive. Avoid quantizing KV cache when the task requires precise needle-in-a-haystack recall or exact copying of long documents.',
        'In vLLM, KV cache quantization uses `--kv-cache-dtype fp8` (or `fp8_e5m2`) on supported GPUs and achieves a similar 50% reduction with FP8 scales. On Apple Silicon with MLX, KV cache precision is controlled in code through cache quantization in recent versions of mlx-lm.',
      ],
      table: {
        caption: 'KV cache sizes for Qwen3-32B at 32K context, by cache dtype',
        headers: ['KV dtype', 'Bits/element', 'Per token', '32K cache', 'Quality notes'],
        rows: [
          ['BF16 / FP16', '16', '256 KiB', '8.00 GiB', 'Reference; best for long-context precision'],
          ['FP8 (vLLM)', '8 (plus scales)', '~128 KiB', '~4.0 GiB', 'Excellent; Hopper/Ada/Blackwell'],
          ['Q8_0 (llama.cpp)', '8.5', '136 KiB', '4.25 GiB', 'Near-lossless; recommended default'],
          ['Q4_0 K + Q8_0 V', '~6.5 blended', '~104 KiB', '~3.25 GiB', 'Good compromise for ≤16 GB cards'],
          ['Q4_0 (both)', '4.5', '72 KiB', '2.25 GiB', 'Noticeable degradation on hard recall at long context'],
        ],
      },
      codeBlock: {
        label: 'llama-server with Flash Attention and quantized KV cache',
        language: 'bash',
        code: `# Q8_0 K and V cache, Flash Attention on, 32K context, all layers on GPU
llama-server \\
  -m ~/models/Qwen3-32B-Q4_K_M.gguf \\
  -ngl 99 \\
  -c 32768 \\
  -fa on \\
  --cache-type-k q8_0 \\
  --cache-type-v q8_0 \\
  --host 0.0.0.0 --port 8080

# Memory-tight build: Q4_0 K cache, Q8_0 V cache
llama-server -m ~/models/Qwen3-32B-Q4_K_M.gguf -ngl 99 -c 32768 -fa on \\
  --cache-type-k q4_0 --cache-type-v q8_0

# vLLM equivalent: FP8 KV cache, max model length and GPU memory utilization
vllm serve Qwen/Qwen3-32B-FP8 \\
  --kv-cache-dtype fp8 \\
  --max-model-len 32768 \\
  --gpu-memory-utilization 0.90`,
      },
    },
    {
      id: 'apple-silicon-wired-memory',
      heading: 'Apple Silicon and the 75% Wired-Memory Limit',
      paragraphs: [
        'Apple Silicon uses unified memory: the CPU and GPU share the same physical RAM. macOS reserves a portion of that RAM for non-GPU use and limits how much the GPU may wire (pin) for Metal allocations. By default `iogpu.wired_limit_mb` is 0, which means “use the system default” — roughly 75% of physical memory on 32 GB and larger machines, and a smaller fraction (about two-thirds) on 16 GB configurations. A 16 GB Mac will therefore refuse to load a 13 GB model plus a 4 GB cache even though Activity Monitor reports several GB “free.”',
        'You can raise the cap with `sysctl`. Values are in megabytes. For a 64 GB Mac, setting 57344 (56 GiB) leaves 8 GiB for macOS and apps; 49152 (48 GiB) is a safer default for heavy multitasking. On a 32 GB Mac, 24576 (24 GiB) is the usual maximum sane setting. Going above roughly 90% risks the OS swapping aggressively, freezing the UI, or killing the process; macOS does not let you set an arbitrary 100%, and a reboot resets the value because it is not persistent across reboots without a LaunchDaemon.',
        'Also remember LLM runtimes allocate their own compute buffers and Metal pipelines, and Ollama has its own scheduling heuristics that may refuse or offload layers if it thinks memory is short. When raising the wired limit, also bound context explicitly (`-c`, `num_ctx`, `--max-model-len`) rather than relying on defaults — a 32K default context can silently consume 8 GiB of KV cache on a 32B model.',
      ],
      codeBlock: {
        label: 'Inspect and raise the macOS GPU wired-memory limit',
        language: 'bash',
        code: `# Show current limit (0 means macOS default, typically ~75% of RAM on 32GB+)
sysctl iogpu.wired_limit_mb

# Read total RAM on Apple Silicon (in bytes); 68719476736 = 64 GiB
sysctl hw.memsize

# Example: allow the GPU to wire up to 56 GiB on a 64 GB Mac
sudo sysctl -w iogpu.wired_limit_mb=57344

# Example: 24 GiB cap on a 32 GB Mac
sudo sysctl -w iogpu.wired_limit_mb=24576

# Verify and then run llama.cpp with an explicit bounded context
sysctl iogpu.wired_limit_mb
llama-server -m ~/models/Qwen3-32B-Q4_K_M.gguf -ngl 99 -c 16384 -fa on \\
  --cache-type-k q8_0 --cache-type-v q8_0`,
      },
      callout: {
        kind: 'warning',
        title: 'Keep 6–10 GB unwired on Apple Silicon',
        body: 'Setting the wired limit too close to total RAM starves the OS and browser. If macOS starts swapping or the UI stutters, lower the value by 4–8 GB, reduce context length, or switch to a smaller quant. The setting resets on reboot unless you install a LaunchDaemon.',
      },
    },
    {
      id: 'moe-memory-bandwidth',
      heading: 'MoE Math: Total Params for Memory, Active Params for Speed',
      paragraphs: [
        'Mixture-of-Experts models decouple two numbers that were identical for dense transformers. Total parameters determine how much memory the weights need, because every expert must be stored. Active parameters (per token) determine how many weight bytes are read per generated token, and therefore roughly the token rate. A router selects a small subset of experts for each token, so each token touches only the active portion.',
        'For Qwen3-30B-A3B, 30.5B total parameters at Q4_K_M (~18.5 GB) fit in 24 GB VRAM with room for a short context, but each token activates only ~3.3B parameters — roughly 2 GB of weight reads. On an RTX 4090 (about 1 TB/s peak GDDR6X, ~650–750 GB/s effective) that makes MoE generation bandwidth-cheap and often 3–5× faster than a dense 32B at the same size. The flip side: prompt processing (prefill) still touches many experts across all tokens in a batch, so time-to-first-token is closer to a dense model.',
        'For DeepSeek-R1 (671B total, 37B active), Q4_K_M is around 400 GB on disk. It needs a machine with ≥512 GB RAM (or a large multi-GPU rig), yet per-token reads are ~37B × 4.65 ÷ 8 ≈ 21.5 GB. Dual-channel DDR5 delivers maybe 60–80 GB/s in practice, implying an optimistic ceiling of 3–4 tokens/s before overhead. That is the MoE deal: enormous memory, modest bandwidth, usable speed if you can afford the RAM.',
        'Serving frameworks exploit this by keeping attention and shared layers on GPU and streaming experts from CPU RAM or NVMe. llama.cpp exposes this with expert offload flags (`-ot`, `--n-cpu-moe`, `--cpu-moe`), covered in the multi-GPU and offloading guide. The math for planning is: storage = total_params × bpw/8; per-token bandwidth ≈ active_params × bpw/8; expected tokens/s ≈ effective_bandwidth ÷ (per-token bytes × overhead factor ~1.2–1.5).',
      ],
      table: {
        caption: 'Dense vs MoE planning numbers (Q4-class quantization, approximate)',
        headers: ['Model', 'Total / active', 'Q4 weights', 'Bytes read per token', 'Fit / speed intuition'],
        rows: [
          ['Qwen3-32B (dense)', '32.8B / 32.8B', '~20 GB', '~20 GB', '24 GB GPU; memory-bandwidth bound at ~30–50 tok/s'],
          ['Qwen3-30B-A3B (MoE)', '30.5B / 3.3B', '~18.5 GB', '~2.0–2.5 GB', '24 GB GPU; 100+ tok/s decode, prefill still 30B-class'],
          ['Qwen3-235B-A22B (MoE)', '235B / 22B', '~142 GB', '~13–15 GB', 'Needs RAM/CPU offload or 6–8×24 GB GPUs; ~5–15 tok/s hybrid'],
          ['gpt-oss-20b (MoE)', '21B / 3.6B', '~12 GB (MXFP4)', '~2.4 GB', '16 GB GPU/laptop-friendly; fast decode'],
          ['DeepSeek-R1 (MoE)', '671B / 37B', '~400 GB', '~21.5 GB', '≥512 GB RAM; ~2–4 tok/s on DDR5 workstations'],
        ],
      },
    },
    {
      id: 'capacity-worksheet',
      heading: 'A Copy-Paste Capacity Worksheet',
      paragraphs: [
        'Use the calculator below before buying memory upgrades or changing quantization. Enter the model’s total and active parameter counts, its bits per weight, the architecture’s KV dimensions, and your target context and concurrency. It prints weight size, KV cache per sequence and total, and a recommended minimum memory footprint with 1.5 GB of runtime and compute overhead.',
        'Treat the result as a lower bound. Add 1–2 GB for long-prompt prefill on 32K contexts, add ~1 GB for a vision projector if the model is multimodal, and add 1–2 GB of free headroom on dedicated GPUs so the driver never spills into shared memory.',
      ],
      codeBlock: {
        label: 'Python: estimate weights and KV cache for any model',
        language: 'python',
        code: `def vram_worksheet(
    name, total_params_b, active_params_b, bpw,
    layers, kv_heads, head_dim, ctx=32768, batch=1,
    kv_bits=16.0, mla_width=None,
):
    weights_gb = total_params_b * bpw / 8 * 1.05
    bytes_per_elem = kv_bits / 8
    if mla_width is not None:
        kv_per_token = layers * mla_width * bytes_per_elem
    else:
        kv_per_token = 2 * layers * kv_heads * head_dim * bytes_per_elem
    kv_total_gb = kv_per_token * ctx * batch / (1024 ** 3)
    overhead_gb = 1.5
    total = weights_gb + kv_total_gb + overhead_gb
    print(f"{name}: weights={weights_gb:.1f} GB, "
          f"KV/token={kv_per_token/1024:.1f} KiB, "
          f"KV total={kv_total_gb:.2f} GB, "
          f"min total={total:.1f} GB")
    decode_gb = active_params_b * bpw / 8
    print(f"  approx bytes read/token={decode_gb:.1f} GB "
          f"(bandwidth bound, before overhead)")

# Qwen3-32B, Q4_K_M, 32K context, BF16 KV
vram_worksheet("Qwen3-32B Q4_K_M", 32.8, 32.8, 4.85, 64, 8, 128)
# Same model with Q8_0 KV
vram_worksheet("Qwen3-32B Q4_K_M + Q8 KV", 32.8, 32.8, 4.85, 64, 8, 128, kv_bits=8.5)
# DeepSeek-R1 with MLA, Q8_0 KV, 32K context
vram_worksheet("DeepSeek-R1 Q4_K_M", 671.0, 37.0, 4.65, 61, 0, 0,
               kv_bits=8.5, mla_width=576)`,
      },
      callout: {
        kind: 'tip',
        title: 'Rule of thumb for context on a 24 GB GPU',
        body: 'A 32B Q4_K_M model leaves roughly 3–4 GB for everything else on a 24 GB card. With Q8_0 KV that is about 24K tokens of usable context, so set `-c 16384` or `-c 24576` explicitly rather than letting a runtime default to 32K or 128K and OOM.',
      },
    },
  ],
  relatedModelSlugs: [
    'qwen3-32b',
    'llama-3-3-70b',
    'qwen3-30b-a3b',
    'qwen3-235b-a22b',
    'deepseek-r1-671b',
    'deepseek-v3-0324',
    'gemma-3-27b',
    'gpt-oss-20b',
    'qwen3-8b',
  ],
  relatedGuideSlugs: [
    'quantization-explained',
    'choosing-a-runtime',
    'multi-gpu-and-offloading',
  ],
};
