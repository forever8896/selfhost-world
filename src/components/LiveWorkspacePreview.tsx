import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  AudioLines,
  BookOpen,
  Brain,
  Check,
  ChevronDown,
  Code2,
  Eye,
  FileText,
  Film,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  Layers,
  MessageSquare,
  Monitor,
  Play,
  Plus,
  RotateCcw,
  Search,
  Square,
  Terminal,
  type LucideIcon,
} from 'lucide-react';
import type { InterfaceChoiceId } from '../types/cart';
import type { HardwareProfile, ModelPairingResult } from '../types/hardware';
import type { ModelEntry, Modality } from '../types/model';

type PromptKind =
  | 'chat'
  | 'coding'
  | 'reasoning'
  | 'documents'
  | 'vision'
  | 'voice'
  | 'image'
  | 'video';

interface StarterPrompt {
  id: PromptKind;
  label: string;
  prompt: string;
  response: string;
  Icon: LucideIcon;
}

interface LiveWorkspacePreviewProps {
  models: ModelEntry[];
  interfaceId: InterfaceChoiceId;
  hardware: HardwareProfile;
  pairingMap: Record<string, ModelPairingResult>;
}

const TOKEN_MODALITIES = new Set<Modality>(['llm', 'coding', 'reasoning', 'vision', 'edge']);

const INTERFACE_META: Record<
  InterfaceChoiceId,
  { name: string; location: string; Icon: LucideIcon }
> = {
  'openweights-studio': { name: 'OpenWeights Studio', location: 'localhost:8080 · Chat · Transcribe · Voice · Docs', Icon: Layers },
  'open-webui': { name: 'Open WebUI', location: 'localhost:8080', Icon: Globe },
  'lm-studio': { name: 'LM Studio', location: 'My Models · Loaded locally', Icon: Monitor },
  anythingllm: { name: 'AnythingLLM', location: 'Research workspace', Icon: FolderOpen },
  opencode: { name: 'OpenCode', location: '~/projects/my-app', Icon: Terminal },
  'custom-web-ui': { name: 'My Local AI', location: 'localhost:5500/local-ai.html', Icon: Code2 },
};

const PROMPT_META: Record<PromptKind, { label: string; prompt: string; Icon: LucideIcon }> = {
  chat: {
    label: 'Draft a reply',
    prompt: 'Reply to Maya: we are moving the launch to Thursday and need her checklist by Wednesday noon.',
    Icon: MessageSquare,
  },
  coding: {
    label: 'Refactor code',
    prompt: 'Clean up my order-totals function and add tests.',
    Icon: Code2,
  },
  reasoning: {
    label: 'Solve a problem',
    prompt: 'A book costs $18 after a 25% discount. What was its original price?',
    Icon: Brain,
  },
  documents: {
    label: 'Summarize a PDF',
    prompt: 'Summarize this PDF and cite where each point comes from.',
    Icon: BookOpen,
  },
  vision: {
    label: 'Read a receipt',
    prompt: 'Extract the merchant, date, and total from this receipt as JSON.',
    Icon: Eye,
  },
  voice: {
    label: 'Transcribe a meeting',
    prompt: 'Transcribe this standup with timestamps and list the action items.',
    Icon: AudioLines,
  },
  image: {
    label: 'Make a scene card',
    prompt: 'Create a warm editorial travel poster of an alpine trail at sunrise.',
    Icon: ImageIcon,
  },
  video: {
    label: 'Draft a video',
    prompt: 'Create a five-second shot of morning mist moving through an alpine forest.',
    Icon: Film,
  },
};

