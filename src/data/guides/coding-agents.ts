import type { GuideEntry } from '../../types/guide';

export const GUIDE_CODING_AGENTS: GuideEntry = {
  slug: 'local-coding-agents',
  title: 'Local Coding Agents: Pairing OpenCode, Continue.dev, Aider & Cline with Self-Hosted Models',
  subtitle:
    'Why context length, tool-calling parsers, and temperature make or break local agents — plus hardware stacks from a 16 GB laptop to a 64 GB Mac.',
  category: 'Workflows',
  readingTimeMin: 15,
  updatedDate: '2026-12',
  summary:
    'A practical guide to running AI coding agents entirely on your own hardware. Covers how the major local clients (OpenCode, Continue.dev, Aider, Cline) connect to GGUF or MLX models, the server flags that enable reliable tool calling, sampling settings, FIM autocomplete versus agentic editing models, and concrete model stacks for 16 GB laptops, 24 GB RTX 4090s, and 64 GB Macs.',
  keyTakeaways: [
    'Agentic coding fails first on plumbing, not intelligence: a 16K+ context window, a correctly configured chat template/tool parser, and low temperature are non-negotiable.',
    'For llama.cpp always start the server with `--jinja` and an explicit context; for vLLM add `--enable-auto-tool-choice --tool-call-parser` matching the model family.',
    'Use FIM (fill-in-the-middle) models such as Qwen2.5-Coder-7B/14B or Codestral for fast inline autocomplete, and larger instruction/tool models (Qwen2.5-Coder-32B, Qwen3-Coder-30B-A3B, Devstral Small 24B) for agentic multi-file edits.',
    'A 24 GB RTX 4090 is the sweet spot for 30–32B agentic coding at Q4 with 16–32K context; a 64 GB Mac runs those models at higher precision; a 16 GB laptop should stay with 7–14B models and tighter context.',
    'Sampling defaults matter: ~0.1–0.2 temperature for edits and tool calls, 0.0–0.2 for strict JSON, no aggressive repetition penalty, and stop tokens coming from the model template.',
  ],
  sections: [
    {
      id: 'why-local-coding-agents',
      heading: 'Why Run Coding Agents Locally?',
      paragraphs: [
        'Cloud coding agents are convenient but send your source code, dependency manifests, environment variables that leak into logs, and sometimes proprietary documentation to a third party. For regulated industries, air-gapped networks, client work under NDA, or simply developers who do not want per-token billing, a local coding agent keeps code on disk and works offline.',
        'The trade-off is capability. A quantized 32B open-weights model is not a frontier cloud model, but for well-scoped tasks — writing tests, refactoring a function, explaining a module, applying repetitive changes, generating documentation, fixing a stack trace — it can be genuinely useful. The secret is to set up the plumbing correctly and pick the right model size for your memory.',
        'A coding agent is not just a chat model with a code prompt. It must reliably call tools (read file, write file, run shell, search), respect a system prompt of several thousand tokens, keep a coherent plan across tool results, and produce syntactically valid edits. That is why many models that feel great in a chat demo collapse inside an agent loop.',
      ],
      bullets: [
        'Chat quality ≠ agentic quality; tool-call reliability and long-context coherence are separate skills.',
        'Latency compounds: an agent step may issue 5–20 model calls, so tokens/s matters.',
        'Prompt tokens dominate: every step resends system prompt, file excerpts, and tool history.',
        'Privacy and offline availability are the main reasons to accept the capability trade-off.',
      ],
    },
    {
      id: 'plumbing-context-tools-temperature',
      heading: 'The Three Things That Break Local Agents',
      paragraphs: [
        'Context length comes first. Agent clients inject a large system prompt (often 2K–8K tokens), the current file, related repository context, conversation history, and tool definitions. If the server silently truncates the prompt to 4K, the model loses its instructions or the latest error message and starts looping or editing the wrong file. Set the context explicitly: `-c 16384` or more in llama-server, `OLLAMA_CONTEXT_LENGTH` or `num_ctx` for Ollama, `--max-model-len` in vLLM. On memory-constrained machines, raise context before you raise model size — an agent with 7B and 32K context usually outperforms a 14B truncated to 4K.',
        'Tool calling comes second. Tool use relies on the model’s chat template rendering tool definitions and the server parsing tool-call output back into structured JSON. In llama.cpp, start `llama-server` with `--jinja` so it uses the model’s embedded Jinja chat template rather than a simplified fallback; without it, tool definitions may not reach the model at all. In vLLM, you must opt in with `--enable-auto-tool-choice --tool-call-parser <parser>`; common parsers are `hermes` (Qwen2.5/Qwen3 style), `qwen3_xml` for Qwen3-Coder releases in recent vLLM, `mistral` for Devstral/Codestral, and `llama3_json`/`pythonic` for other families. If the parser does not match the model’s output format, the client sees raw `<tool_call>` text instead of a tool invocation.',
        'Sampling comes third. Coding edits and tool calls need determinism: temperature 0.0–0.2, top_p 0.8–0.95, and minimal repetition penalty (1.0–1.05). High temperature or a large `repeat_penalty` (e.g., 1.2) causes the model to rename variables, break braces, or avoid valid repeated identifiers in JSON. Reasoning models such as distilled R1 can help on hard bugs, but their long internal monologue burns time and tokens in an agent loop; keep them for planning or debugging, not every file edit.',
        'Finally, verify the OpenAI-compatible endpoint actually advertises models and streams tokens: `curl http://127.0.0.1:8080/v1/models` should return the loaded model ID. Most clients expect Server-Sent Events streaming and will fail or buffer forever without it.',
      ],
      table: {
        caption: 'Server-side must-haves per runtime for local coding agents',
        headers: ['Runtime', 'Required flags / settings', 'Notes'],
        rows: [
          ['llama.cpp `llama-server`', '`--jinja -c 16384` (or 32768), `-fa on`, `--cache-type-k q8_0 --cache-type-v q8_0`', '`--jinja` uses the model’s embedded template; tool calls work for Qwen/Mistral/Llama JSON formats'],
          ['Ollama', '`OLLAMA_CONTEXT_LENGTH=16384` or `num_ctx` in Modelfile/API', 'Supports tool calling for models with templates; inspect `ollama show <model>`'],
          ['vLLM', '`--enable-auto-tool-choice --tool-call-parser hermes|qwen3_xml|mistral`, `--max-model-len 16384`', 'Parser must match the model family; verify with a tool-call smoke test'],
          ['MLX (`mlx_lm.server`)', '`--max-tokens`, model `-4bit` or `-8bit`; tool calling depends on client/template support', 'Some clients prefer Ollama/llama-server for tool-heavy use on Mac'],
          ['LM Studio server', 'Enable local server; load model with >16K context; check tool use support', 'Good for manual chat; agent reliability varies by model template'],
        ],
      },
      callout: {
        kind: 'warning',
        title: 'A tool-call smoke test before you blame the model',
        body: 'Send a single request with one trivial tool definition and inspect the raw response. If it returns plain-text JSON instead of a parsed `tool_calls` array, fix the parser/template before trying any agent client.',
      },
    },
    {
      id: 'client-comparison',
      heading: 'Local Coding Clients Compared',
      paragraphs: [
        'The four clients in this guide all talk to OpenAI-compatible local servers or native Ollama, but they target different workflows. Choose by where you work: terminal, VS Code, or JetBrains, and whether you need inline autocomplete as well as chat.',
        'OpenCode is a terminal-based coding agent with a polished TUI, session management, permission prompts, and provider configuration through `opencode.json`; it is designed for agentic edit loops and works with OpenAI-compatible endpoints, including local llama-server, vLLM, and Ollama. Continue.dev is an open-source IDE extension for VS Code and JetBrains with configurable chat, edit, agent, and FIM autocomplete roles defined in `config.yaml`; it is the easiest way to get tab autocomplete plus a sidebar chat on a local model. Aider is a git-native terminal pair programmer that applies edits as commits, builds a repository map, and excels at focused change requests with clear diffs; it connects to local servers via OpenAI-compatible base URLs or `ollama/` model names. Cline is a VS Code extension that acts as an autonomous agent with file edits, terminal commands, and approvals; it shines with strong tool-calling models and is the most sensitive to weak local models.',
      ],
      table: {
        caption: 'Choosing a local coding client',
        headers: ['Client', 'Interface', 'Strongest local workflow', 'Model needs'],
        rows: [
          ['OpenCode', 'Terminal TUI', 'Agentic multi-file edits, planning, project-wide tasks', 'Strong tool calling, 32K+ context, 14B+ minimum, 30B+ ideal'],
          ['Continue.dev', 'VS Code / JetBrains', 'Inline FIM autocomplete + chat/edit sidebar', 'Separate FIM model (7B) and chat model (14–32B)'],
          ['Aider', 'Terminal + git', 'Scoped changes with clean diffs and commits, repo map', 'Good instruction following and diff/whole edit discipline, 32K context'],
          ['Cline', 'VS Code extension', 'Autonomous task execution with approvals and terminal use', 'Highly reliable tool calling; 30B+ or strong MoE strongly preferred'],
        ],
      },
    },
    {
      id: 'hardware-model-stacks',
      heading: 'Hardware Stacks: 16 GB Laptop vs 24 GB RTX 4090 vs 64 GB Mac',
      paragraphs: [
        'The right model is a function of memory, not budget alone. Reserve space for KV cache and compute buffers before choosing quantization, and remember that coding agents run at long context where KV cache can rival the weights in size. The three reference configurations below cover most local developers.',
        'On a 16 GB laptop (a 16 GB unified-memory machine or an 8–16 GB discrete GPU), use 7B–14B models at Q4_K_M/Q5_K_M and 8K–16K context. Qwen2.5-Coder-7B at Q6_K/Q8_0 is excellent for FIM autocomplete, and Qwen3-8B or Qwen2.5-Coder-14B at Q4_K_M can handle chat and light agent work. Expect to run autocomplete and chat as separate processes, or switch models rather than loading both. Avoid attempting 32B at 2-bit; the quality drop is much worse than using a smaller model at higher precision.',
        'A 24 GB RTX 4090 is the best value for local agentic coding. It runs Qwen2.5-Coder-32B at Q4_K_M (~20 GB) with 8K–16K context and Q8_0 KV cache, or the MoE Qwen3-Coder-30B-A3B at Q4_K_M (~18.5 GB), which decodes much faster and leaves room for 32K context because its KV cache is only ~96 KiB/token in BF16. Devstral Small 24B at Q4_K_M (~14 GB) leaves ample context. For FIM on the same GPU, a small 7B model can run alongside if context is constrained, or swap it in when needed.',
        'A 64 GB Mac (M-series Max/Ultra) trades peak decode speed for memory and silence. It can run Qwen2.5-Coder-32B or Qwen3-32B at Q5_K_M/Q6_K with 32K context and Q8_0 KV cache, or Qwen3-Coder-30B-A3B at Q6_K/Q8_0 with 32K–64K context, and can also serve a 70B at ~Q3/Q4 for lighter chat. Raise `iogpu.wired_limit_mb` to ~56 GiB and leave 8 GB for macOS; expect lower prefill speeds than a discrete GPU, so keep prompts lean with repo maps and targeted file reads.',
      ],
      table: {
        caption: 'Reference local coding stacks by memory tier',
        headers: ['Hardware', 'Primary agentic model', 'Autocomplete (FIM)', 'Practical context', 'Expected feel'],
        rows: [
          ['16 GB laptop / 16 GB Mac', 'Qwen3-8B Q5_K_M or Qwen2.5-Coder-14B Q4_K_M', 'Qwen2.5-Coder-7B Q6_K', '8K–16K', 'Helpful for scoped edits and Q&A; keep tasks small'],
          ['24 GB RTX 4090', 'Qwen3-Coder-30B-A3B Q4_K_M (fast) or Qwen2.5-Coder-32B Q4_K_M', 'Qwen2.5-Coder-7B Q6_K or Codestral-22B Q4', '16K–32K (MoE), 8K–16K (32B dense)', 'Solid agent loops; MoE model clearly faster per step'],
          ['64 GB Apple Silicon', 'Qwen2.5-Coder-32B Q6_K or Qwen3-Coder-30B-A3B Q6_K/Q8_0', 'Qwen2.5-Coder-14B Q6_K or Q8_0', '32K–64K', 'Comfortable long-context sessions; slower prefill than 4090'],
          ['Dual 24 GB GPUs', 'Qwen3-32B / Qwen2.5-Coder-32B Q6_K or FP8 via vLLM, or Qwen3-235B-A22B offloaded', 'Qwen2.5-Coder-14B', '32K+', 'Higher precision or bigger MoE; see multi-GPU guide'],
        ],
      },
    },
    {
      id: 'fim-vs-agentic',
      heading: 'FIM Autocomplete vs Agentic Edit Models',
      paragraphs: [
        'Inline autocomplete and agentic editing use different model skills and belong to different models. Fill-in-the-middle (FIM) models are trained on a special token format that splits context into prefix and suffix and asks the model to generate the middle. The editor sends a few hundred to a few thousand tokens around the cursor, and the model completes 1–3 lines in under a few hundred milliseconds. FIM needs low latency and strong local syntax completion, not tool use or long planning.',
        'Good FIM choices include Qwen2.5-Coder-7B (fast, strong fill-in-middle support), Qwen2.5-Coder-14B when memory allows, and Codestral-22B for higher-quality completions on a 24 GB GPU. Note that newer generalist Qwen3 models are tuned for chat and reasoning; do not assume they expose FIM tokens. Keep a dedicated FIM model in Continue.dev’s autocomplete role and disable it if you only have one small GPU — swapping models on every keystroke is too slow.',
        'Agentic edit models need the opposite profile: reliable tool-call syntax, instruction following over multi-step plans, long context, and enough world knowledge to avoid inventing APIs. Qwen3-Coder-30B-A3B is purpose-built for agentic coding and is the standout choice for 24 GB+ hardware because its MoE architecture only activates ~3.3B parameters per token. Qwen2.5-Coder-32B remains a dependable dense alternative with excellent instruction following at 4-bit. Devstral Small 24B is optimized for agentic software engineering and fits 24 GB at Q4. DeepSeek-R1-Distill-Qwen-32B can help debug hard problems but is slow in loops, and GPT-OSS-20B is a compact MoE option for 16 GB machines that support its MXFP4 format.',
        'Aider’s performance depends heavily on edit format: `diff` or `whole` suits models trained on diffs, and Aider auto-selects based on model metadata. For local models, start with `--edit-format whole` for smaller models that struggle with unified diffs, and rely on git commits so mistakes are easy to revert.',
      ],
      table: {
        caption: 'Model roles and recommended formats',
        headers: ['Role', 'Recommended local models', 'Quant / memory', 'Key requirements'],
        rows: [
          ['Tab autocomplete (FIM)', 'Qwen2.5-Coder-7B, Qwen2.5-Coder-14B, Codestral-22B', 'Q4_K_M–Q8_0; 5–14 GB', 'FIM token support, <300 ms, 2K–4K context'],
          ['Single-file chat / edit', 'Qwen3-8B, Qwen2.5-Coder-14B, Devstral Small 24B', 'Q4_K_M–Q6_K; 5–15 GB', '16K context, working instruction following'],
          ['Agentic multi-file edits', 'Qwen3-Coder-30B-A3B, Qwen2.5-Coder-32B, Devstral Small 24B', 'Q4_K_M–Q6_K; 15–23 GB', 'Tool calling, 32K context, low temperature'],
          ['Hard debugging / planning', 'DeepSeek-R1-Distill-Qwen-32B, Qwen3-32B', 'Q4_K_M–Q5_K_M; 20–23 GB', 'Large context, reasoning tokens, patience'],
          ['Small/MoE laptop', 'Qwen3-8B, GPT-OSS-20B (MXFP4), Qwen2.5-Coder-14B', '12–16 GB class', 'Fits 16 GB with 8K–16K context'],
        ],
      },
    },
    {
      id: 'configuring-clients',
      heading: 'Configuring llama-server + Clients',
      paragraphs: [
        'The recipe below starts llama.cpp with the flags local agents need, then connects OpenCode, Continue.dev, and Aider to it. Ollama users can substitute `http://127.0.0.1:11434/v1` as the base URL. For OpenCode, create `opencode.json` in your project or `~/.config/opencode/opencode.json` with a custom provider; for Continue, edit `~/.continue/config.yaml`. Keep per-client temperature low and set a distinct FIM model for autocomplete.',
        'Test with a one-shot OpenAI API call before launching the TUI. That isolates server/template issues from client configuration. If the curl call succeeds but the client fails, the problem is almost always the base URL path (include `/v1`), the model ID mismatch, or the client expecting tool calling that the server did not enable.',
      ],
      codeBlock: {
        label: 'Serve Qwen3-Coder-30B-A3B with tools, then configure local clients',
        language: 'bash',
        code: `# 1) Start llama.cpp with Jinja template (tools) and a real 32K context
llama-server \\
  -m ~/models/Qwen3-Coder-30B-A3B-Instruct-Q4_K_M.gguf \\
  -ngl 99 -c 32768 -fa on \\
  --cache-type-k q8_0 --cache-type-v q8_0 \\
  --host 127.0.0.1 --port 8080 \\
  --jinja --temp 0.1 --top-p 0.9

# 2) Smoke-test the OpenAI-compatible endpoint
curl -s http://127.0.0.1:8080/v1/models
curl -s http://127.0.0.1:8080/v1/chat/completions \\
  -H 'Content-Type: application/json' \\
  -d '{"model":"qwen3-coder","messages":[{"role":"user","content":"Write a Python function to reverse a string."}],"temperature":0.1}'

# 3) OpenCode: ~/.config/opencode/opencode.json
cat > ~/.config/opencode/opencode.json <<'EOF'
{
  "$schema": "https://opencode.ai/config.json",
  "provider": {
    "local": {
      "npm": "@ai-sdk/openai-compatible",
      "name": "llama.cpp (local)",
      "options": { "baseURL": "http://127.0.0.1:8080/v1" },
      "models": {
        "qwen3-coder-30b-a3b": { "name": "Qwen3 Coder 30B A3B (local)" }
      }
    }
  },
  "model": "local/qwen3-coder-30b-a3b"
}
EOF

# 4) Continue.dev config fragment (~/.continue/config.yaml)
cat > ~/.continue/config.yaml <<'EOF'
name: local
version: 1.0.0
models:
  - name: Local Agent (Qwen3 Coder)
    provider: openai
    model: qwen3-coder-30b-a3b
    apiBase: http://127.0.0.1:8080/v1
    apiKey: unused
    roles: [chat, edit, apply]
  - name: Local FIM (Qwen2.5-Coder-7B)
    provider: ollama
    model: qwen2.5-coder:7b
    roles: [autocomplete]
    defaultCompletionOptions:
      maxTokens: 128
EOF

# 5) Aider against the same local server
export OPENAI_API_BASE=http://127.0.0.1:8080/v1
export OPENAI_API_KEY=local
aider --model openai/qwen3-coder-30b-a3b \\
  --edit-format whole \\
  --no-show-model-warnings \\
  --map-tokens 2048`,
      },
      callout: {
        kind: 'tip',
        title: 'Use separate small model for autocomplete',
        body: 'In Continue.dev, point the `autocomplete` role at a small FIM model on Ollama or a second llama-server instance, and keep chat/edit roles on the big model. If you only have one 16 GB GPU, run autocomplete on a 7B Q4 model and the chat model on demand rather than both permanently loaded.',
      },
    },
    {
      id: 'troubleshooting-agents',
      heading: 'Troubleshooting Common Local Agent Failures',
      paragraphs: [
        'Most failures are deterministic and diagnosable from server logs. Enable verbose logging on the server (`llama-server --verbose`, `vllm serve --disable-log-requests` off) and inspect the prompt token count reported per request. If the prompt is much shorter than your client believes it sent, truncation is occurring.',
      ],
      table: {
        caption: 'Local agent failure modes and fixes',
        headers: ['Symptom', 'Root cause', 'Fix'],
        rows: [
          ['Client errors on startup or hangs on first message', 'Wrong base URL path or model ID', 'Use `http://127.0.0.1:8080/v1` and the exact ID from `/v1/models`'],
          ['Model ignores system prompt or forgets files', 'Server context too small; prompt truncation', 'Set `-c 16384` or `-c 32768` explicitly; watch prompt token counts'],
          ['Tool calls show up as raw text / XML', 'Missing `--jinja` (llama.cpp) or wrong tool parser (vLLM)', 'Add `--jinja`; set `--enable-auto-tool-choice --tool-call-parser` to the family parser'],
          ['Edits break braces or rename valid identifiers', 'Temperature or repeat penalty too high', 'Set temperature 0.1, top_p 0.9, repeat penalty 1.0–1.05'],
          ['Agent loops repeating the same command', 'Small model loses state, or tool results truncated', 'Raise context, reduce task scope, or move to a 30B-class tool-tuned model'],
          ['Autocomplete slow or blocks chat', 'One GPU serving both a big chat model and FIM model', 'Separate roles, use 7B FIM Q4, limit maxTokens, or run autocomplete only'],
          ['Ollama ignores requested context', 'Ollama context is per-model/per-request and often defaults low', 'Set `num_ctx` in API/modelfile or `OLLAMA_CONTEXT_LENGTH`; verify logs'],
        ],
      },
    },
  ],
  relatedModelSlugs: [
    'qwen2-5-coder-32b',
    'qwen2-5-coder-14b',
    'qwen2-5-coder-7b',
    'qwen3-coder-30b-a3b',
    'devstral-small-24b',
    'codestral-22b',
    'qwen3-32b',
    'deepseek-r1-distill-qwen-32b',
    'gpt-oss-20b',
    'qwen3-8b',
  ],
  relatedGuideSlugs: [
    'choosing-a-runtime',
    'quantization-explained',
    'vram-kv-cache-math',
  ],
};
