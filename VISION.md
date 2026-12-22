# OpenWeights Wiki — Vision

**The modern Wikipedia of AI self-hosting.**

One authoritative, fast, beautifully modern web encyclopedia for discovering, comparing, pairing, installing, and running open-source and open-weights AI models on your own hardware.

## Core Pillars

1. **Model Encyclopedia (All Modalities)**
   - Structured, Wikipedia-grade articles and infoboxes for open-weights models across:
     - General LLMs & Chat
     - Coding & Agentic Models
     - Reasoning / Thinking Models
     - Vision & Multimodal (VLMs)
     - Image Generation (Flux, SDXL, Z-Image, etc.)
     - Audio (TTS, STT / Whisper, Music)
     - Video Generation
     - Embeddings & Rerankers
     - Small / Edge / Laptop Models
   - Every model entry documents: publisher, release date, license (Apache-2.0, MIT, Llama, Gemma, etc.), parameter count & active params (dense vs MoE), architecture, context length, quantization tiers (FP16, FP8, Q8_0, Q6_K, Q4_K_M, IQ4_XS, MLX 4-bit), exact VRAM/RAM requirements, strengths, trade-offs, and **"What it's actually good for"**.

2. **Automatic Device-to-Model Pairing Engine**
   - Users enter or auto-detect their hardware (auto-detect via browser WebGPU / GPU renderer / `navigator.deviceMemory` / `hardwareConcurrency` where supported, plus quick presets and custom selectors for Apple Silicon M1–M4 unified RAM, NVIDIA RTX/Workstation/Datacenter VRAM, AMD ROCm, multi-GPU, and CPU-only RAM).
   - Automatically calculates memory budgets (model weights + KV cache headroom + OS overhead) and pairs every runnable model & best-fit quantization with clear badges:
     - **Runs Great** (fits comfortably in VRAM / unified memory with room for long context)
     - **Tight Fit** (fits at Q4/IQ4 or shorter context)
     - **Partial Offload / Slow** (splits across GPU + system RAM)
   - Shows estimated memory footprint and realistic throughput tier.

3. **Exact Install & Run Recipes**
   - Copy-pasteable, OS-aware commands for every major local runtime:
     - **Ollama**, **llama.cpp (`llama-server` / `llama-cli`)**, **vLLM**, **LM Studio**, **MLX (`mlx-lm`)**, **SGLang**, **ComfyUI**, **Open WebUI**.
   - Tailored dynamically to the user's selected/matched quantization and hardware (e.g., Metal on Apple Silicon, CUDA on NVIDIA, ROCm on AMD, CPU fallback).

4. **Guides & Explainers**
   - Clear, jargon-free modern reference articles:
     - Quantization explained (GGUF, AWQ, EXL2, MLX, FP8)
     - VRAM & KV-cache math (how to know what fits)
     - Choosing the right runtime (Ollama vs llama.cpp vs vLLM vs MLX)
     - Running local coding agents & tool-calling models
     - Local RAG, privacy/air-gapped setups, and multi-GPU serving.

5. **Design Bar — Modern Editorial Wikipedia**
   - Clean, calm, high-contrast editorial typography and layout (think modern reference work / encyclopedia, not generic purple-gradient AI landing page).
   - Instant full-text search + faceted filters (modality, license, VRAM ceiling, capability tags, runtime).
   - Structured Wikipedia-style infoboxes, table of contents, cross-linked tags/concepts, responsive mobile experience (must look and work great on a phone too!), and light/dark mode.
