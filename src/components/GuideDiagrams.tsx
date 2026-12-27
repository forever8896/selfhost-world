export interface GuideCoverPlate {
  src: string;
  alt: string;
  plateNo: string;
  caption: string;
}

export const GUIDE_COVER_PLATES: Record<string, GuideCoverPlate> = {
  'quantization-explained': {
    src: '/art/guides/quantization.webp',
    alt: 'Editorial architectural plate illustrating model weight quantization from FP16 down to compact integer tiers.',
    plateNo: '01',
    caption: 'Weight quantization ladder: compressing floating-point tensors into consumer VRAM budgets.',
  },
  'vram-kv-cache-math': {
    src: '/art/guides/vram-kv-cache.webp',
    alt: 'Editorial architectural plate illustrating VRAM allocation across model weights, KV cache growth, and GPU ceilings.',
    plateNo: '02',
    caption: 'Memory budget anatomy: balancing static weights, growing KV cache, and runtime buffers.',
  },
  'choosing-a-runtime': {
    src: '/art/guides/runtimes.webp',
    alt: 'Editorial architectural plate comparing local LLM inference runtimes across desktop and server stacks.',
    plateNo: '03',
    caption: 'Inference runtime landscape: matching llama.cpp, MLX, Ollama, and vLLM to your hardware.',
  },
  'local-coding-agents': {
    src: '/art/guides/coding-agents.webp',
    alt: 'Editorial architectural plate depicting local coding agents working across terminals and repositories.',
    plateNo: '04',
    caption: 'Autonomous local coding: pairing tool-calling models with terminal and editor loops.',
  },
  'local-rag-and-privacy': {
    src: '/art/guides/rag-privacy.webp',
    alt: 'Editorial architectural plate depicting air-gapped document indexing and private local retrieval.',
    plateNo: '05',
    caption: 'Private document retrieval: local embeddings, vector stores, and zero-egress workflows.',
  },
  'multi-gpu-and-offloading': {
    src: '/art/guides/multi-gpu.webp',
    alt: 'Editorial architectural plate depicting multi-GPU tensor splitting and host RAM offloading.',
    plateNo: '06',
    caption: 'Scaling beyond one card: layer splitting, PCIe bandwidth, and hybrid CPU offloading.',
  },
};

const QUANTIZATION_TIERS = [
  {
    id: 'fp16',
    label: 'FP16',
    sublabel: '16.0 bpw · baseline',
    gb: 16.0,
    pct: 100,
    color: 'var(--ultra)',
    note: '16.0 GB · 100%',
    highlight: false,
  },
  {
    id: 'q8',
    label: 'Q8_0',
    sublabel: '8.5 bpw · near-lossless',
    gb: 8.5,
    pct: 53,
    color: 'var(--ochre)',
    note: '8.5 GB · 53%',
    highlight: false,
  },
  {
    id: 'q4',
    label: 'Q4_K_M',
    sublabel: '4.9 bpw · Sweet Spot',
    gb: 4.9,
    pct: 31,
    color: 'var(--forest)',
    note: '4.9 GB · 31%',
    highlight: true,
  },
  {
    id: 'iq2',
    label: 'IQ2_XS',
    sublabel: '2.6 bpw · extreme',
    gb: 2.6,
    pct: 16,
    color: 'var(--signal)',
    note: '2.6 GB · 16%',
    highlight: false,
  },
];