function responseFor(kind: PromptKind, model?: ModelEntry): string {
  if (kind === 'coding') {
    return [
      'Refactored src/orders.ts: one pass, no mutation, zero-value orders kept.',
      '',
      '- export function spendingByCustomer(orders) {',
      '-   const totals = {};',
      '-   for (const o of orders) {',
      '-     if (o.total) totals[o.customerId] = (totals[o.customerId] || 0) + o.total;',
      '-   }',
      '-   return totals;',
      '- }',
      '+ export function spendingByCustomer(orders: Order[]) {',
      '+   return orders.reduce<Record<string, number>>((totals, o) => {',
      '+     totals[o.customerId] = (totals[o.customerId] ?? 0) + o.total;',
      '+     return totals;',
      '+   }, {});',
      '+ }',
      '',
      'Also added: typed Order, 3 unit tests (empty list, repeat customers, zero totals).',
      'Tests: 3 passed.',
    ].join('\n');
  }

  if (kind === 'reasoning') {
    return 'Answer: the book originally cost $24.\n\nWhy: $18 is 75% of the original price (after a 25% discount), so $18 ÷ 0.75 = $24.\n\nQuick check: 25% of $24 is $6, and $24 − $6 = $18. Correct.';
  }

  if (kind === 'documents') {
    if (model?.modality === 'embedding') {
      return 'Found 3 passages across your 128 indexed pages, best matches first:\n\n1. meeting-notes.pdf, p.2 · “Launch moves to Thursday, May 14.”\n2. launch-checklist.pdf, p.1 · “Maya owns final sign-off.”\n3. roadmap.pdf, p.7 · “Installer beta ships the week before.”\n\nSearched privately on this computer.';
    }
    return 'Summary of your PDF (14 pages)\n\nLaunch moves to Thursday, May 14. Maya owns the final checklist; the installer beta ships the week before [1][3].\n\nOpen risks\n- Documentation review is not finished [2]\n- Windows installer needs one more test pass [2]\n\nSources\n[1] meeting-notes.pdf, p.2\n[2] launch-checklist.pdf, p.1\n[3] roadmap.pdf, p.7';
  }

  if (kind === 'vision') {
    return 'Receipt read. Here is the clean version:\n\nMerchant   Alpine Market\nDate       May 14, 2026\nItems      4\nTotal      $24.80\nCategory   Groceries\n\nSaved as JSON and ready for your expense sheet. The handwritten tip was left out because it is not part of the printed total.';
  }

  if (kind === 'voice') {
    if (model?.slug.includes('whisper')) {
      return 'Meeting transcript · 12:04 total\n\n[00:03] Maya: Launch checklist is ready. I will test the installer today.\n[00:19] Jon: I will review the documentation by three.\n[00:41] Maya: Let us ship Thursday if both pass.\n\nAction items\n1. Maya: test the installer (today)\n2. Jon: review the docs (by 15:00)\n3. Both: go or no-go on Thursday';
    }
    if (model?.slug.includes('ace-step')) {
      return 'Song ready · 0:12 preview\n\nTitle: City Lights, Slowing Down\nStyle: intimate indie pop, 92 BPM\nLyric: “City lights, we finally slow down…”\nSound: soft piano, warm bass, brushed drums.\n\nMade on this computer. Nothing uploaded.';
    }
    return 'Voiceover ready · 0:08\n\n“Your private workspace is ready. Choose a model, ask a question, and keep creating.”\n\nVoice: warm narrator · natural pacing\nPlay, trim or export as WAV. The text and audio never left this computer.';
  }

  if (kind === 'image') {
    return 'Scene card ready · 1024 × 1024\n\n[ Poster: alpine ridge at sunrise ]\nLayered forest-green peaks, a low ochre sun, a narrow trail leading in, and open sky at the top for your title.\n\nStyle: editorial screen-print\nVariations: 4 ready · Upscale · Edit\nMade on this computer. No prompt was uploaded.';
  }

  if (kind === 'video') {
    return 'Studio scene card · 5-second clip ready\n\n0:00  Mist drifts between dark evergreens\n0:02  Warm light reaches the ridge\n0:04  Camera settles on the trail\n\nCamera: locked off · Motion: gentle · 24 fps\nExport: MP4 · Extend · Try another take';
  }

  return 'Subject: Moving our launch to Thursday\n\nHi Maya,\n\nThanks for flagging the installer risk. Let us move the launch to Thursday, May 14 so the Windows build gets one more test pass. Could you confirm the checklist by Wednesday noon?\n\nI will update the team and the docs today.\n\nBest,\nAlex\n\nTone: warm and direct · Length: short · Edit or regenerate';
}

function kindForModel(model?: ModelEntry): PromptKind {
  if (!model) return 'chat';
  if (model.modality === 'coding') return 'coding';
  if (model.modality === 'reasoning') return 'reasoning';
  if (model.modality === 'vision') return 'vision';
  if (model.modality === 'audio') return 'voice';
  if (model.modality === 'image') return 'image';
  if (model.modality === 'video') return 'video';
  if (model.modality === 'embedding') return 'documents';
  return 'chat';
}

