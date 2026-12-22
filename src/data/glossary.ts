export type GlossaryCategory =
  | 'Quantization & Formats'
  | 'Architecture'
  | 'Memory & Performance'
  | 'Runtimes & Serving'
  | 'Image, Audio & RAG';

export interface GlossaryEntry {
  slug: string;
  term: string;
  category: GlossaryCategory;
  shortDef: string;
  explanation: string;
  relatedGuideSlug?: string;
  relatedModelSlugs: string[];
}

export const GLOSSARY_ENTRIES: GlossaryEntry[] = [
  {
    slug: 'gguf',
    term: 'GGUF',
    category: 'Quantization & Formats',
    shortDef:
      'Self-contained single-file binary format created by llama.cpp for storing quantized weights, tokenizer data, and metadata together.',
    explanation:
      'GGUF (GPT-Generated Unified Format) replaced the older GGML format by embedding everything a runtime needs—architecture hyperparameters, chat template, tokenizer vocabulary, and tensor types—inside one file. It supports memory mapping (mmap) for fast startup, partial GPU/CPU layer offloading, and dozens of mixed-precision quantization recipes such as Q4_K_M and IQ4_XS. Ollama, llama.cpp, and LM Studio all consume GGUF weights natively.',
    relatedGuideSlug: 'quantization-explained',
    relatedModelSlugs: ['qwen3-8b', 'llama-3-3-70b', 'qwen2-5-coder-32b'],
  },
  {
    slug: 'quantization',
    term: 'Quantization',
    category: 'Quantization & Formats',
    shortDef:
      'Compressing neural network weights from 16-bit floats down to 8-, 6-, 4-, or 3-bit representations to slash VRAM usage and boost memory-bound decode speed.',
    explanation:
      'Autoregressive token generation is usually bottlenecked by memory bandwidth—reading every active weight once per generated token. Cutting weights from BF16 (16 bits) to Q4_K_M (~4.85 bits) shrinks memory footprints by more than 3× and speeds up single-user generation proportionally, while modern schemes preserve almost all practical quality. Because compression introduces slight rounding noise, sensitive layers (embeddings, attention outputs) are commonly kept at higher bit widths.',
    relatedGuideSlug: 'quantization-explained',
    relatedModelSlugs: ['qwen3-32b', 'gemma-3-27b', 'deepseek-r1-distill-qwen-32b'],
  },
  {
    slug: 'imatrix',
    term: 'imatrix (Importance Matrix)',
    category: 'Quantization & Formats',
    shortDef:
      'A calibration table measuring which model weights matter most during inference, allowing aggressive 2- to 4-bit GGUF quantizations to retain far more accuracy.',
    explanation:
      'Not all parameters contribute equally to predictions. An importance matrix is collected by running a representative calibration corpus (diverse prose, code, and math) through the full-precision model and recording activation magnitudes per weight channel. When creating IQ4_XS, Q3_K_M, or Q2_K GGUFs, the quantizer allocates precision error away from high-importance weights—dramatically cutting perplexity loss compared to naive rounding.',
    relatedGuideSlug: 'quantization-explained',
    relatedModelSlugs: ['deepseek-r1-671b', 'qwen3-235b-a22b', 'llama-3-3-70b'],
  },
  {
    slug: 'kv-cache',
    term: 'KV Cache',
    category: 'Memory & Performance',
    shortDef:
      'Working memory storing previously computed attention Keys and Values so the model does not re-process the entire prompt for every newly generated token.',
    explanation:
      'Without a KV cache, generating token N would require recomputing attention projections over tokens 1 through N−1 on every step. Caching those tensors makes generation linear per step, but VRAM usage grows directly with context length, batch size, and layer count. Techniques like Grouped-Query Attention (GQA), Multi-head Latent Attention (MLA), and q8_0/q4_0 KV cache quantization exist specifically to keep long-context caching affordable on local GPUs.',
    relatedGuideSlug: 'vram-kv-cache-math',
    relatedModelSlugs: ['qwen3-32b', 'llama-4-scout', 'gemma-3-12b'],
  },
  {
    slug: 'gqa',
    term: 'GQA (Grouped-Query Attention)',
    category: 'Architecture',
    shortDef:
      'An attention variant where multiple query heads share a smaller set of key/value heads, shrinking KV cache memory with minimal quality impact.',
    explanation:
      'Standard Multi-Head Attention stores a unique key and value vector for every query head, creating huge KV caches at 32K–128K context lengths. Multi-Query Attention shares a single KV head across all queries (tiny cache, slight quality loss). GQA sits cleanly in the middle—for example, 32 query heads sharing 4 or 8 KV heads—cutting KV cache memory by 4× to 8× while preserving instruction-following and reasoning fidelity.',
    relatedGuideSlug: 'vram-kv-cache-math',
    relatedModelSlugs: ['llama-3-3-70b', 'qwen3-32b', 'mistral-small-3-1-24b'],
  },
  {
    slug: 'mla',
    term: 'MLA (Multi-head Latent Attention)',
    category: 'Architecture',
    shortDef:
      'DeepSeek attention mechanism that compresses keys and values into a low-rank latent vector, dramatically reducing KV cache size at long contexts.',
    explanation:
      'Instead of storing full key and value matrices per token, Multi-head Latent Attention projects them down into a much smaller shared latent representation and reconstructs heads on the fly during attention. Popularized by DeepSeek-V2, V3, and R1, MLA lets massive models serve very long context windows using a fraction of the KV cache memory required by comparable GQA transformers.',
    relatedGuideSlug: 'vram-kv-cache-math',
    relatedModelSlugs: ['deepseek-v3-0324', 'deepseek-r1-671b', 'deepseek-coder-v2-lite'],
  },
  {
    slug: 'moe',
    term: 'MoE (Mixture of Experts)',
    category: 'Architecture',
    shortDef:
      'A sparse architecture where a router sends each token through only a tiny subset of expert sub-networks, giving large-model knowledge at small-model speed.',
    explanation:
      'In a dense 32B model, every token passes through all 32 billion parameters. In a sparse MoE like Qwen3-30B-A3B, all ~30B parameters must still live in RAM/VRAM, yet only ~3B parameters fire per token. That decouples memory capacity from decode latency: MoE models run extraordinarily fast on laptops, CPUs, and bandwidth-limited unified memory machines, making them a favorite for local coding agents and chat.',
    relatedGuideSlug: 'vram-kv-cache-math',
    relatedModelSlugs: ['qwen3-30b-a3b', 'qwen3-coder-30b-a3b', 'qwen3-235b-a22b'],
  },
  {
    slug: 'flash-attention',
    term: 'Flash Attention',
    category: 'Memory & Performance',
    shortDef:
      'An IO-aware attention kernel that tiles computation inside fast GPU SRAM instead of writing full attention matrices to slower VRAM.',
    explanation:
      'Naive attention materializes a quadratic (sequence² ) matrix in GPU memory, causing steep slowdowns and out-of-memory spikes at long context lengths. Flash Attention fuses the softmax and matrix multiplies in small on-chip SRAM blocks so peak memory stays linear in sequence length while accelerating prompt ingestion dramatically. In llama.cpp (`-fa`) and Ollama (`OLLAMA_FLASH_ATTENTION=1`), enabling it is also required for quantized KV caches.',
    relatedGuideSlug: 'vram-kv-cache-math',
    relatedModelSlugs: ['qwen3-32b', 'qwen2-5-coder-32b', 'gemma-3-27b'],
  },
  {
    slug: 'speculative-decoding',
    term: 'Speculative Decoding',
    category: 'Memory & Performance',
    shortDef:
      'Using a tiny fast draft model to propose several tokens ahead and verifying them in a single parallel pass with the large target model.',
    explanation:
      'Because reading weights dominates single-user LLM decoding, verifying 4–8 candidate tokens in one forward pass costs nearly the same as generating 1 token. When the draft model (for instance, Qwen3-1.7B drafting for Qwen3-32B, or a Multi-Token Prediction head) predicts predictable tokens like boilerplate code, speculative decoding yields mathematically identical outputs at 1.5×–3× higher throughput.',
    relatedGuideSlug: 'choosing-a-runtime',
    relatedModelSlugs: ['qwen3-1-7b', 'qwen3-32b', 'qwen2-5-coder-7b'],
  },
  {
    slug: 'tensor-parallelism',
    term: 'Tensor Parallelism',
    category: 'Runtimes & Serving',
    shortDef:
      'Splitting each transformer layer across multiple GPUs so they compute every token together, pooling VRAM and multiplying memory bandwidth.',
    explanation:
      'Unlike pipeline parallelism (where GPU 0 finishes half the layers before handing off to GPU 1), tensor parallelism shards matrix multiplications horizontally across GPUs—such as dual RTX 3090s running `vllm serve --tensor-parallel-size 2`. Both cards stay active simultaneously, cutting latency for large 70B+ models and high-concurrency servers, though it requires fast PCIe or NVLink interconnects to keep synchronization overhead low.',
    relatedGuideSlug: 'multi-gpu-and-offloading',
    relatedModelSlugs: ['llama-3-3-70b', 'qwen2-5-vl-72b', 'deepseek-r1-distill-qwen-32b'],
  },
  {
    slug: 'layer-offloading',
    term: 'Layer Offloading',
    category: 'Memory & Performance',
    shortDef:
      'Placing as many transformer layers as fit inside fast GPU VRAM and spilling the remaining layers into slower CPU system RAM.',
    explanation:
      'When a model exceeds your dedicated VRAM (for example, a 20 GB Q4 model on a 12 GB RTX 3060), runtimes like llama.cpp let you set `-ngl` (number of GPU layers) to split the workload. You avoid out-of-memory crashes and keep larger models usable locally, though decode speed falls sharply as soon as even a handful of layers move over the PCIe bus to DDR4/DDR5 memory. Sparse MoE models tolerate partial offloading far better than dense models.',
    relatedGuideSlug: 'multi-gpu-and-offloading',
    relatedModelSlugs: ['qwen3-30b-a3b', 'deepseek-r1-671b', 'llama-3-3-70b'],
  },
  {
    slug: 'unified-memory',
    term: 'Unified Memory',
    category: 'Memory & Performance',
    shortDef:
      'Hardware architecture where the CPU and GPU share a single high-bandwidth memory pool, eliminating discrete VRAM limits and PCIe copies.',
    explanation:
      'Found on Apple Silicon (M1–M4 Max/Ultra) and AMD Strix Halo APUs, unified memory lets laptops and compact desktops load 32B, 70B, or even 671B quantized models that no single consumer PCIe card can hold. The trade-off is raw peak bandwidth: an M4 Pro or Max is much quieter and far larger in capacity than an RTX 4090, while a discrete GPU typically wins on prompt processing and raw dense-model tok/s when weights fit inside 24–32 GB VRAM.',
    relatedGuideSlug: 'multi-gpu-and-offloading',
    relatedModelSlugs: ['qwen3-235b-a22b', 'llama-3-3-70b', 'deepseek-v3-0324'],
  },
  {
    slug: 'mlx',
    term: 'MLX',
    category: 'Runtimes & Serving',
    shortDef:
      'Apple’s open-source array framework built specifically for Apple Silicon unified memory, delivering fast native Metal inference and fine-tuning.',
    explanation:
      'MLX avoids redundant host-to-device memory copies by keeping arrays in shared unified memory and compiling fused Metal kernels lazily. With `mlx-lm` and pre-quantized `mlx-community` 4-bit/8-bit repositories, Mac users routinely observe noticeably higher decode speeds and smoother prompt evaluation than generic backends, plus a built-in OpenAI-compatible server (`mlx_lm.server`).',
    relatedGuideSlug: 'choosing-a-runtime',
    relatedModelSlugs: ['qwen3-8b', 'qwen3-coder-30b-a3b', 'llama-3-3-70b'],
  },
  {
    slug: 'paged-attention',
    term: 'PagedAttention',
    category: 'Runtimes & Serving',
    shortDef:
      'Memory manager in vLLM that splits KV cache allocations into fixed-size non-contiguous blocks, similar to virtual memory paging in an OS.',
    explanation:
      'Traditional LLM servers pre-allocated huge contiguous VRAM slabs for every request’s maximum possible sequence length, wasting 60–80% of KV memory to fragmentation. PagedAttention allocates small blocks on demand as tokens arrive and allows shared prompt prefixes to point to the same physical blocks—letting vLLM serve far higher concurrent batch sizes on a fixed GPU budget.',
    relatedGuideSlug: 'choosing-a-runtime',
    relatedModelSlugs: ['llama-3-3-70b', 'qwen3-30b-a3b', 'deepseek-r1-distill-qwen-32b'],
  },
  {
    slug: 'radix-attention',
    term: 'RadixAttention',
    category: 'Runtimes & Serving',
    shortDef:
      'SGLang’s automatic prefix-caching technique that stores reusable KV cache blocks inside a radix tree across requests and conversation turns.',
    explanation:
      'In multi-turn chat, agent loops, or RAG pipelines where hundreds of requests share the same system prompt, tool schemas, or document context, recomputing prefill wastes time. RadixAttention keeps recently used KV blocks in an LRU-managed tree so any matching prefix is instantly reused with zero extra compute—making SGLang exceptionally responsive for structured JSON and tool-calling agents.',
    relatedGuideSlug: 'choosing-a-runtime',
    relatedModelSlugs: ['qwen3-coder-30b-a3b', 'devstral-small-24b', 'deepseek-r1-distill-qwen-32b'],
  },
  {
    slug: 'dit',
    term: 'DiT (Diffusion Transformer)',
    category: 'Image, Audio & RAG',
    shortDef:
      'Image and video generation architecture that replaces the classic convolutional U-Net denoiser with a scalable Transformer backbone.',
    explanation:
      'Earlier models like SDXL relied on convolutional U-Nets to iteratively remove noise from latent grids. Modern open-weights generators—including FLUX.1, SD 3.5, Wan 2.1, and HunyuanVideo—process latent image/video patches with full self-attention inside a Diffusion Transformer (often paired with flow matching). DiTs scale far more predictably, follow complex prompts and text typography accurately, and benefit heavily from FP8 and GGUF quantization locally.',
    relatedGuideSlug: 'choosing-a-runtime',
    relatedModelSlugs: ['flux-1-dev', 'sd-3-5-large', 'wan-2-1-14b'],
  },
  {
    slug: 'lora',
    term: 'LoRA (Low-Rank Adaptation)',
    category: 'Image, Audio & RAG',
    shortDef:
      'Lightweight fine-tuning adapter that stores small low-rank matrix updates alongside frozen base weights, typically just tens of megabytes.',
    explanation:
      'Full fine-tuning requires optimizing billions of parameters and massive VRAM. LoRA freezes the original model and trains tiny rank-decomposed adapter matrices injected into attention or linear layers. In self-hosting, LoRAs let you hot-swap artistic styles, character likenesses, or domain-specific coding behaviors on top of a single base checkpoint—saving huge amounts of disk space and enabling consumer-GPU training via QLoRA.',
    relatedGuideSlug: 'quantization-explained',
    relatedModelSlugs: ['flux-1-dev', 'sdxl-1-0', 'qwen2-5-coder-14b'],
  },
  {
    slug: 'fim',
    term: 'FIM (Fill-in-the-Middle)',
    category: 'Architecture',
    shortDef:
      'Training objective where a coding model sees both the code before and after the cursor and predicts only the missing span in between.',
    explanation:
      'Standard left-to-right chat models only see preceding context when completing code, making inline IDE autocomplete awkward. Models trained with FIM wrap the surrounding buffer in special prefix, suffix, and middle tokens so editors like Continue or Zed can trigger ultra-fast inline completions right in the middle of an existing function or file.',
    relatedGuideSlug: 'local-coding-agents',
    relatedModelSlugs: ['qwen2-5-coder-7b', 'qwen2-5-coder-32b', 'codestral-22b'],
  },
  {
    slug: 'matryoshka-embeddings',
    term: 'Matryoshka Embeddings',
    category: 'Image, Audio & RAG',
    shortDef:
      'Embedding vectors trained so their leading dimensions remain useful on their own, letting you truncate vector size to save storage and RAM.',
    explanation:
      'Like nested Russian dolls, a Matryoshka-trained 1024- or 4096-dimensional embedding encodes the most important semantic signal in the earliest dimensions. You can slice a vector down to 256 or 512 floats in your local vector database—slashing disk index size and search latency by 4× to 8×—while preserving almost all retrieval accuracy without re-embedding your entire corpus.',
    relatedGuideSlug: 'local-rag-and-privacy',
    relatedModelSlugs: ['nomic-embed-text-v1-5', 'qwen3-embedding-8b', 'qwen3-embedding-0-6b'],
  },
  {
    slug: 'context-length-rope',
    term: 'Context Length / RoPE',
    category: 'Architecture',
    shortDef:
      'Maximum number of prompt + output tokens a model can attend to at once, powered by Rotary Position Embeddings (RoPE) that encode relative distance.',
    explanation:
      'Every model advertises a training context ceiling (e.g., 32K or 128K tokens), but running at full length consumes far more KV cache VRAM than weights alone. RoPE rotates query and key vectors by token-position angles so the model tracks relative spacing cleanly and can be extended via scaling methods like YaRN. Most self-hosters set a practical runtime cap (8K–32K) to balance memory and speed.',
    relatedGuideSlug: 'vram-kv-cache-math',
    relatedModelSlugs: ['llama-4-scout', 'qwen3-32b', 'mistral-small-3-1-24b'],
  },
  {
    slug: 'fp8',
    term: 'FP8',
    category: 'Quantization & Formats',
    shortDef:
      '8-bit floating-point format offering nearly full BF16 quality at half the memory footprint, with native hardware acceleration on modern GPUs.',
    explanation:
      'Unlike integer quantization (INT8), FP8 keeps a small exponent and mantissa (typically E4M3 for weights and activations), handling outlier values gracefully with almost no quality drop. NVIDIA Ada Lovelace (RTX 4090), Blackwell (RTX 5090), and Hopper (H100) GPUs execute FP8 tensor math natively in hardware, making it the go-to precision for both vLLM serving and FLUX/video generation inside 24–32 GB VRAM.',
    relatedGuideSlug: 'quantization-explained',
    relatedModelSlugs: ['flux-1-dev', 'deepseek-v3-0324', 'qwen3-32b'],
  },
  {
    slug: 'awq',
    term: 'AWQ (Activation-aware Weight Quantization)',
    category: 'Quantization & Formats',
    shortDef:
      '4-bit GPU quantization method that protects the tiny fraction of weights carrying the largest activations, popular for fast vLLM serving.',
    explanation:
      'AWQ observes that roughly 1% of weight channels produce outsized activations and disproportionately control model quality. Instead of rounding blindly, it scales those salient channels up before 4-bit integer quantization and rescales back at inference time—yielding sharp 4-bit accuracy and blazing fused CUDA kernels in vLLM and SGLang with minimal calibration overhead.',
    relatedGuideSlug: 'quantization-explained',
    relatedModelSlugs: ['llama-3-3-70b', 'qwen2-5-coder-32b', 'qwq-32b'],
  },
  {
    slug: 'prefill-vs-decode',
    term: 'Prefill vs. Decode',
    category: 'Memory & Performance',
    shortDef:
      'The two distinct phases of LLM inference: parallel compute-bound prompt ingestion (prefill) followed by sequential memory-bound token generation (decode).',
    explanation:
      'Prefill processes your entire prompt in one batched matrix multiply, determining Time to First Token (TTFT) and favoring raw GPU compute (FLOPS). Decode generates one token at a time, reading the full active weight set from memory per token, so tokens-per-second (tok/s) tracks memory bandwidth closely. This split explains why high-VRAM Macs decode smoothly yet feel slower than RTX cards when ingesting huge 32K codebases.',
    relatedGuideSlug: 'vram-kv-cache-math',
    relatedModelSlugs: ['qwen3-30b-a3b', 'qwen2-5-coder-32b', 'phi-4-reasoning-plus'],
  },
  {
    slug: 'reranker',
    term: 'Cross-Encoder Reranker',
    category: 'Image, Audio & RAG',
    shortDef:
      'A second-stage retrieval model that reads each query and candidate chunk together to produce much sharper relevance scores than vector similarity alone.',
    explanation:
      'Bi-encoder embeddings compress a document into a single fixed vector in advance—great for searching millions of chunks in milliseconds, yet prone to subtle keyword or negation misses. A cross-encoder reranker inspects the top 20–50 candidates jointly with the user’s question via full cross-attention and re-orders the best 5–8 chunks for the LLM, dramatically lifting grounded RAG accuracy on modest GPUs.',
    relatedGuideSlug: 'local-rag-and-privacy',
    relatedModelSlugs: ['bge-reranker-v2-m3', 'bge-m3', 'gemma-3-12b'],
  },
];