export function QuantizationDiagram() {
  const chartLeft = 186;
  const chartWidth = 396;
  const maxGb = 16;
  const rowStartY = 66;
  const rowStep = 52;
  const barHeight = 30;
  const ticks = [0, 4, 8, 12, 16];

  return (
    <div
      tabIndex={0}
      role="region"
      aria-label="Quantization memory footprint diagram"
      className="thin-scrollbar overflow-x-auto focus-visible:outline-2 focus-visible:outline-[var(--link-wiki)]"
    >
      <svg
        viewBox="0 0 760 330"
        role="img"
        aria-label="Quantization memory compression from FP16 to IQ2_XS for an 8B model"
        className="block h-auto w-full min-w-[640px]"
      >
        <g id="layer-grid">
          <rect
            x="1"
            y="1"
            width="758"
            height="328"
            rx="12"
            fill="var(--bg-surface)"
            stroke="var(--border-hairline)"
            strokeWidth="1"
          />
          <text
            x="24"
            y="36"
            fill="var(--text-primary)"
            fontFamily="var(--font-display)"
            fontSize="16"
            fontWeight="700"
          >
            8B Dense Model Weight Footprint by Precision Tier
          </text>
          <text
            x="736"
            y="36"
            textAnchor="end"
            fill="var(--text-muted)"
            fontFamily="var(--font-mono)"
            fontSize="13"
          >
            GB (DECIMAL)
          </text>

          {ticks.map((gb) => {
            const x = chartLeft + (gb / maxGb) * chartWidth;
            return (
              <g key={gb}>
                <line
                  x1={x}
                  y1={54}
                  x2={x}
                  y2={268}
                  stroke="var(--border-hairline)"
                  strokeWidth="1"
                  strokeDasharray={gb === 0 || gb === maxGb ? undefined : '3 4'}
                />
                <text
                  x={x}
                  y={288}
                  textAnchor="middle"
                  fill="var(--text-muted)"
                  fontFamily="var(--font-mono)"
                  fontSize="13"
                >
                  {gb} GB
                </text>
              </g>
            );
          })}
        </g>

        <g id="layer-bars">
          {QUANTIZATION_TIERS.map((tier, index) => {
            const y = rowStartY + index * rowStep;
            const width = (tier.gb / maxGb) * chartWidth;
            return (
              <g key={tier.id}>
                <rect
                  x={chartLeft}
                  y={y}
                  width={chartWidth}
                  height={barHeight}
                  rx="6"
                  fill="var(--bg-subtle)"
                />
                <rect
                  x={chartLeft}
                  y={y}
                  width={width}
                  height={barHeight}
                  rx="6"
                  fill={tier.color}
                />
                {tier.highlight ? (
                  <rect
                    x={chartLeft - 2}
                    y={y - 2}
                    width={width + 4}
                    height={barHeight + 4}
                    rx="8"
                    fill="none"
                    stroke="var(--forest)"
                    strokeWidth="1.5"
                    strokeOpacity="0.45"
                  />
                ) : null}
              </g>
            );
          })}
        </g>

        <g id="layer-annotations">
          {QUANTIZATION_TIERS.map((tier, index) => {
            const y = rowStartY + index * rowStep;
            return (
              <g key={tier.id}>
                <text
                  x="24"
                  y={y + 13}
                  fill="var(--text-primary)"
                  fontFamily="var(--font-mono)"
                  fontSize="14"
                  fontWeight="700"
                >
                  {tier.label}
                </text>
                <text
                  x="24"
                  y={y + 29}
                  fill={tier.highlight ? 'var(--forest)' : 'var(--text-muted)'}
                  fontFamily="var(--font-sans)"
                  fontSize="13"
                  fontWeight={tier.highlight ? '600' : '400'}
                >
                  {tier.sublabel}
                </text>
                <text
                  x={chartLeft + chartWidth + 16}
                  y={y + 20}
                  fill={tier.highlight ? 'var(--forest)' : 'var(--text-primary)'}
                  fontFamily="var(--font-mono)"
                  fontSize="13"
                  fontWeight={tier.highlight ? '700' : '600'}
                >
                  {tier.note}
                </text>
              </g>
            );
          })}

          <line
            x1="24"
            y1="300"
            x2="736"
            y2="300"
            stroke="var(--border-hairline)"
            strokeWidth="1"
            strokeOpacity="0.6"
          />
          <text
            x="24"
            y="318"
            fill="var(--text-secondary)"
            fontFamily="var(--font-sans)"
            fontSize="13"
          >
            Memory headroom ruler (0 to 16 GB). Sizes exclude KV cache and runtime compute buffers.
          </text>
        </g>
      </svg>
    </div>
  );
}

const VRAM_COLUMNS = [
  {
    id: 'ctx-8k',
    label: '8K Context',
    sublabel: 'BF16 KV',
    weights: 12.0,
    kv: 1.0,
    overhead: 1.5,
    totalLabel: '14.5 GB',
    statusLabel: '9.5 GB free',
    overflow: false,
  },
  {
    id: 'ctx-32k',
    label: '32K Context',
    sublabel: 'BF16 KV',
    weights: 12.0,
    kv: 4.0,
    overhead: 1.5,
    totalLabel: '17.5 GB',
    statusLabel: '6.5 GB free',
    overflow: false,
  },
  {
    id: 'ctx-128k-fp16',
    label: '128K FP16 KV',
    sublabel: '16.0 GB cache',
    weights: 12.0,
    kv: 16.0,
    overhead: 1.5,
    totalLabel: '29.5 GB',
    statusLabel: 'OOM +5.5 GB',
    overflow: true,
  },
  {
    id: 'ctx-128k-q8',
    label: '128K Q8 KV',
    sublabel: '8.5 GB cache',
    weights: 12.0,
    kv: 8.5,
    overhead: 1.5,
    totalLabel: '22.0 GB',
    statusLabel: '2.0 GB free',
    overflow: false,
  },
];