function buildStarterPrompts(
  activeModel: ModelEntry | undefined,
  models: ModelEntry[],
  interfaceId: InterfaceChoiceId
): StarterPrompt[] {
  let primary = kindForModel(activeModel);
  const activeCanUseTextTools =
    !activeModel || TOKEN_MODALITIES.has(activeModel.modality) || activeModel.modality === 'embedding';

  if (interfaceId === 'anythingllm' && activeCanUseTextTools) primary = 'documents';
  if (interfaceId === 'opencode' && activeCanUseTextTools && activeModel?.modality !== 'embedding') {
    primary = 'coding';
  }

  const interfaceDefaults: PromptKind[] =
    interfaceId === 'anythingllm'
      ? ['documents', 'vision', 'chat', 'reasoning']
      : interfaceId === 'opencode'
      ? ['coding', 'reasoning', 'chat', 'documents']
      : ['chat', 'coding', 'documents', 'vision', 'voice', 'image'];

  const cartKinds = models.map(kindForModel);
  const kinds = Array.from(new Set([primary, ...cartKinds, ...interfaceDefaults])).slice(0, 3);

  return kinds.map((kind) => ({
    id: kind,
    ...PROMPT_META[kind],
    response: responseFor(kind, activeModel),
  }));
}

function PreviewSidebar({
  interfaceId,
  models,
  activeSlug,
  onSelectModel,
}: {
  interfaceId: InterfaceChoiceId;
  models: ModelEntry[];
  activeSlug: string;
  onSelectModel: (slug: string) => void;
}) {
  if (interfaceId === 'opencode' || interfaceId === 'custom-web-ui') return null;

  if (interfaceId === 'lm-studio') {
    return (
      <aside className="hidden w-[36%] max-w-[136px] shrink-0 border-r border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2.5 sm:block">
        <p className="m-0 mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
          <Layers size={11} aria-hidden="true" /> My models
        </p>
        <div className="space-y-1">
          {models.slice(0, 4).map((model) => (
            <button
              key={model.slug}
              type="button"
              aria-pressed={model.slug === activeSlug}
              onClick={() => onSelectModel(model.slug)}
              className="flex w-full min-w-0 items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-[10px] text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] aria-pressed:bg-[var(--bg-surface)] aria-pressed:text-[var(--text-primary)]"
            >
              <span className="min-w-0 flex-1 truncate">{model.name}</span>
              {model.slug === activeSlug && (
                <Check size={11} className="shrink-0 text-[var(--forest)]" aria-hidden="true" />
              )}
            </button>
          ))}
          {models.length === 0 && <p className="m-0 text-[10px] text-[var(--text-muted)]">No local models yet</p>}
        </div>
        <div className="mt-3 flex items-center gap-1.5 border-t border-[var(--border-hairline)] pt-2 text-[10px] text-[var(--text-muted)]">
          <Search size={11} aria-hidden="true" /> Discover
        </div>
      </aside>
    );
  }

  if (interfaceId === 'anythingllm') {
    return (
      <aside className="hidden w-[36%] max-w-[136px] shrink-0 border-r border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2.5 sm:block">
        <p className="m-0 mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
          <FileText size={11} aria-hidden="true" /> Documents
        </p>
        {['meeting-notes.md', 'launch-plan.pdf', 'research/'].map((item, index) => (
          <div
            key={item}
            className={`mb-1 truncate rounded-md px-2 py-1.5 text-[10px] ${
              index === 0
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            {item}
          </div>
        ))}
        <p className="m-0 mt-3 border-t border-[var(--border-hairline)] pt-2 text-[9px] leading-relaxed text-[var(--text-muted)]">
          Embedded locally · 128 passages
        </p>
      </aside>
    );
  }

  return (
    <aside className="hidden w-[32%] max-w-[124px] shrink-0 border-r border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2.5 sm:block">
      <div className="mb-3 flex items-center gap-1.5 rounded-md bg-[var(--text-primary)] px-2 py-1.5 text-[10px] font-medium text-[var(--bg-surface)]">
        <Plus size={11} aria-hidden="true" /> New chat
      </div>
      <p className="m-0 mb-1.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">Recent</p>
      {['Weekend outdoors', 'Receipt analysis', 'Launch notes'].map((item, index) => (
        <div
          key={item}
          className={`mb-1 truncate rounded-md px-2 py-1.5 text-[10px] ${
            index === 0
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
              : 'text-[var(--text-secondary)]'
          }`}
        >
          {item}
        </div>
      ))}
    </aside>
  );
}

export function LiveWorkspacePreview({
  models,
  interfaceId,
  hardware,
  pairingMap,
}: LiveWorkspacePreviewProps) {
  const [selectedSlug, setSelectedSlug] = useState(models[0]?.slug ?? '');
  const [activePromptId, setActivePromptId] = useState<PromptKind>('chat');
  const [output, setOutput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [hasRun, setHasRun] = useState(false);
  const timerRef = useRef<number | null>(null);
  const runIdRef = useRef(0);
  const outputRef = useRef<HTMLDivElement>(null);

  const activeModel = models.find((model) => model.slug === selectedSlug) ?? models[0];
  const activePairing = activeModel ? pairingMap[activeModel.slug] : undefined;
  const interfaceMeta = INTERFACE_META[interfaceId];
  const InterfaceIcon = interfaceMeta.Icon;
  const isDarkWorkspace = interfaceId === 'opencode' || interfaceId === 'custom-web-ui';

  const starterPrompts = useMemo(
    () => buildStarterPrompts(activeModel, models, interfaceId),
    [activeModel, models, interfaceId]
  );
  const activePrompt = starterPrompts.find((prompt) => prompt.id === activePromptId) ?? starterPrompts[0];

  const stopStream = useCallback(() => {
    runIdRef.current += 1;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setIsStreaming(false);
  }, []);

  useEffect(() => {
    stopStream();
    setOutput('');
    setHasRun(false);
    setActivePromptId(starterPrompts[0].id);
  }, [activeModel?.slug, interfaceId, stopStream]);

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (outputRef.current) outputRef.current.scrollTop = outputRef.current.scrollHeight;
  }, [output]);

  const isTokenModel = activeModel ? TOKEN_MODALITIES.has(activeModel.modality) : false;
  const estimatedTokPerSec = activePairing?.bestQuant.estimatedTokPerSec ?? 0;
  const isTooLarge = activePairing?.bestStatus === 'wont-fit';
  const hardwareLabel = hardware.shortName || hardware.name;
  const roundedSpeed = estimatedTokPerSec >= 10 ? Math.round(estimatedTokPerSec) : Number(estimatedTokPerSec.toFixed(1));
  const feel = isTokenModel && estimatedTokPerSec > 0
    ? estimatedTokPerSec >= 30 ? 'Feels instant on your computer' : estimatedTokPerSec >= 12 ? 'Smooth typing speed' : 'Steady, readable speed'
    : 'Runs on your computer';
  const speedLabel = !activeModel
    ? 'Add a model to preview what you will get'
    : isTooLarge
    ? `This model needs more memory than your ${hardwareLabel} has`
    : `${feel} · Runs locally, private and free`;
  const speedDetail = isTokenModel && estimatedTokPerSec > 0 && !isTooLarge ? `~${roundedSpeed} tok/s on ${hardwareLabel}` : '';

  const selectPrompt = (id: PromptKind) => {
    stopStream();
    setActivePromptId(id);
    setOutput('');
    setHasRun(false);
  };

  const runPreview = () => {
    if (!activeModel || isTooLarge) return;

    stopStream();
    const runId = runIdRef.current;
    const chunks = activePrompt.response.match(/\S+\s*/g) ?? [activePrompt.response];
    const isReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    setOutput('');
    setHasRun(true);

    if (isReducedMotion) {
      setOutput(activePrompt.response);
      return;
    }

    setIsStreaming(true);
    const pace = isTokenModel && estimatedTokPerSec > 0 ? estimatedTokPerSec : 18;
    let index = 0;

    const writeNextChunk = () => {
      if (runIdRef.current !== runId) return;
      if (index >= chunks.length) {
        setIsStreaming(false);
        timerRef.current = null;
        return;
      }

      const chunk = chunks[index];
      index += 1;
      setOutput((current) => current + chunk);
      timerRef.current = window.setTimeout(writeNextChunk, 1000 / pace);
    };

    timerRef.current = window.setTimeout(writeNextChunk, 220);
  };

  return (
    <section className="atlas-preview-workspace mt-5 min-w-0 max-w-full border-t border-[var(--border-strong)] pt-5" aria-labelledby="atlas-live-preview-title">
      <div className="mb-3 flex min-w-0 flex-wrap items-end justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <p className="m-0 mb-1 font-mono text-[10px] font-semibold uppercase tracking-[0.15em] text-[var(--signal)]">03 · Live interactive preview</p>
          <h3 id="atlas-live-preview-title" className="m-0">Your result, before you install</h3>
        </div>
        <a href="#/interface" className="inline-flex max-w-full items-center gap-1.5 text-[11px] font-semibold text-[var(--signal)] hover:underline hover:underline-offset-4">
          Customize in Interface Studio <ArrowRight size={13} className="shrink-0" aria-hidden="true" />
        </a>
      </div>
      <p className="m-0 mb-3 text-xs leading-relaxed text-[var(--text-secondary)]">
        See what you will actually get: the real result, in your interface, from the models in your stack.
      </p>

      <div className={`min-w-0 max-w-full overflow-hidden rounded-xl border shadow-sm ${isDarkWorkspace ? 'border-[#383631] bg-[#111110]' : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'}`}>
        <div className={`flex min-w-0 items-center gap-2 border-b px-3 py-2 ${isDarkWorkspace ? 'border-[#383631] bg-[#1a1917]' : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'}`}>
          <span className="flex shrink-0 gap-1" aria-hidden="true">
            <span className="h-1.5 w-1.5 rounded-full bg-[#c84b28]" />
            <span className="h-1.5 w-1.5 rounded-full bg-[#a9711b]" />
            <span className="h-1.5 w-1.5 rounded-full bg-[#1b5e4b]" />
          </span>
          <InterfaceIcon size={12} className={`shrink-0 ${isDarkWorkspace ? 'text-[#e0a84b]' : 'text-[var(--signal)]'}`} aria-hidden="true" />
          <span className={`shrink-0 text-[10px] font-semibold ${isDarkWorkspace ? 'text-[#f4f1ea]' : 'text-[var(--text-primary)]'}`}>{interfaceMeta.name}</span>
          <span className={`min-w-0 flex-1 truncate text-right font-mono text-[9px] ${isDarkWorkspace ? 'text-[#aaa59b]' : 'text-[var(--text-muted)]'}`}>{interfaceMeta.location}</span>
        </div>

        <div className="flex min-w-0">
          <PreviewSidebar interfaceId={interfaceId} models={models} activeSlug={activeModel?.slug ?? ''} onSelectModel={setSelectedSlug} />
          <div className="min-w-0 flex-1">
            <div className={`flex min-w-0 items-center gap-2 border-b px-2.5 py-2 ${isDarkWorkspace ? 'border-[#383631]' : 'border-[var(--border-hairline)]'}`}>
              <span className={`shrink-0 text-[10px] font-medium ${isDarkWorkspace ? 'text-[#aaa59b]' : 'text-[var(--text-muted)]'}`}>Model</span>
              <div className="relative min-w-0 flex-1">
                <select
                  aria-label="Model used in the interactive preview"
                  value={activeModel?.slug ?? ''}
                  disabled={models.length === 0}
                  onChange={(event) => setSelectedSlug(event.target.value)}
                  className={`w-full min-w-0 appearance-none truncate rounded-md border py-1.5 pl-2 pr-6 text-[10px] font-medium outline-none focus:border-[var(--signal)] ${isDarkWorkspace ? 'border-[#383631] bg-[#1a1917] text-[#f4f1ea]' : 'border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-primary)]'}`}
                >
                  {models.length === 0 ? <option value="">No models in Stack Cart</option> : null}
                  {models.map((model) => (
                    <option key={model.slug} value={model.slug}>{model.name}</option>
                  ))}
                </select>
                <ChevronDown size={11} className={`pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 ${isDarkWorkspace ? 'text-[#aaa59b]' : 'text-[var(--text-muted)]'}`} aria-hidden="true" />
              </div>
              <span className="flex shrink-0 items-center gap-1 text-[9px] font-medium text-[var(--forest)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--forest)]" aria-hidden="true" /> Local
              </span>
            </div>

            <div className={`p-2.5 ${isDarkWorkspace ? 'bg-[#111110]' : 'bg-[var(--bg-surface)]'}`}>
              <div className={`mb-2 ml-auto max-w-[94%] rounded-lg rounded-br-sm px-2.5 py-2 text-[10px] leading-relaxed [overflow-wrap:anywhere] ${interfaceId === 'opencode' ? 'font-mono text-[#e0a84b]' : isDarkWorkspace ? 'bg-[#f4f1ea] text-[#1a1917]' : 'bg-[var(--text-primary)] text-[var(--bg-surface)]'}`}>
                {interfaceId === 'opencode' ? '› ' : ''}{activePrompt.prompt}
              </div>
              <div
                ref={outputRef}
                className={`atlas-preview-output h-[220px] overflow-y-auto whitespace-pre-wrap rounded-lg px-2.5 py-2 text-[10px] leading-relaxed [overflow-wrap:anywhere] ${interfaceId === 'opencode' ? 'border border-[#383631] bg-[#111110] font-mono text-[#d8d3c9]' : isDarkWorkspace ? 'bg-[#1a1917] text-[#e8e3d9]' : 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'}`}
              >
                {!activeModel ? (
                  <span className={isDarkWorkspace ? 'text-[#aaa59b]' : 'text-[var(--text-muted)]'}>
                    Add a model from Choose models to bring this workspace to life.
                  </span>
                ) : !hasRun ? (
                  <span className={isDarkWorkspace ? 'text-[#aaa59b]' : 'text-[var(--text-muted)]'}>
                    Choose a starter below, then run the preview. This illustrative response is paced to your hardware estimate; no model is downloaded yet.
                  </span>
                ) : isStreaming && !output ? (
                  <span className={isDarkWorkspace ? 'text-[#aaa59b]' : 'text-[var(--text-muted)]'}>
                    {activeModel.name} is preparing the first token…
                  </span>
                ) : (
                  <>
                    {output}
                    {isStreaming && <span className="ml-0.5 inline-block h-3 w-1 animate-pulse bg-[var(--signal)] align-text-bottom" aria-hidden="true" />}
                  </>
                )}
              </div>
              <div className={`mt-2 flex items-center justify-between gap-2 text-[9px] ${isDarkWorkspace ? 'text-[#aaa59b]' : 'text-[var(--text-muted)]'}`}>
                <span className="flex min-w-0 items-center gap-1.5 truncate">
                  {interfaceId === 'anythingllm' ? <BookOpen size={10} className="shrink-0" aria-hidden="true" /> : interfaceId === 'opencode' ? <Terminal size={10} className="shrink-0" aria-hidden="true" /> : <MessageSquare size={10} className="shrink-0" aria-hidden="true" />}
                  <span className="truncate">{interfaceId === 'anythingllm' ? 'Cited workspace answers' : interfaceId === 'opencode' ? 'Ollama · repository-aware agent' : 'Private by design · ready for your files'}</span>
                </span>
                <span className="shrink-0 font-mono">{models.length} model{models.length === 1 ? '' : 's'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3 flex min-w-0 flex-wrap gap-1.5" role="group" aria-label="Starter prompts for this preview">
        {starterPrompts.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={activePrompt.id === id}
            onClick={() => selectPrompt(id)}
            className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2.5 py-1.5 text-[10px] font-medium text-[var(--text-secondary)] hover:border-[var(--signal)] hover:text-[var(--signal)] aria-pressed:border-[var(--forest)] aria-pressed:bg-[color-mix(in_srgb,var(--forest)_8%,transparent)] aria-pressed:text-[var(--forest)]"
          >
            <Icon size={11} className="shrink-0" aria-hidden="true" />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      <button
        type="button"
        disabled={!activeModel || isTooLarge}
        onClick={isStreaming ? stopStream : runPreview}
        className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--text-primary)] bg-[var(--text-primary)] px-3 py-2 text-xs font-semibold text-[var(--bg-surface)] hover:bg-[var(--forest)] hover:border-[var(--forest)] disabled:border-[var(--border-hairline)] disabled:bg-[var(--bg-subtle)] disabled:text-[var(--text-muted)]"
      >
        {isStreaming ? <Square size={13} fill="currentColor" aria-hidden="true" /> : hasRun ? <RotateCcw size={13} aria-hidden="true" /> : <Play size={13} fill="currentColor" aria-hidden="true" />}
        {isStreaming ? 'Stop Preview' : isTooLarge ? 'Choose a Model That Fits' : hasRun ? 'Run Preview Again' : 'Run Preview'}
      </button>
      <p className="m-0 mt-2 text-[10px] leading-relaxed text-[var(--text-muted)] [overflow-wrap:anywhere]" title="Illustrative sample output; generation speed is estimated from your selected model and hardware.">
        {speedLabel}{speedDetail ? <span className="ml-1 text-[9px] opacity-70">({speedDetail})</span> : null} · Sample result
      </p>
      <span className="sr-only" role="status">
        {isStreaming ? 'Streaming illustrative preview output.' : hasRun ? 'Illustrative preview output is ready.' : ''}
      </span>
    </section>
  );
}
