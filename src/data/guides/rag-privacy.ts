import type { GuideEntry } from '../../types/guide';

export const GUIDE_RAG_PRIVACY: GuideEntry = {
  slug: 'local-rag-and-privacy',
  title: 'Local RAG & Privacy: Building an Offline, Air-Gapped Retrieval Pipeline',
  subtitle:
    'Dense + sparse embeddings, cross-encoder reranking, chunking, vector stores, and how to prove your stack makes zero outbound connections.',
  category: 'Workflows',
  readingTimeMin: 16,
  updatedDate: '2026-12',
  summary:
    'How to build a fully local retrieval-augmented generation stack: ingest documents, chunk them intelligently, embed with bge-m3, nomic-embed-text-v1-5, or Qwen3-Embedding, store in Qdrant or Chroma, combine sparse and dense retrieval with reciprocal rank fusion, rerank with bge-reranker-v2-m3, and generate grounded answers with a local LLM. Includes Open WebUI deployment, air-gapped operation, and concrete commands to verify zero outbound telemetry.',
  keyTakeaways: [
    'A local RAG stack has six separable stages — ingest, chunk, embed, index, retrieve/rerank, generate — and you can verify and secure each one independently.',
    'bge-m3 is the best single-model default for multilingual hybrid retrieval because one forward pass yields dense, sparse (lexical), and multi-vector representations; Qwen3-Embedding-0.6B is the lightweight modern alternative and the 8B model is top-tier when GPU memory allows.',
    'Hybrid retrieval (dense + BM25/sparse, fused with Reciprocal Rank Fusion) followed by a cross-encoder reranker such as bge-reranker-v2-m3 is the highest-leverage quality upgrade for real-world questions.',
    'Chunking is where most RAG quality is won or lost: 256–512 token sections with 10–20% overlap, heading-aware boundaries, and preserved source metadata beat any embedding swap.',
    'Privacy is provable, not assumed: set offline flags, disable web search and telemetry, block egress at the firewall or run with `--network none`, then verify with `ss`, `tcpdump`, and a no-network smoke test.',
  ],
  sections: [
    {
      id: 'why-local-rag',
      heading: 'Why Local RAG?',
      paragraphs: [
        'Retrieval-augmented generation grounds a language model in your own documents. Instead of hoping the model memorized a policy PDF or a private API reference, you find the most relevant passages at query time and put them in the prompt. Most interesting documents — contracts, internal wikis, medical notes, credentials-adjacent runbooks, source code — are exactly the ones you cannot paste into a cloud RAG service.',
        'A local RAG pipeline replaces three cloud dependencies with local components: an embedding model (turns text into vectors), a vector database (stores and searches those vectors), and an LLM (writes the answer from retrieved passages). Optionally a cross-encoder reranker improves the shortlist. Every component runs on a laptop, a single GPU, or an air-gapped server.',
        '“Local” must still be audited. Libraries phone home for update checks, embedding models or tokenizers may download files on first use, front-ends enable web search or cloud APIs by default, and container images pull remote layers. The final section covers how to verify zero outbound traffic rather than assuming it.',
      ],
      bullets: [
        'Privacy: documents and questions never leave the machine.',
        'Offline/air-gapped: works with no internet, useful for field, clinical, legal, and secure environments.',
        'Cost and control: no per-token or per-seat API fees; pin exact model versions and prompts.',
        'Compliance: data residency and retention are whatever your disk policy says they are.',
      ],
    },
    {
      id: 'pipeline-architecture',
      heading: 'The Six-Stage Local RAG Pipeline',
      paragraphs: [
        'A robust pipeline has two paths: an ingestion path that runs once per document (or when files change) and a query path that runs on every question. Keeping them separate makes debugging tractable: you can test retrieval quality with fixed queries before changing the generator model, and vice versa.',
        'Ingestion: parse PDFs, Markdown, HTML, DOCX, code, and transcripts into plain text while preserving metadata (title, section path, URL, page number, dates, ACL tags). Clean boilerplate headers/footers and tables carefully. Deduplicate near-identical documents. Chunk the text (see chunking section) and attach metadata to every chunk.',
        'Indexing: embed each chunk with a dense model; optionally also produce sparse lexical weights or BM25 statistics. Store vectors plus payload in a vector database with an index (HNSW or IVF) for fast approximate nearest-neighbor search. Persist the embedding model name and version alongside the collection, because vectors from different models are incompatible.',
        'Query: embed the user question with the same model (respecting query-side instructions/prefixes), retrieve top-k candidates with dense search and top-k with sparse/keyword search, fuse the ranked lists with Reciprocal Rank Fusion, rerank the fused top 20–50 with a cross-encoder, take the best 4–8 chunks, and construct a prompt that tells the LLM to answer only from the provided sources and cite chunk IDs. The generator can be any local model — a small Qwen3-8B for speed or a 32B model for complex synthesis.',
      ],
      table: {
        caption: 'Components of a local RAG stack and sensible defaults',
        headers: ['Stage', 'Local component', 'Default recommendation'],
        rows: [
          ['Parse / ingest', 'unstructured, pymupdf, markdown-it, docling', 'Preserve headings and page numbers; strip nav chrome'],
          ['Chunk', 'Custom script / LangChain text splitters', 'Heading-aware 256–512 token chunks with 10–20% overlap'],
          ['Dense embed', 'bge-m3, Qwen3-Embedding-0.6B/8B, nomic-embed-text-v1.5', 'bge-m3 for multilingual hybrid, Qwen3-Embedding-0.6B for low RAM'],
          ['Sparse search', 'bge-m3 sparse output, BM25, or Qdrant sparse vectors', 'Use sparse for exact names, IDs, error codes, acronyms'],
          ['Vector store', 'Qdrant, Chroma, LanceDB, pgvector', 'Qdrant for hybrid+filtering; Chroma for a quick single-node start'],
          ['Rerank', 'bge-reranker-v2-m3 cross-encoder', 'Rerank top 30 → keep top 5–8'],
          ['Generate', 'Qwen3-8B / Qwen3-32B / Qwen3-4B local LLM', 'Grounded prompt with citations; temperature 0–0.2'],
        ],
      },
    },
    {
      id: 'embedding-and-rerank-models',
      heading: 'Embedding and Reranking Models',
      paragraphs: [
        'Embedding quality dominates retrieval quality. The field has converged on a handful of strong open models, and the choice is mostly about multilingual coverage, context length, memory, and whether you want hybrid sparse+dense from one model.',
        'BAAI bge-m3 (568M parameters, XLM-RoBERTa-large backbone) is the workhorse for hybrid retrieval: output_dim 1024, max sequence length 8192, 100+ languages, and a single forward pass can return dense vectors, sparse lexical weights, and ColBERT-style multi-vector representations. This makes it ideal when documents mix languages, codes, and natural language and when you want hybrid search without maintaining a separate BM25 index. Run it in FP16 (~1.1 GB) on GPU; CPU works for small collections but is slow.',
        'nomic-embed-text-v1.5 is a compact 137M-parameter English-focused model with 768 dimensions and 8192-token context. It supports Matryoshka Representation Learning, so you can truncate embeddings to 256 or 64 dimensions for cheaper storage with modest quality loss. It requires task prefixes (`search_document:` for passages, `search_query:` for queries), and its weights are trained for retrieval and long-document search rather than classification.',
        'Qwen3-Embedding comes in 0.6B, 4B, and 8B sizes with 32K context and 100+ languages, strong multilingual MTEB results, and instruction-aware queries. Qwen3-Embedding-0.6B produces 1024-dimensional vectors and fits comfortably on a laptop (~1.2 GB FP16), while Qwen3-Embedding-8B produces 4096 dimensions and is top-tier for difficult retrieval but needs roughly 16 GB in BF16 (8 GB FP8/Q8) and is slow on CPU. Both support MRL dimension truncation.',
        'Reranking is a second-stage relevance model. bge-reranker-v2-m3 is a multilingual cross-encoder (568M parameters) that reads the query and each candidate passage together and outputs a relevance score. Unlike embedding dot products, which compare independently encoded vectors, a cross-encoder can model nuanced relevance. Score 20–50 candidates per query; it is fast on GPU (~1–3 ms per pair in batch) but too slow for naïve full-corpus scanning.',
      ],
      table: {
        caption: 'Embedding and reranking models for local RAG',
        headers: ['Model', 'Params', 'Dims / output', 'Context', 'Strengths', 'Memory (FP16)'],
        rows: [
          ['bge-m3', '568M', '1024 dense + sparse + ColBERT', '8,192', 'Multilingual hybrid retrieval from one model', '~1.1 GB'],
          ['nomic-embed-text-v1.5', '137M', '768 (MRL to 64)', '8,192', 'Tiny, fast English embeddings; long docs', '~0.3 GB'],
          ['qwen3-embedding-0-6b', '0.6B', '1024 (MRL 32–1024)', '32,768', 'Modern multilingual, laptop-friendly, instruction-aware', '~1.2 GB'],
          ['qwen3-embedding-8b', '8B', '4096 (MRL 32–4096)', '32,768', 'Top-tier multilingual retrieval quality', '~16 GB (8 GB FP8)'],
          ['bge-reranker-v2-m3', '568M', 'Single relevance score', '8,192', 'Multilingual cross-encoder reranking', '~1.1 GB'],
        ],
      },
      callout: {
        kind: 'tip',
        title: 'Query/document symmetry and prefixes',
        body: 'Many embedding models are asymmetric: queries and passages are encoded differently. Nomic v1.5 needs `search_query:` and `search_document:` prefixes; Qwen3-Embedding supports an instruction prefix on queries. Mismatched prefixes silently hurt recall more than model choice does.',
      },
    },
    {
      id: 'chunking-strategies',
      heading: 'Chunking Strategies That Actually Work',
      paragraphs: [
        'Chunking determines what can be retrieved. Chunks that are too large dilute the embedding and waste prompt tokens; chunks that are too small lose context and split answers across boundaries. There is no universal size, but document type and question type give clear starting points.',
        'Fixed-size token windows are simple and reproducible: split into 256–512 token chunks with 10–20% overlap so a sentence straddling a boundary appears intact in at least one chunk. Percent overlap is measured in tokens, not characters, when using model tokenizers; for code or tables, split on structural boundaries instead.',
        'Recursive/structural chunking splits on the largest semantic boundary that fits — headings, then paragraphs, then sentences, then words. For Markdown, HTML, and technical documentation this preserves section hierarchy and lets you prepend a breadcrumb (`Manual > Billing > Refunds`) to each chunk. For code, split per function/class and include the file path and signature in metadata.',
        'Semantic chunking embeds sentences and starts a new chunk when adjacent embeddings diverge beyond a threshold. It adapts to topic shifts but costs an embedding pass at ingest and can produce uneven sizes. Parent–child (“small-to-big”) retrieval indexes small chunks (128–256 tokens) for precise matching but returns their larger parent section (1–2K tokens) to the LLM for context. Late chunking embeds the full long document with a long-context model and then pools token embeddings per chunk, preserving cross-chunk context; it requires a long-context embedding model such as bge-m3 or Qwen3-Embedding.',
        'Regardless of method, store rich metadata per chunk: document ID, title, section path, page/line numbers, source URI, modification time, and any access-control label. Metadata enables filtering before vector search and precise citations after generation.',
      ],
      table: {
        caption: 'Chunking recipes by content type',
        headers: ['Content', 'Chunk size', 'Overlap', 'Boundary rule', 'Notes'],
        rows: [
          ['FAQs / support tickets', '128–256 tokens', '20 tokens', 'Per Q&A pair', 'Keep question with answer; one chunk per resolved ticket'],
          ['Prose / policies / manuals', '256–512 tokens', '10–20%', 'Headings → paragraphs → sentences', 'Prepend section breadcrumb to each chunk'],
          ['Technical docs / API refs', '300–600 tokens', '10%', 'Headings and code fences', 'Never split a table or fenced code block mid-way'],
          ['Source code', 'Whole function/class', '0', 'AST / function boundaries', 'Include repo path, language, signature in chunk header'],
          ['Long reports / books', 'Small-to-big: 128–256 children', '10%', 'Section parent 1–2K tokens', 'Retrieve children, feed parent to LLM'],
          ['Transcripts / meetings', '256–384 tokens', '15%', 'Speaker turns / time windows', 'Include timestamps and speaker names'],
        ],
      },
    },
    {
      id: 'vector-stores-and-hybrid-search',
      heading: 'Vector Stores, Hybrid Search, and Reranking',
      paragraphs: [
        'Qdrant is a strong default for local RAG: a single Rust binary or Docker container, HNSW indexing, payload filters, sparse-vector support for hybrid retrieval, and multi-vector/ColBERT support. It runs comfortably on a laptop and stores collections on disk with snapshots. Chroma is the fastest way to get an embedded persistent store in Python with almost no operations overhead, ideal for prototypes and single-user tools; its filtering and hybrid features are simpler than Qdrant’s. LanceDB is an embedded columnar store with good disk-based scaling and full-text search, useful when you want zero server processes. pgvector works well if you already run Postgres and want SQL joins with metadata.',
        'Pure dense retrieval misses exact identifiers, rare error codes, version numbers, and acronyms that embeddings blur. Hybrid retrieval runs dense vector search and a lexical/sparse search in parallel, then fuses the ranked lists. Reciprocal Rank Fusion (RRF) is the standard fusion method: for each document d, `RRF(d) = Σ 1 / (k + rank_i(d))` over each retriever i, with `k = 60` by default. RRF needs no score calibration and is robust when dense similarities and BM25 scores live on different scales. With bge-m3 you can use its sparse output as the lexical side; otherwise pair dense search with BM25 or Qdrant’s sparse vectors generated by a BM25/SPLADE model.',
        'After fusion, rerank the top 20–50 candidates with bge-reranker-v2-m3. Cross-encoder scores are calibrated per query-passage pair and let you keep only passages above a relevance threshold, reducing hallucination. If the top reranked score is below threshold, have the system say “not found in the provided documents” instead of letting the LLM guess. Optionally apply MMR (maximal marginal relevance) diversity to avoid feeding five near-duplicate chunks.',
        'Finally, instruct the generator to answer only from context, cite chunk IDs, and admit when context is insufficient. Keep temperature low (0–0.2). Even a 4B–8B local model produces excellent grounded answers when the retrieved context is relevant and well formatted.',
      ],
      codeBlock: {
        label: 'Python: bge-m3 hybrid retrieval + RRF + bge-reranker-v2-m3',
        language: 'python',
        code: `from FlagEmbedding import BGEM3FlagModel, FlagReranker

# Runs fully offline once weights are present locally (use local paths)
embedder = BGEM3FlagModel("BAAI/bge-m3", use_fp16=True)
reranker = FlagReranker("BAAI/bge-reranker-v2-m3", use_fp16=True)

query = "What is the refund window for enterprise plans?"
chunks = [
    "Enterprise plans may request a refund within 30 days of the invoice date.",
    "Individual plans are billed monthly and are non-refundable after 14 days.",
    "Refunds are processed to the original payment method within 5 business days.",
]

# One forward pass -> dense, sparse, and ColBERT vectors for chunks & query
out = embedder.encode(chunks, return_dense=True, return_sparse=True, return_colbert_vecs=False)
q = embedder.encode([query], return_dense=True, return_sparse=True, return_colbert_vecs=False)

# Dense scores + lexical overlap scores (stand-ins for stored index lookups)
dense = (q["dense_vecs"] @ out["dense_vecs"].T)[0]
sparse = [
    sum(min(q["lexical_weights"][i].get(t, 0), w) for t, w in c.items())
    for c in out["lexical_weights"]
]

def ranked(scores):
    return sorted(range(len(scores)), key=lambda i: scores[i], reverse=True)

# Reciprocal Rank Fusion (k = 60)
def rrf(rank_lists, k=60):
    scores = {}
    for ranks in rank_lists:
        for pos, idx in enumerate(ranks):
            scores[idx] = scores.get(idx, 0.0) + 1.0 / (k + pos + 1)
    return sorted(scores, key=scores.get, reverse=True)

fused = rrf([ranked(dense), ranked(sparse)])
top_candidates = [chunks[i] for i in fused[:20]]

# Cross-encoder rerank of the fused shortlist
pairs = [[query, chunk] for chunk in top_candidates]
rerank_scores = reranker.compute_score(pairs, normalize=True)
best = sorted(zip(top_candidates, rerank_scores), key=lambda x: x[1], reverse=True)[:3]
for text, score in best:
    print(f"{score:.3f}  {text}")`,
      },
    },
    {
      id: 'open-webui-and-stack',
      heading: 'Open WebUI, Qdrant, and a Self-Contained Stack',
      paragraphs: [
        'Open WebUI is the fastest path to a usable local RAG interface: upload documents into Knowledge collections, choose an embedding model, and chat with citations, with multi-user accounts and document permissions. Under the hood it uses Chroma by default and can be pointed at Qdrant for larger collections. It labels itself a front-end: the actual embeddings come from Ollama or a configured OpenAI-compatible embedding endpoint, and generation comes from Ollama, llama.cpp, vLLM, or another connected engine.',
        'For a privacy-sensitive deployment, pin image versions or digests that you have verified, mount a local data volume, and start the stack with no external network reachability. The compose file below runs Qdrant and Open WebUI on a private Docker network and exposes only localhost ports; Ollama runs on the host or as another service on the same network. Because the containers cannot reach the internet, the practical air-gap test is a host-level egress firewall or a separate network namespace — both covered in the verification section.',
        'Open WebUI environment switches worth setting: disable web search and web loaders (`ENABLE_RAG_WEB_SEARCH=false`), disable telemetry (`ANONYMIZED_TELEMETRY=false`, `DO_NOT_TRACK=true`), and avoid configuring external API keys. Keep the built-in update check behind your firewall rules or disable it in the admin settings. Configure `VECTOR_DB=qdrant` and `QDRANT_URI=http://qdrant:6333` before ingesting if you want Qdrant storage from the start, because migrating collections later requires re-embedding.',
      ],
      codeBlock: {
        label: 'docker-compose.yml: Open WebUI + Qdrant with telemetry off',
        language: 'yaml',
        code: `services:
  qdrant:
    image: qdrant/qdrant:v1.12.4
    restart: unless-stopped
    volumes:
      - ./qdrant_storage:/qdrant/storage
    networks: [ragnet]

  open-webui:
    image: ghcr.io/open-webui/open-webui:v0.6.5
    restart: unless-stopped
    depends_on: [qdrant]
    ports:
      - "127.0.0.1:3000:8080"
    environment:
      # Point generation at a local Ollama or OpenAI-compatible server
      OLLAMA_BASE_URL: http://host.docker.internal:11434
      # Disable cloud features and analytics
      ENABLE_RAG_WEB_SEARCH: "false"
      ENABLE_WEB_SEARCH: "false"
      ANONYMIZED_TELEMETRY: "false"
      DO_NOT_TRACK: "true"
      # Vector DB and embedding backend
      VECTOR_DB: qdrant
      QDRANT_URI: http://qdrant:6333
      RAG_EMBEDDING_ENGINE: ollama
      RAG_EMBEDDING_MODEL: bge-m3
      # Offline Hugging Face behavior for any in-process models
      HF_HUB_OFFLINE: "1"
      TRANSFORMERS_OFFLINE: "1"
    volumes:
      - ./open_webui_data:/app/backend/data
    extra_hosts:
      - "host.docker.internal:host-gateway"
    networks: [ragnet]

networks:
  ragnet:
    driver: bridge
    internal: true`,
      },
      callout: {
        kind: 'note',
        title: 'Internal network still needs a published path for the UI',
        body: 'Docker’s `internal: true` network blocks outbound internet from containers. Docker still publishes `127.0.0.1:3000` on the host, so your browser can reach the UI while the containers themselves cannot reach the internet.',
      },
    },
    {
      id: 'zero-telemetry-verification',
      heading: 'Verifying Zero Outbound Telemetry',
      paragraphs: [
        'You do not need to trust privacy claims. Verify at three levels: configuration (offline flags and disabled features), network observation (what connections are attempted), and enforcement (an egress policy that blocks anything unexpected). Execute the pipeline end-to-end with the network blocked to prove it does not depend on the internet.',
        'Configuration: after downloading models, set `HF_HUB_OFFLINE=1` and `TRANSFORMERS_OFFLINE=1` in the environment of every process that loads Hugging Face models (FlagEmbedding, sentence-transformers, vLLM offline scripts). For Ollama, pull models ahead of time and point clients at `127.0.0.1`; avoid `ollama pull` during air-gapped runs. Disable Open WebUI web search, external API connections, and telemetry as shown above. In Python, set `HF_HUB_DISABLE_TELEMETRY=1` and avoid code that calls `huggingface_hub` online at inference time. Pin model revisions and verify checksums, then copy the cache directory to the air-gapped host.',
        'Observation: check active sockets with `ss -tupn` or `lsof -i -P -n` while idle and while answering a question; capture packets with `tcpdump -i any -n "tcp and not host 127.0.0.1 and not host ::1"` (or `udp and not port 53` if you run a local resolver; note that DNS queries to a local router still leave the host). Check browser DevTools Network tab for the Open WebUI UI itself, since front-end analytics load from the browser, not the container. Also check systemd journals and container logs for failed outbound requests.',
        'Enforcement is stronger than observation: add default-deny egress rules for the relevant user/container/cgroup, or simply run the query path in a Linux network namespace with no interfaces (`unshare -n`) or a Docker container with `--network none`. If embedding, retrieval, reranking, and generation all complete inside that namespace, you have proved the runtime needs no internet. Keep a separate online maintenance step for updates, then move artifacts by checksummed transfer. For strict environments, document the firewall rules and capture files as evidence.',
      ],
      table: {
        caption: 'Privacy verification checklist',
        headers: ['Check', 'Command / action', 'What it proves'],
        rows: [
          ['Active sockets', '`ss -tupn` / `lsof -i -P -n`', 'No unexpected remote connections while idle'],
          ['Packet capture', '`sudo tcpdump -i any -n "tcp and not host 127.0.0.1"`', 'Shows any actual outbound request during ingest/query'],
          ['Bare-network run', '`unshare -n -- bash -c "<pipeline>"`', 'Pipeline completes with zero network interfaces'],
          ['Offline HF flags', '`HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1 HF_HUB_DISABLE_TELEMETRY=1`', 'Model libraries use only local cache'],
          ['UI telemetry', 'Browser DevTools Network tab; Open WebUI env flags', 'No front-end analytics or cloud widgets'],
          ['Egress policy', 'nftables/ufw default-deny; Docker `internal: true` network', 'Kernel-level enforcement, not just config'],
          ['Air-gap smoke test', 'Disconnect interface; upload, embed, ask, get cited answer', 'End-to-end offline functionality'],
        ],
      },
      codeBlock: {
        label: 'Verify and enforce offline operation on Linux',
        language: 'bash',
        code: `# 1) Download all models and documents during a maintenance window,
#    then set offline flags for runtime
export HF_HUB_OFFLINE=1
export TRANSFORMERS_OFFLINE=1
export HF_HUB_DISABLE_TELEMETRY=1

# 2) Observe sockets while the RAG server is running
ss -tupn
sudo tcpdump -i any -n 'tcp and not host 127.0.0.1 and not host ::1' -c 20

# 3) Run the query pipeline with no network namespaces at all
unshare -n -- env HF_HUB_OFFLINE=1 python rag_query.py \\
  "Summarize our refund policy with citations"

# 4) Run a one-off container with no network (non-server jobs)
docker run --rm --network none \\
  -v "$PWD/models:/models:ro" -v "$PWD/docs:/docs:ro" \\
  rag-worker:local python /app/ingest.py /docs

# 5) Optional: audit HTTP-ish DNS lookups from the host while idle
sudo tcpdump -i any -n 'udp port 53' -c 10

# 6) Firewall default-deny example (nftables) — adapt to your host
#    Drop outbound from the service group except loopback and LAN model host
sudo nft add table inet rag_egress
sudo nft add chain inet rag_egress out '{ type filter hook output priority 0; policy drop; }'
sudo nft add rule inet rag_egress out oif lo accept
sudo nft add rule inet rag_egress out ip daddr 192.168.1.0/24 accept
sudo nft add rule inet rag_egress out ct state established,related accept`,
      },
      callout: {
        kind: 'warning',
        title: 'The classic leak is the maintenance step',
        body: 'Most “offline” stacks leak through update checks, `ollama pull`, Hugging Face downloads on first use, or a browser tab loading remote assets. Do all downloads explicitly, then verify with packets captured while actually using the system.',
      },
    },
  ],
  relatedModelSlugs: [
    'bge-m3',
    'nomic-embed-text-v1-5',
    'qwen3-embedding-8b',
    'qwen3-embedding-0-6b',
    'bge-reranker-v2-m3',
    'qwen3-8b',
    'qwen3-32b',
    'qwen2-5-vl-7b',
    'qwen3-4b',
  ],
  relatedGuideSlugs: [
    'choosing-a-runtime',
    'local-coding-agents',
    'vram-kv-cache-math',
  ],
};