export function VramKvCacheDiagram() {
  const maxGb = 32;
  const ceilingGb = 24;
  const baseLineY = 248;
  const chartHeight = 160;
  const gbToY = (gb: number) => baseLineY - (gb / maxGb) * chartHeight;
  const gbToH = (gb: number) => (gb / maxGb) * chartHeight;
  const ceilingY = gbToY(ceilingGb);

  const colWidth = 92;
  const colPositions = [92, 222, 352, 482];
  const yTicks = [0, 8, 16, 24, 32];

  return (
    <div
      tabIndex={0}
      role="region"
      aria-label="24 GB VRAM and KV cache budget diagram"
      className="thin-scrollbar overflow-x-auto focus-visible:outline-2 focus-visible:outline-[var(--link-wiki)]"
    >
      <svg
        viewBox="0 0 760 344"
        role="img"
        aria-label="24 GB VRAM allocation across model weights, KV cache at 8K vs 32K vs 128K context, and overhead"
        className="block h-auto w-full min-w-[640px]"
      >
        <g id="layer-ceiling">
          <rect
            x="1"
            y="1"
            width="758"
            height="342"
            rx="12"
            fill="var(--bg-surface)"
            stroke="var(--border-hairline)"
            strokeWidth="1"
          />
          <text
            x="24"
            y="36"
            fill="var(--text-primary)"
            fontFamily="var(--font-display)"
            fontSize="16"
            fontWeight="700"
          >
            24 GB VRAM Budget: Weights + KV Cache + Overhead
          </text>
          <text
            x="736"
            y="36"
            textAnchor="end"
            fill="var(--text-muted)"
            fontFamily="var(--font-mono)"
            fontSize="13"
          >
            12 GB WEIGHTS · 1.5 GB OVERHEAD
          </text>

          {yTicks.map((gb) => {
            const y = gbToY(gb);
            const isCeiling = gb === ceilingGb;
            return (
              <g key={gb}>
                <line
                  x1="76"
                  y1={y}
                  x2={isCeiling ? '592' : '736'}
                  y2={y}
                  stroke={isCeiling ? 'var(--signal)' : 'var(--border-hairline)'}
                  strokeWidth={isCeiling ? '1.75' : '1'}
                  strokeDasharray={isCeiling ? '6 4' : gb === 0 ? undefined : '3 4'}
                />
                <text
                  x="66"
                  y={y + 5}
                  textAnchor="end"
                  fill={isCeiling ? 'var(--signal)' : 'var(--text-muted)'}
                  fontFamily="var(--font-mono)"
                  fontSize="13"
                  fontWeight={isCeiling ? '700' : '400'}
                >
                  {gb} GB
                </text>
              </g>
            );
          })}

          <rect
            x="598"
            y={ceilingY - 12}
            width="136"
            height="24"
            rx="5"
            fill="var(--bg-surface)"
            stroke="var(--signal)"
            strokeWidth="1.25"
          />
          <text
            x="666"
            y={ceilingY + 4.5}
            textAnchor="middle"
            fill="var(--signal)"
            fontFamily="var(--font-mono)"
            fontSize="13"
            fontWeight="700"
          >
            24 GB Ceiling
          </text>
        </g>

        <g id="layer-columns">
          {VRAM_COLUMNS.map((col, idx) => {
            const x = colPositions[idx];
            const centerX = x + colWidth / 2;

            const weightsH = gbToH(col.weights);
            const weightsY = baseLineY - weightsH;

            const kvH = gbToH(col.kv);
            const kvY = weightsY - kvH;

            const overheadH = gbToH(col.overhead);
            const overheadY = kvY - overheadH;

            const totalGb = col.weights + col.kv + col.overhead;
            const freeGb = Math.max(0, ceilingGb - totalGb);
            const freeH = gbToH(freeGb);
            const freeY = ceilingY;

            // Keep tight-margin labels (like 22.0 GB just under the 24 GB ceiling)
            // cleanly above the dashed ceiling line so text never intersects strokes.
            const nearCeiling = !col.overflow && totalGb > ceilingGb - 4;
            const totalLabelY = nearCeiling ? ceilingY - 10 : Math.max(76, overheadY - 10);

            return (
              <g key={col.id}>
                {freeGb > 0 ? (
                  <rect
                    x={x}
                    y={freeY}
                    width={colWidth}
                    height={freeH}
                    fill="var(--bg-subtle)"
                    stroke="var(--border-hairline)"
                    strokeWidth="1"
                  />
                ) : null}

                <rect
                  x={x}
                  y={weightsY}
                  width={colWidth}
                  height={weightsH}
                  fill="var(--forest)"
                />
                <rect
                  x={x}
                  y={kvY}
                  width={colWidth}
                  height={kvH}
                  fill="var(--ochre)"
                />
                <rect
                  x={x}
                  y={overheadY}
                  width={colWidth}
                  height={overheadH}
                  fill="var(--ultra)"
                />

                {col.overflow ? (
                  <rect
                    x={x}
                    y={overheadY}
                    width={colWidth}
                    height={ceilingY - overheadY}
                    fill="none"
                    stroke="var(--signal)"
                    strokeWidth="2"
                  />
                ) : null}

                <rect
                  x={centerX - 34}
                  y={totalLabelY - 13}
                  width="68"
                  height="17"
                  rx="4"
                  fill={nearCeiling || col.overflow ? 'var(--bg-surface)' : 'var(--bg-subtle)'}
                />
                <text
                  x={centerX}
                  y={totalLabelY}
                  textAnchor="middle"
                  fill={col.overflow ? 'var(--signal)' : 'var(--text-primary)'}
                  fontFamily="var(--font-mono)"
                  fontSize="13"
                  fontWeight="700"
                >
                  {col.totalLabel}
                </text>

                <text
                  x={centerX}
                  y="270"
                  textAnchor="middle"
                  fill="var(--text-primary)"
                  fontFamily="var(--font-display)"
                  fontSize="13"
                  fontWeight="700"
                >
                  {col.label}
                </text>
                <text
                  x={centerX}
                  y="288"
                  textAnchor="middle"
                  fill={col.overflow ? 'var(--signal)' : 'var(--text-secondary)'}
                  fontFamily="var(--font-mono)"
                  fontSize="12.5"
                  fontWeight={col.overflow ? '700' : '400'}
                >
                  {col.statusLabel}
                </text>
              </g>
            );
          })}
        </g>

        <g id="layer-legend">
          <line
            x1="24"
            y1="302"
            x2="736"
            y2="302"
            stroke="var(--border-hairline)"
            strokeWidth="1"
          />
          <g transform="translate(24, 314)">
            <rect x="0" y="0" width="12" height="12" rx="3" fill="var(--forest)" />
            <text x="18" y="11" fill="var(--text-secondary)" fontFamily="var(--font-sans)" fontSize="13">
              Model Weights
            </text>

            <rect x="128" y="0" width="12" height="12" rx="3" fill="var(--ochre)" />
            <text x="146" y="11" fill="var(--text-secondary)" fontFamily="var(--font-sans)" fontSize="13">
              KV Cache
            </text>

            <rect x="228" y="0" width="12" height="12" rx="3" fill="var(--ultra)" />
            <text x="246" y="11" fill="var(--text-secondary)" fontFamily="var(--font-sans)" fontSize="13">
              Runtime Overhead
            </text>

            <rect
              x="380"
              y="0"
              width="12"
              height="12"
              rx="3"
              fill="var(--bg-subtle)"
              stroke="var(--border-hairline)"
              strokeWidth="1"
            />
            <text x="398" y="11" fill="var(--text-secondary)" fontFamily="var(--font-sans)" fontSize="13">
              Free Headroom
            </text>

            <line
              x1="514"
              y1="6"
              x2="536"
              y2="6"
              stroke="var(--signal)"
              strokeWidth="2"
              strokeDasharray="4 3"
            />
            <text x="542" y="11" fill="var(--signal)" fontFamily="var(--font-sans)" fontSize="13" fontWeight="600">
              24 GB GPU Ceiling
            </text>
          </g>
        </g>
      </svg>
    </div>
  );
}

