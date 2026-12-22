import type { GuideEntry } from '../../types/guide';

export const GUIDE_MULTI_GPU: GuideEntry = {
  slug: 'multi-gpu-and-offloading',
  title: 'Multi-GPU & Offloading: Tensor Parallelism, Layer Split, PCIe Realities & Hybrid MoE',
  subtitle:
    'How to combine two or more GPUs — or GPUs plus system RAM — without wasting money on interconnect, power, and thermals.',
  category: 'Hardware & Math',
  readingTimeMin: 16,
  updatedDate: '2026-12',
  summary:
    'A practical engineering guide to running large open-weights models across multiple GPUs and CPU memory: tensor parallelism in vLLM/SGLang versus pipeline/layer split in llama.cpp, the real bandwidth limits of PCIe x16/x8/risers and NVLink, hybrid GPU+CPU expert offloading for MoE models such as Qwen3-235B-A22B and DeepSeek-R1, and power, cooling, and slot layout guidance for dual RTX 3090/4090 homelabs.',
  keyTakeaways: [
    'Tensor parallelism splits every layer across GPUs and all-reduces activations per layer: it scales throughput well with NVLink or wide PCIe, but single-stream decode gains over PCIe are modest (roughly 1.3–1.7×) and collapse on x4 risers or without proper P2P.',
    'llama.cpp layer split (`--split-mode layer`) moves only hidden states between GPUs, making it efficient for single-user inference over ordinary PCIe x8/x16 links; `--split-mode row` is closer to TP and only worth it with NVLink.',
    'PCIe 4.0 x8 (~16 GB/s) is workable for TP; x4 risers (~4–8 GB/s) are not. RTX 3090 pairs support NVLink (no bridge = no link), while RTX 4090 has no NVLink at all.',
    'MoE hybrid offload keeps attention and shared layers on GPU and places expert tensors in CPU RAM (`--n-cpu-moe`, `-ot`, `--cpu-moe`): memory is set by total parameters, per-token speed by active parameters and RAM bandwidth.',
    'Dual 3090/4090 rigs need a 1000–1600 W ATX 3.x PSU, real slot spacing or risers, and airflow over backplate-adjacent memory; plan 350 W (3090) or 450 W (4090) per card plus 100–200 W system overhead.',
  ],
  sections: [
    {
      id: 'why-multi-gpu',
      heading: 'When Multiple GPUs Actually Help',
      paragraphs: [
        'Multi-GPU only makes sense for one of three reasons: the model does not fit on one card, you need more total VRAM for long context and KV cache, or you need higher throughput than one card can deliver. If a quantized model fits comfortably on one GPU, a second GPU is usually better spent on a different model or left in the budget — splitting a small model adds communication overhead for little benefit.',
        'There are two fundamentally different ways to use multiple GPUs, and they optimize for different things. Tensor parallelism (TP) shards each layer’s weights across GPUs and computes each layer cooperatively, communicating after every attention and MLP block. Pipeline/layer parallelism puts entire layers on different GPUs and passes only the hidden state at layer boundaries. vLLM and SGLang provide TP (and pipeline parallelism); llama.cpp provides layer/row split and tensor overrides.',
        'A third, increasingly important approach is heterogeneous offloading: keep the GPU-resident parts of a Mixture-of-Experts model on GPU and park the massive expert bank in CPU RAM or NVMe. This lets a 24 GB GPU plus 128–512 GB of RAM run models that would otherwise require eight GPUs, at the cost of CPU memory bandwidth and more complex tuning.',
      ],
      table: {
        caption: 'Parallelism strategies at a glance',
        headers: ['Strategy', 'How weights split', 'Inter-GPU traffic per token', 'Best for', 'Tools'],
        rows: [
          ['Tensor parallelism', 'Every layer divided across GPUs (heads/neurons)', 'Two all-reduces per transformer layer; bandwidth-sensitive', 'Large batch / high throughput with NVLink or PCIe x16', 'vLLM, SGLang, TensorRT-LLM'],
          ['Pipeline / layer split', 'Groups of whole layers per GPU', 'Hidden state only at stage boundaries; latency-sensitive', 'Single-user inference on PCIe, models spanning 2–4 cards', 'llama.cpp `--split-mode layer`, vLLM `--pipeline-parallel-size`'],
          ['Row split (llama.cpp)', 'Matrix rows split across GPUs (TP-like)', 'Per-layer synchronizations', 'NVLink-bridged 3090 pairs, fine-grained balance', 'llama.cpp `--split-mode row`'],
          ['Hybrid GPU + CPU offload', 'Attention/shared on GPU; experts or last layers in RAM', 'Weights streamed over PCIe each token as needed', 'MoE models bigger than total VRAM', 'llama.cpp `-ot`, `--n-cpu-moe`, `--cpu-moe`'],
        ],
      },
    },
    {
      id: 'tensor-parallelism',
      heading: 'Tensor Parallelism: vLLM and SGLang',
      paragraphs: [
        'In tensor parallelism, each GPU owns a slice of every weight matrix. For a transformer MLP, the up/gate projections are column-parallel and the down projection is row-parallel; attention heads are distributed across GPUs. After the partial outputs are computed, GPUs synchronize with an all-reduce (or reduce-scatter + all-gather) at the end of attention and at the end of the MLP. For a model with 80 layers, that is roughly 160 collectives per generated token.',
        'The benefit is that aggregate VRAM and aggregate memory bandwidth scale with the number of GPUs. A 70B model at BF16 (140 GB) cannot fit on two 24 GB cards, but it can be sharded across eight. For models that do fit on one card, TP can still raise throughput because larger batches keep all GPUs busy and the collective traffic is amortized over many tokens. Configure it with `vllm serve <model> --tensor-parallel-size N`; SGLang uses `--tp-size N` or `--tp N`.',
        'The cost is communication. The per-layer all-reduce volume scales with batch tokens × hidden size; the latency cost scales with the number of layers and the efficiency of the link. Over NVLink (112.5 GB/s bidirectional on bridged RTX 3090 pairs, hundreds of GB/s on data-center GPUs) collectives are almost free. Over PCIe, each collective incurs both bandwidth and synchronization latency, so batch-1 decode improves far less than 2×, while large-batch prefill or serving still benefits substantially.',
        'Practical guidance: use TP size equal to the number of identical GPUs, preferably on the same CPU root complex. On dual 3090s with an NVLink bridge, `--tensor-parallel-size 2` is excellent. On dual 4090s over PCIe 4.0 x8/x8, TP2 works for 70B-class models and batches, but expect roughly 1.3–1.7× single-card decode at batch 1 rather than 2×. On x4 risers or mixed cards, TP can be slower than a single GPU — prefer layer split or model sharding at a higher level (separate model servers behind a load balancer).',
      ],
      codeBlock: {
        label: 'vLLM tensor parallelism on two GPUs (with optional NCCL debugging)',
        language: 'bash',
        code: `# Check topology first: NV# = NVLink, PHB = same PCIe host bridge, SYS = cross-socket
nvidia-smi topo -m

# Serve a large model sharded across 2 GPUs, 90% of each GPU's VRAM
vllm serve meta-llama/Llama-3.3-70B-Instruct \\
  --tensor-parallel-size 2 \\
  --max-model-len 8192 \\
  --gpu-memory-utilization 0.90 \\
  --kv-cache-dtype fp8 \\
  --host 0.0.0.0 --port 8000

# Two RTX 3090s with NVLink: TP2 is near-linear; enable P2P if NCCL stalls
# check for P2P support first (needs supported bridge + motherboard)
nvidia-smi nvlink -s
export NCCL_P2P_DISABLE=0
export NCCL_IB_DISABLE=1

# Pipeline parallelism is an alternative when interconnect is slow
vllm serve meta-llama/Llama-3.3-70B-Instruct \\
  --pipeline-parallel-size 2 \\
  --max-model-len 8192

# SGLang equivalent
python -m sglang.launch_server \\
  --model-path meta-llama/Llama-3.3-70B-Instruct \\
  --tp-size 2 --context-length 8192 --port 30000`,
      },
      callout: {
        kind: 'tip',
        title: 'Match the parallelism style to the workload shape',
        body: 'TP shines at large batch and prefill (throughput), especially with NVLink. Layer/pipeline split shines at batch 1 (latency) and tolerates PCIe. For a single developer chatting with a 70B model on two GPUs over PCIe, llama.cpp layer split often feels better than TP2; for a team API with concurrent requests, vLLM TP2 wins.',
      },
    },
    {
      id: 'layer-split-pipeline',
      heading: 'Pipeline / Layer Split in llama.cpp',
      paragraphs: [
        'llama.cpp’s default multi-GPU strategy is layer split: it fills one GPU with as many layers as fit, then continues on the next. Only the hidden state at the boundary travels between GPUs — a few kilobytes per token, not a per-layer all-reduce. That makes layer split very efficient on ordinary PCIe links and ideal for single-stream use.',
        'Control it with `-ngl` / `--gpu-layers` (how many layers go to GPU; use a large number such as 999 to put all layers on GPU) and `--split-mode` (`layer` default, `row`, or `none`). With unequal VRAM, `--tensor-split` sets proportions per GPU, e.g. `--tensor-split 24,12` for a 24 GB card and a 12 GB card. `--main-gpu` picks which GPU holds the KV cache and output layer in layer mode, which matters because KV can grow large.',
        'The main downside is pipeline bubbles: with a single prompt or token stream, only one GPU is actively computing layers at any moment, while the others wait for the hidden state. Throughput scales with stages only if you can overlap multiple independent sequences (microbatches), which llama.cpp does only approximately through parallel slots (`-np`) and continuous batching. For single-user decode, though, the layer-staged latency is tiny compared with the memory-bandwidth cost of weights, so layer split is usually just as fast as one big GPU would be.',
        'Row split (`--split-mode row`) divides each layer’s matrices across GPUs, which is closer to tensor parallelism. It can squeeze better performance when GPUs are connected by NVLink (such as a bridged RTX 3090 pair) because the per-layer synchronizations are cheap. Without NVLink, row split usually underperforms layer split due to PCIe synchronization overhead.',
      ],
      table: {
        caption: 'llama.cpp multi-GPU flags',
        headers: ['Flag', 'Purpose', 'Typical value', 'Notes'],
        rows: [
          ['`-ngl, --gpu-layers N`', 'Number of layers offloaded to GPU', '99 or 999 (all layers)', 'Remainder runs on CPU if memory is short'],
          ['`--split-mode layer|row|none`', 'How work is distributed across GPUs', '`layer` for PCIe rigs, `row` for NVLink', '`none` pins everything to one GPU'],
          ['`--tensor-split A,B,...`', 'Share of model per GPU', '`24,24` or `24,12`', 'Proportional to usable VRAM, not total'],
          ['`--main-gpu N`', 'GPU that holds KV cache / output', 'GPU with the most free VRAM', 'Layer mode only'],
          ['`--cpu-moe` / `--n-cpu-moe N`', 'Keep MoE expert weights in CPU RAM', 'Start with `--cpu-moe`, tune downward', 'Requires `-ngl` high enough for non-expert layers'],
          ['`-ot, --override-tensor REGEX=DEVICE`', 'Per-tensor placement override', 'e.g. expert tensors → CPU or specific GPU', 'Advanced: match `blk.N.ffn_*_exps` names'],
        ],
      },
      codeBlock: {
        label: 'llama.cpp: layer split across two GPUs and selective tensor placement',
        language: 'bash',
        code: `# Default layer split across two 24 GB GPUs, all layers on GPU
llama-server -m ~/models/Llama-3.3-70B-Instruct-Q4_K_M.gguf \\
  -ngl 99 -c 8192 -fa on \\
  --cache-type-k q8_0 --cache-type-v q8_0 \\
  --split-mode layer --tensor-split 24,24 \\
  --host 127.0.0.1 --port 8080

# Row split (tensor-parallel-like) for an NVLink-bridged RTX 3090 pair
llama-server -m ~/models/Qwen3-32B-Q6_K.gguf \\
  -ngl 99 -c 16384 -fa on \\
  --split-mode row --tensor-split 24,24 \\
  --host 127.0.0.1 --port 8080

# Unequal GPUs: 24 GB + 12 GB, proportional layer split
llama-server -m ~/models/Qwen3-32B-Q5_K_M.gguf \\
  -ngl 99 -c 8192 --split-mode layer --tensor-split 24,12

# Inspect tensor names to target with -ot (prints names and exits on old builds)
# Example: move expert feed-forward tensors for all blocks to CPU
llama-server -m ~/models/Qwen3-235B-A22B-Q4_K_M.gguf -ngl 99 \\
  -ot "blk\\.\\d+\\.ffn_(up|down|gate)_exps\\.=CPU"`,
      },
      callout: {
        kind: 'note',
        title: 'KV cache placement in layer mode',
        body: 'In layer-split mode llama.cpp may keep KV cache on a single “main” GPU by default. If one GPU runs out of memory while the other has headroom, set `--main-gpu` to the card with the most free VRAM or check whether your build supports distributing KV across GPUs.',
      },
    },
    {
      id: 'pcie-bandwidth-realities',
      heading: 'PCIe Bandwidth Realities: x16, x8, and Risers',
      paragraphs: [
        'PCIe bandwidth is usually quoted as the theoretical per-direction rate — roughly 16 GB/s for PCIe 3.0 x16, 32 GB/s for 4.0 x16, 64 GB/s for 5.0 x16. Real achievable throughput is about 85–90% of that after encoding and protocol overhead. What matters for multi-GPU inference is the link width and generation of each GPU’s slot, and whether the consumer motherboard bifurcates its CPU lanes.',
        'A typical desktop CPU provides 24–28 usable PCIe lanes, so adding a second GPU often splits the primary x16 link into x8/x8. On a PCIe 5.0 platform, x8/x8 gives each card ~32 GB/s effective — as fast as PCIe 4.0 x16. On older PCIe 4.0 boards, x8/x8 gives each card ~16 GB/s, which is still workable for TP and plenty for layer split. A common trap is the second GPU sitting on a chipset-attached x4 slot: ~4 GB/s on PCIe 3.0 x4 or ~8 GB/s on PCIe 4.0 x4. Tensor parallelism over that link will bottleneck severely, while single-stream layer split tolerates it much better because only hidden states cross the link.',
        'Risers and exotic mounting add their own constraints. Passive PCIe 4.0/5.0 risers need short, high-quality traces; longer or cheaper risers can force the link to train at a lower generation or width, or cause link instability under load. M.2-to-PCIe x4 risers are convenient for a third card but cap at x4. Mining-style x1 risers are unsuitable for tensor parallelism (they may work for single-GPU use or pure compute with weights local, but not for inter-GPU collectives). Always inspect `nvidia-smi topo -m` and the link speed/width reported by `nvidia-smi -q` to confirm what the slot actually negotiated.',
        'NVLink changes the calculus. An RTX 3090 pair with the NVLink bridge communicates at roughly 112.5 GB/s bidirectional, far above PCIe 4.0 x16, enabling near-linear TP scaling and low-latency row split. RTX 4090 has no NVLink connector, so multi-4090 inference always runs over PCIe. Data-center GPUs (H100/H200/B200) have NVLink with far higher bandwidth and support multi-node fabrics.',
      ],
      table: {
        caption: 'Interconnect bandwidth per GPU (theoretical unidirectional, approximate)',
        headers: ['Link', 'Bandwidth', 'Consumer availability', 'Multi-GPU verdict'],
        rows: [
          ['PCIe 5.0 x16', '~63 GB/s', 'Ryzen 7000+/Intel 14th+ boards, single GPU', 'Excellent for one card; x8/x8 split ~31.5 GB/s each'],
          ['PCIe 4.0 x16', '~31.5 GB/s', 'Widespread on AMD/Intel boards', 'Good for TP2 at x8/x8 (~15.75 GB/s each)'],
          ['PCIe 4.0 x8', '~15.75 GB/s', 'Half of bifurcated 4.0 x16', 'Workable for TP; fine for layer split'],
          ['PCIe 3.0 x16', '~15.75 GB/s', 'Older platforms', 'Same as PCIe 4.0 x8'],
          ['PCIe 3.0 x4', '~3.9 GB/s', 'Chipset slot, M.2 riser, mining riser', 'Avoid for TP; usable for layer split'],
          ['PCIe 4.0 x4', '~7.9 GB/s', 'M.2 riser, chipset slot', 'Poor for TP; acceptable single-stream layer split'],
          ['NVLink 3 (RTX 3090 + bridge)', '~112.5 GB/s bidirectional', 'RTX 3090 / 3090 Ti only', 'Excellent TP scaling and row split; requires bridge'],
          ['NVLink 4/5 (H100/H200/B200)', '450–900+ GB/s', 'Data-center GPUs', 'Near-linear TP across 8 GPUs'],
        ],
      },
      callout: {
        kind: 'warning',
        title: 'Verify PCIe link width and generation at idle and under load',
        body: 'Run `nvidia-smi --query-gpu=name,pcie.link.gen.current,pcie.link.width.current --format=csv` under load. Some boards drop a second card to x4 or a lower generation because of shared lanes, chipset routing, or a bad riser. Fix the slot before blaming NCCL or vLLM.',
      },
    },
    {
      id: 'hybrid-moe-offload',
      heading: 'Hybrid GPU + CPU Offload for MoE Models',
      paragraphs: [
        'Mixture-of-Experts models replace each dense feed-forward block with many expert subnetworks plus a router that sends each token to a few experts. For Qwen3-235B-A22B, total parameters are 235B, but only about 22B are active per token. For DeepSeek-R1/V3, the numbers are 671B total and 37B active. This asymmetry is what makes CPU offloading viable: the massive expert bank can live in system RAM while attention, embeddings, the router, and shared experts stay on the GPU.',
        'llama.cpp provides several controls. `--cpu-moe` moves all MoE expert tensors to CPU; `--n-cpu-moe N` keeps the experts of the first N layers on CPU (or is used to tune how many layers’ experts remain on CPU — exact semantics have changed across builds, so check `llama-server --help` for your version); and `-ot / --override-tensor` accepts a regex matching tensor names, for example placing `blk\.\d+\.ffn_(up|down|gate)_exps\.` on CPU while leaving `blk\.\d+\.attn_*` and `blk\.\d+\.ffn_(up|down|gate)_shexp` on GPU. Typically you keep `-ngl 99` so llama.cpp schedules all non-expert layers on GPU, then override expert tensors to CPU.',
        'The rule of thumb: the model file must fit in combined (VRAM + usable system RAM), while speed is governed by how many expert bytes must be read per token over the CPU memory bus. Qwen3-235B-A22B at Q4_K_M is roughly 142 GB; with a 24 GB GPU and 128–192 GB of RAM the experts stream from dual-channel DDR5 at roughly 60–80 GB/s effective. Active ~22B parameters at ~4.85 bpw means ~13–15 GB of weight reads per token, implying single-digit tokens per second (often 4–10 tok/s depending on CPU generation, quant, and how many experts stay on GPU). DeepSeek-R1 at Q4_K_M is ~400 GB and needs 512 GB of RAM; per-token reads of ~21.5 GB over DDR5 imply roughly 2–4 tok/s.',
        'Prefill is the bottleneck people underestimate: processing a long prompt touches many experts across all prompt tokens, and CPU-bound expert matmuls can make time-to-first-token minutes on big MoE models. Keep prompts concise, use prompt caching, or move more expert layers to GPU if you have multi-GPU VRAM. Newer builds and forks also support MoE expert offload with GPU-resident hot experts and mmap from fast NVMe, which trades RAM cost for even slower tokens.',
        'When choosing a MoE hybrid configuration, size RAM for the full quantized model plus 10–20% for KV cache, buffers, and OS. Use dual-channel or better memory and a modern CPU with AVX-512/AMX if possible; llama.cpp CPU matmul speed matters as much as bandwidth. For a 24 GB GPU, Qwen3-235B-A22B at IQ4_XS (~125 GB) or a lower quant fits a 128 GB workstation more comfortably than Q4_K_M at ~142 GB.',
      ],
      table: {
        caption: 'Hybrid MoE examples (approximate sizes and expectations)',
        headers: ['Model', 'Quant', 'Weight size', 'Total / active', 'Typical rig', 'Expected decode'],
        rows: [
          ['Qwen3-30B-A3B', 'Q4_K_M', '~18.5 GB', '30.5B / 3.3B', '24 GB GPU alone', '100+ tok/s (native GPU MoE)'],
          ['Qwen3-30B-A3B', 'Q4_K_M', '~18.5 GB', '30.5B / 3.3B', '16 GB GPU + 32 GB RAM offload', '10–25 tok/s'],
          ['Qwen3-235B-A22B', 'Q4_K_M', '~142 GB', '235B / 22B', '24 GB GPU + 128–192 GB RAM', '4–10 tok/s'],
          ['Qwen3-235B-A22B', 'IQ4_XS', '~125 GB', '235B / 22B', '24 GB GPU + 128 GB RAM', '4–8 tok/s'],
          ['DeepSeek-R1', 'Q4_K_M', '~400 GB', '671B / 37B', '1–2 GPUs + 512 GB RAM (or 4–8×24 GB GPUs)', '2–4 tok/s hybrid; faster with more GPU-resident layers'],
          ['DeepSeek-R1', 'Q2_K / IQ2', '~240 GB', '671B / 37B', 'Multi-GPU + 256 GB RAM', 'Higher tok/s, much lower quality; not for coding'],
        ],
      },
    },
    {
      id: 'dual-3090-4090-homelab',
      heading: 'Dual RTX 3090 / 4090 Homelab: Power, Thermals, Layout',
      paragraphs: [
        'RTX 3090 and 4090 cards are popular because each has 24 GB of fast GDDR6X VRAM, giving 48 GB total on a two-card build. The 3090 (350 W TDP, Ampere, NVLink-capable) is typically cheaper used and offers NVLink for TP; the 4090 (450 W TDP, Ada, no NVLink) is substantially faster per card, supports FP8, and has better power efficiency per token. Both are 3-slot or thicker physical cards depending on cooler design.',
        'Power is the first constraint. Two 3090s draw up to 700 W plus a 100–200 W CPU/system, so plan a 1000–1200 W ATX 3.x power supply with native 12V-2x6 or quality 8-pin cables (3090 FE uses a 12-pin connector; many AIB 3090s use two or three 8-pins). Two 4090s need 900 W for the cards alone plus system overhead and notoriously large transient spikes; use a 1200–1600 W ATX 3.1 PSU with native 12V-2x6 cables and do not daisy-chain adapters. On a 15 A/120 V US circuit (1800 W peak, 1440 W continuous guideline), a dual-4090 rig under sustained inference is close to the limit; consider a 20 A circuit or 240 V. In 230 V regions a standard 16 A circuit comfortably handles 2500–3600 W.',
        'Thermals are the second constraint, especially on the 3090 whose GDDR6X memory can run hot near 100–110 °C junction temperature. Reference/blower-style 3090s are easier to pack with a gap; 2.5–3-slot axial coolers need at least one empty slot between cards or a riser-mounted second card. Monitor with `nvidia-smi --query-gpu=index,temperature.gpu,temperature.memory,power.draw,clocks.mem --format=csv -l 2`. Undervolting both cards (e.g., 3090 to ~280–300 W, 4090 to ~350–400 W) loses little inference throughput and dramatically improves temperatures and stability. Ensure case airflow pushes air through the card’s flow-through section; intake fans at the front and exhaust at the rear/top, and avoid closing glass panels over blower cards.',
        'Motherboard and spacing: pick a board with x8/x8 bifurcation for the two x16 slots or a CPU with enough PCIe lanes (AMD Ryzen/Threadripper or Intel HEDT; many consumer boards route the second full-length slot through the chipset at x4, which is bad for TP). Check case clearance: two 3-slot cards need seven slots or a riser setup. Mounting a card vertically with a PCIe 4.0/5.0 riser is common, but verify it trains at the expected generation/width and watch VRM temperatures on the back of the card with poor airflow.',
        'Expected results with 48 GB: Llama 3.3 70B at Q4_K_M (~42 GB) fits with a modest 4–8K context when KV is Q8_0 (320 KiB/token → 2.5–5 GiB), tight on 48 GB but workable with `--cache-type-k q8_0 --cache-type-v q8_0` and careful buffer sizing. Qwen3-32B at Q8_0 (~35 GB) fits with generous context on the bridged 3090 pair with vLLM TP2. If you want long 128K contexts on 70B, 48 GB is not enough — you need Q3/IQ3 quantization or more VRAM.',
      ],
      table: {
        caption: 'Dual-GPU homelab reference configurations',
        headers: ['Config', 'Total VRAM', 'PSU guideline', 'Interconnect', 'Good fits', 'Watch-outs'],
        rows: [
          ['2× RTX 3090 (NVLink bridge)', '48 GB', '1000–1200 W ATX 3.x', 'NVLink ~112.5 GB/s + PCIe', '70B Q4 short ctx; 32B Q6/Q8; vLLM TP2', 'Memory junction temps; repad/undervolt; use blower/spaced layout'],
          ['2× RTX 3090 (no bridge)', '48 GB', '1000–1200 W ATX 3.x', 'PCIe x8/x8 (or x4)', 'Layer-split single-user 70B Q4; 32B Q6', 'Check slot width; no NVLink means no P2P acceleration'],
          ['2× RTX 4090', '48 GB', '1200–1600 W ATX 3.1', 'PCIe x8/x8 (no NVLink)', '32B FP8/AWQ high throughput; 70B Q4 short ctx', '12V-2x6 cables, transient spikes, 4-slot thickness, coil whine'],
          ['1× RTX 4090 + 128 GB DDR5', '24 GB + RAM', '850 W+', 'PCIe + system RAM', 'Qwen3-235B-A22B IQ4_XS hybrid; 70B Q4 partial offload', 'Slow prefill; dual-channel RAM bandwidth essential'],
        ],
      },
    },
    {
      id: 'benchmarking-and-tuning',
      heading: 'Measuring and Tuning Your Multi-GPU Rig',
      paragraphs: [
        'Do not tune by feel. Benchmark three numbers: single-stream decode (tokens/s at batch 1), time-to-first-token for a representative prompt (prefill), and aggregate throughput at concurrency 4–16 for serving. A configuration that maximizes batch-1 decode can be poor at concurrency, and vice versa.',
        'For vLLM, enable metrics and use its benchmark client (`vllm bench serve`) or a simple script against `/v1/completions` with different `--max-concurrency` values. For llama.cpp, `llama-bench` measures prompt processing and generation across GPU splits; `llama-server` logs per-slot speeds. Watch `nvidia-smi dmon` during runs for power throttling (P-state), thermal throttling, and PCIe utilization; check `nvidia-smi topo -m` before and after hardware changes.',
        'Tune in this order: (1) verify both GPUs are visible and linked at expected width/gen; (2) ensure the model fits with headroom (reduce context or quantize KV first); (3) choose split strategy for workload (layer split for single-user PCIe, TP with NVLink or large batch); (4) balance layers with `--tensor-split` or TP; (5) adjust PSU/undervolt for stable clocks; (6) if using MoE offload, move as many expert layers to GPU as fit without spilling KV or compute buffers.',
      ],
      codeBlock: {
        label: 'Inspect links, monitor thermals, and benchmark concurrency',
        language: 'bash',
        code: `# 1) Topology and current PCIe link status per GPU
nvidia-smi topo -m
nvidia-smi --query-gpu=index,name,pcie.link.gen.current,pcie.link.width.current,memory.total \\
  --format=csv

# 2) Live power, clocks, temperature, memory (2s interval)
nvidia-smi --query-gpu=index,temperature.gpu,temperature.memory,power.draw,clocks.sm,clocks.mem,utilization.gpu \\
  --format=csv -l 2

# 3) llama.cpp built-in benchmark across GPU split modes
llama-bench -m ~/models/Llama-3.3-70B-Instruct-Q4_K_M.gguf \\
  -ngl 99 -sm layer -ts 24,24 -fa 1 -p 512 -n 128
llama-bench -m ~/models/Qwen3-32B-Q6_K.gguf \\
  -ngl 99 -sm row -ts 24,24 -fa 1 -p 512 -n 128

# 4) vLLM throughput sweep (batch 1 vs concurrency)
vllm bench serve --model Qwen/Qwen3-32B \\
  --base-url http://127.0.0.1:8000 \\
  --dataset-name random --random-input-len 1024 --random-output-len 128 \\
  --max-concurrency 1 --num-prompts 8
vllm bench serve --model Qwen/Qwen3-32B \\
  --base-url http://127.0.0.1:8000 \\
  --dataset-name random --random-input-len 1024 --random-output-len 128 \\
  --max-concurrency 16 --num-prompts 64

# 5) NCCL sanity check across 2 GPUs (both should be listed)
python -c "import torch; print(torch.cuda.device_count(), [torch.cuda.get_device_name(i) for i in range(torch.cuda.device_count())])"`,
      },
      callout: {
        kind: 'warning',
        title: 'Do not mix two different models across GPUs and call it TP',
        body: 'Tensor parallelism requires identical GPUs with the same architecture for practical purposes. Two different cards (e.g., a 3090 and a 4090) can still be used for layer split in llama.cpp or as two independent model servers, but vLLM TP across mixed architectures is unsupported or unstable.',
      },
    },
  ],
  relatedModelSlugs: [
    'qwen3-235b-a22b',
    'deepseek-r1-671b',
    'deepseek-v3-0324',
    'llama-3-3-70b',
    'qwen3-32b',
    'qwen3-30b-a3b',
    'gpt-oss-20b',
    'deepseek-r1-distill-qwen-32b',
  ],
  relatedGuideSlugs: [
    'vram-kv-cache-math',
    'choosing-a-runtime',
    'quantization-explained',
  ],
};