interface GuideTechnicalDiagramProps {
  slug: string;
}

export function GuideTechnicalDiagram({ slug }: GuideTechnicalDiagramProps) {
  if (slug === 'quantization-explained') {
    return (
      <figure className="wiki-surface rounded-2xl p-4 sm:p-6 space-y-4">
        <QuantizationDiagram />
        <figcaption className="border-t border-[var(--border-hairline)] pt-3 font-mono text-[11px] text-[var(--text-muted)]">
          FIG 1.1 · Quantization compression ladder for an 8B dense model. Q4_K_M reduces weight memory by 69% with minimal quality loss.
          <span className="mt-1 block sm:hidden">Swipe horizontally to inspect full diagram.</span>
        </figcaption>
      </figure>
    );
  }

  if (slug === 'vram-kv-cache-math') {
    return (
      <figure className="wiki-surface rounded-2xl p-4 sm:p-6 space-y-4">
        <VramKvCacheDiagram />
        <figcaption className="border-t border-[var(--border-hairline)] pt-3 font-mono text-[11px] text-[var(--text-muted)]">
          FIG 2.1 · Context scaling on a 24 GB GPU (128 KiB/tok BF16 KV cache). Quantizing KV cache to Q8_0 keeps 128K context inside VRAM.
          <span className="mt-1 block sm:hidden">Swipe horizontally to inspect full diagram.</span>
        </figcaption>
      </figure>
    );
  }

  return null;
}
