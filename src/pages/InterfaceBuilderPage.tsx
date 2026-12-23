import { useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Container,
  Download,
  ExternalLink,
  FileText,
  Globe,
  MessageSquare,
  Monitor,
  Palette,
  Rocket,
  Send,
  Sparkles,
  Terminal,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useWiki } from '../context/WikiContext';
import { getModelBySlug } from '../data/models';
import { generateStackBundle } from '../lib/stackScript';
import { INTERFACE_CHOICES, type InterfaceChoiceId } from '../types/cart';
import type { HostOS } from '../types/hardware';
import type { ModelEntry } from '../types/model';
import { AtlasHeroPlate } from '../components/AtlasHeroPlate';
import { CopyButton } from '../components/CopyButton';

/* ------------------------------------------------------------------ */
/* Static config                                                       */
/* ------------------------------------------------------------------ */

const IFACE_META: Record<
  InterfaceChoiceId,
  { icon: LucideIcon; looks: string; connects: string }
> = {
  'lm-studio': {
    icon: Monitor,
    looks: 'A native desktop app with a model gallery, a loader bar, and a clean chat pane.',
    connects: 'Runs models itself and can serve an OpenAI-compatible API on port 1234.',
  },
  anythingllm: {
    icon: FileText,
    looks: 'Workspaces with a document tray on the left and cited answers on the right.',
    connects: 'Choose Ollama as the provider; it chunks and indexes your files locally.',
  },
  'open-webui': {
    icon: MessageSquare,
    looks: 'A full ChatGPT-style workspace with sidebar, model dropdown, and file uploads.',
    connects: 'Connects to Ollama on port 11434 with calendar/automation bloat turned off.',
  },
  opencode: {
    icon: Terminal,
    looks: 'A full-screen terminal session that reads, edits, and explains your repository.',
    connects: 'Talks to Ollama through its OpenAI-compatible endpoint on localhost.',
  },
  'custom-web-ui': {
    icon: Code2,
    looks: 'A single HTML page you fully own: your title, your colors, your system prompt.',
    connects: 'Calls http://localhost:11434/v1 straight from the browser with streaming.',
  },
};

const IFACE_SETUP_LINKS: Partial<
  Record<InterfaceChoiceId, { href: string; label: string }>
> = {
  'lm-studio': { href: 'https://lmstudio.ai', label: 'Open lmstudio.ai' },
  anythingllm: { href: 'https://anythingllm.com', label: 'Open anythingllm.com' },
  'open-webui': { href: 'https://docs.openwebui.com', label: 'Open WebUI docs' },
  opencode: { href: 'https://opencode.ai', label: 'Open opencode.ai' },
};

const ACCENTS = [
  { id: 'vermilion', label: 'International Vermilion', hex: '#c84b28' },
  { id: 'forest', label: 'Botanical Forest', hex: '#1b5e4b' },
  { id: 'ochre', label: 'Burnished Ochre', hex: '#a9711b' },
  { id: 'ultramarine', label: 'Editorial Ultramarine', hex: '#1e3f8a' },
  { id: 'plum', label: 'Oxblood Plum', hex: '#7f2f4c' },
] as const;
type AccentId = (typeof ACCENTS)[number]['id'];

const PROMPTS = [
  {
    id: 'everyday',
    label: 'Helpful Everyday',
    text: 'You are a friendly, helpful assistant. Answer clearly and keep explanations simple.',
  },
  {
    id: 'coder',
    label: 'Senior Coder',
    text: 'You are a senior software engineer. Give correct, idiomatic code with brief reasoning and note edge cases.',
  },
  {
    id: 'researcher',
    label: 'Concise Researcher',
    text: 'You are a concise research assistant. Answer in short bullet points and state uncertainty plainly.',
  },
  { id: 'custom', label: 'Custom', text: '' },
] as const;
type PromptId = (typeof PROMPTS)[number]['id'];

const PORTS = [5500, 3000, 8080] as const;
const OSES: { id: HostOS; label: string }[] = [
  { id: 'macos', label: 'macOS' },
  { id: 'linux', label: 'Linux' },
  { id: 'windows', label: 'Windows' },
];

/* ------------------------------------------------------------------ */
/* Generators                                                          */
/* ------------------------------------------------------------------ */

interface CartModel {
  slug: string;
  name: string;
  tag: string;
}

function ollamaTagOf(m: ModelEntry): string | null {
  if (m.runtimeSpec.ollamaTag) return m.runtimeSpec.ollamaTag;
  const rec = m.quants.find((q) => q.recommended) ?? m.quants[0];
  return rec?.ollamaTag ?? null;
}

function escHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function jsLiteral(v: unknown): string {
  return JSON.stringify(v).replace(/</g, '\\u003c');
}

interface CustomConfig {
  title: string;
  accentHex: string;
  systemPrompt: string;
  port: number;
  models: CartModel[];
}

function buildLocalAiHtml(c: CustomConfig): string {
  const models = c.models.length > 0 ? c.models : [{ slug: 'default', name: 'qwen3:8b', tag: 'qwen3:8b' }];
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escHtml(c.title)}</title>
<style>
  :root { --accent: ${c.accentHex}; --bg: #111110; --panel: #1a1917; --text: #f4f1ea; --muted: #aaa59b; }
  * { box-sizing: border-box; }
  body { margin: 0; height: 100vh; display: flex; flex-direction: column; background: var(--bg); color: var(--text); font: 15px/1.5 system-ui, sans-serif; }
  header { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; padding: 12px 16px; background: var(--panel); border-bottom: 2px solid var(--accent); }
  header h1 { flex: 1 1 180px; min-width: 0; margin: 0; overflow-wrap: anywhere; font-size: 17px; }
  header select { flex: 0 1 180px; max-width: 100%; min-width: 0; }
  select, input, button { font: inherit; border-radius: 8px; border: 1px solid #383631; background: var(--bg); color: var(--text); padding: 8px 10px; }
  button { background: var(--accent); border-color: var(--accent); color: #fff; cursor: pointer; font-weight: 600; }
  #log { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 10px; }
  .msg { max-width: min(800px, 100%); padding: 10px 14px; border-radius: 12px; white-space: pre-wrap; overflow-wrap: anywhere; background: var(--panel); }
  .user { align-self: flex-end; background: var(--accent); color: #fff; }
  form { display: flex; gap: 8px; padding: 12px 16px; background: var(--panel); }
  form input { flex: 1; min-width: 0; }
</style>
</head>
<body>
<header><h1>${escHtml(c.title)}</h1><select id="model"></select></header>
<div id="log"></div>
<form id="form"><input id="input" placeholder="Message your local model" autocomplete="off" required><button>Send</button></form>
<script>
const API = "http://localhost:11434/v1";
const SYSTEM = ${jsLiteral(c.systemPrompt)};
const MODELS = ${jsLiteral(models.map((m) => ({ name: m.name, tag: m.tag })))};
const history = [{ role: "system", content: SYSTEM }];
const log = document.getElementById("log");
const sel = document.getElementById("model");
MODELS.forEach(function (m) { const o = document.createElement("option"); o.value = m.tag; o.textContent = m.name; sel.appendChild(o); });
function add(role, text) { const d = document.createElement("div"); d.className = "msg " + role; d.textContent = text; log.appendChild(d); log.scrollTop = log.scrollHeight; return d; }
document.getElementById("form").addEventListener("submit", async function (e) {
  e.preventDefault();
  const input = document.getElementById("input");
  const text = input.value.trim(); if (!text) return;
  input.value = ""; add("user", text); history.push({ role: "user", content: text });
  const out = add("assistant", ""); let full = "";
  try {
    const res = await fetch(API + "/chat/completions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model: sel.value, messages: history, stream: true }) });
    const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = "";
    while (true) {
      const r = await reader.read(); if (r.done) break;
      buf += dec.decode(r.value, { stream: true });
      const lines = buf.split("\\n"); buf = lines.pop();
      for (const line of lines) {
        if (!line.startsWith("data: ") || line.includes("[DONE]")) continue;
        try { const j = JSON.parse(line.slice(6)); full += (j.choices[0].delta.content || ""); out.textContent = full; log.scrollTop = log.scrollHeight; } catch (_) {}
      }
    }
    history.push({ role: "assistant", content: full });
  } catch (err) { out.textContent = "Could not reach Ollama at " + API + ". Start it with: OLLAMA_ORIGINS=\\"*\\" ollama serve"; }
});
</script>
</body>
</html>
`;
}

function buildCompose(models: CartModel[]): string {
  const pulls = models.map((m) => `      ollama pull ${m.tag}`).join('\n');
  return `# Open WebUI + Ollama. Run: docker compose up -d   then open http://localhost:8080
services:
  ollama:
    image: ollama/ollama:latest
    volumes:
      - ollama:/root/.ollama
    ports:
      - "11434:11434"
    restart: unless-stopped

  ollama-pull:
    image: ollama/ollama:latest
    depends_on:
      - ollama
    environment:
      - OLLAMA_HOST=http://ollama:11434
    entrypoint: ["/bin/sh", "-c"]
    command: >
      "${models.length > 0 ? pulls.trim().replace(/\n\s+/g, ' && ') : 'echo no models selected'}"
    restart: "no"

  open-webui:
    image: ghcr.io/open-webui/open-webui:main
    depends_on:
      - ollama
    environment:
      - OLLAMA_BASE_URL=http://ollama:11434
    volumes:
      - open-webui:/app/backend/data
    ports:
      - "8080:8080"
    restart: unless-stopped

volumes:
  ollama:
  open-webui:
`;
}

function downloadTextFile(content: string, filename: string, mime = 'text/plain'): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ------------------------------------------------------------------ */
/* Preview                                                             */
/* ------------------------------------------------------------------ */

interface PreviewProps {
  id: InterfaceChoiceId;
  models: CartModel[];
  activeIdx: number;
  onSelect: (i: number) => void;
  title: string;
  accent: string;
  prompt: string;
  url: string;
}

function ModelSelect({
  models,
  activeIdx,
  onSelect,
  accent,
}: Pick<PreviewProps, 'models' | 'activeIdx' | 'onSelect' | 'accent'>) {
  return (
    <select
      aria-label="Preview model"
      value={activeIdx}
      onChange={(e) => onSelect(Number(e.target.value))}
      className="min-w-0 max-w-full rounded-md border bg-transparent px-2 py-1 text-xs text-[var(--text-primary)]"
      style={{ borderColor: accent }}
    >
      {models.length === 0 ? <option value={0}>No models in cart</option> : null}
      {models.map((m, i) => (
        <option key={m.slug} value={i}>
          {m.name}
        </option>
      ))}
    </select>
  );
}

function InterfacePreview(p: PreviewProps) {
  const [draft, setDraft] = useState('');
  const [sent, setSent] = useState<string[]>([]);
  const active = p.models[p.activeIdx];
  const accent = p.id === 'custom-web-ui' ? p.accent : 'var(--signal)';
  const meta = IFACE_META[p.id];
  const Icon = meta.icon;
  const modelName = active?.name ?? 'No model selected';

  const send = () => {
    const t = draft.trim();
    if (!t) return;
    setSent((s) => [...s.slice(-3), t]);
    setDraft('');
  };

  const messages = (
    <div className="flex min-h-[140px] flex-col gap-2 p-3 text-xs">
      <div className="max-w-[85%] self-start rounded-xl bg-[var(--bg-subtle)] px-3 py-2 text-[var(--text-secondary)]">
        {p.id === 'anythingllm'
          ? 'Ask about your documents. Answers cite the passages they came from.'
          : `Hello. I am ${modelName}, running entirely on your computer.`}
      </div>
      {sent.map((s, i) => (
        <div key={i} className="flex flex-col gap-2">
          <div
            className="max-w-[85%] self-end break-words rounded-xl px-3 py-2 text-white"
            style={{ background: accent }}
          >
            {s}
          </div>
          <div className="max-w-[85%] self-start rounded-xl bg-[var(--bg-subtle)] px-3 py-2 text-[var(--text-secondary)]">
            Preview only. Launch the stack to chat with {modelName} for real.
          </div>
        </div>
      ))}
    </div>
  );

  const composer = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
      className="flex gap-2 border-t border-[var(--border-hairline)] p-2"
    >
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="Type a message"
        aria-label="Preview message"
        className="min-w-0 flex-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none"
      />
      <button
        type="submit"
        aria-label="Send preview message"
        className="inline-flex items-center rounded-md px-2.5 text-white"
        style={{ background: accent }}
      >
        <Send size={13} aria-hidden="true" />
      </button>
    </form>
  );

  const chrome = (
    <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2">
      <span className="flex gap-1" aria-hidden="true">
        <span className="h-2 w-2 rounded-full bg-[var(--text-muted)] opacity-50" />
        <span className="h-2 w-2 rounded-full bg-[var(--text-muted)] opacity-50" />
        <span className="h-2 w-2 rounded-full bg-[var(--text-muted)] opacity-50" />
      </span>
      <span className="min-w-0 flex-1 truncate rounded bg-[var(--bg-page)] px-2 py-0.5 font-mono text-[10.5px] text-[var(--text-muted)]">
        {p.id === 'lm-studio' || p.id === 'anythingllm' ? 'Desktop app' : p.url}
      </span>
    </div>
  );

  let body: React.ReactNode;
  if (p.id === 'opencode') {
    body = (
      <div className="min-h-[220px] space-y-1.5 bg-[#111110] p-3 font-mono text-[11px] leading-relaxed text-[#d8d3c9]">
        <p className="m-0 text-[#3db893]">$ opencode</p>
        <p className="m-0 break-words text-[#8f8a81]">provider: ollama  model: {active?.tag ?? 'none'}</p>
        <p className="m-0 break-words">&gt; explain what src/index.ts does</p>
        <p className="m-0 break-words text-[#648df5]">
          Reading src/index.ts ... it wires the router, then starts the server.
        </p>
        <p className="m-0 break-words">&gt; add input validation to the login handler</p>
        <p className="m-0 break-words text-[#e0a84b]">Editing 2 files with {modelName}</p>
        <p className="m-0 text-[#8f8a81]">
          {p.models.length} local model{p.models.length === 1 ? '' : 's'} available
        </p>
      </div>
    );
  } else if (p.id === 'custom-web-ui') {
    body = (
      <div className="bg-[#111110] text-[#f4f1ea]">
        <div
          className="flex flex-wrap items-center gap-2 border-b-2 px-3 py-2"
          style={{ borderColor: accent }}
        >
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{p.title || 'Untitled'}</span>
          <ModelSelect {...p} accent={accent} />
        </div>
        <div className="min-h-[140px] space-y-2 p-3 text-xs">
          <p className="m-0 line-clamp-2 break-words text-[#aaa59b]">System: {p.prompt || '(empty)'}</p>
          <div className="max-w-[85%] break-words rounded-xl bg-[#1a1917] px-3 py-2">
            Hello. I am {modelName}.
          </div>
          {sent.map((s, i) => (
            <div
              key={i}
              className="ml-auto max-w-[85%] break-words rounded-xl px-3 py-2 text-white"
              style={{ background: accent }}
            >
              {s}
            </div>
          ))}
        </div>
        {composer}
      </div>
    );
  } else {
    const sidebarLabel =
      p.id === 'anythingllm' ? 'Documents' : p.id === 'lm-studio' ? 'Models' : 'Chats';
    body = (
      <div className="flex min-h-[260px]">
        <aside className="hidden w-[38%] shrink-0 border-r border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2 sm:block">
          <p className="m-0 mb-2 flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <Icon size={12} aria-hidden="true" />
            {sidebarLabel}
          </p>
          <ul className="m-0 list-none space-y-1 p-0 text-xs">
            {(p.id === 'anythingllm'
              ? ['contract-2026.pdf', 'meeting-notes.md', 'research/']
              : p.id === 'lm-studio'
              ? p.models.map((m) => m.name)
              : ['New chat', 'Trip planning', 'Debug help']
            ).map((label, i) => (
              <li
                key={label + i}
                className="truncate rounded px-2 py-1 text-[var(--text-secondary)]"
                style={i === 0 ? { background: 'var(--bg-surface)' } : undefined}
              >
                {label}
              </li>
            ))}
          </ul>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] px-3 py-2">
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              {p.id === 'lm-studio' ? 'Loaded' : 'Model'}
            </span>
            <ModelSelect {...p} accent={accent} />
          </div>
          <div className="flex-1">{messages}</div>
          {composer}
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-sm">
      {chrome}
      {body}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

const FIELD =
  'w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--link-wiki)] focus:outline-none';

export function InterfaceBuilderPage() {
  const { cartModelSlugs, cartInterface, setCartInterface, hardware, prefs, setCartDrawerOpen } =
    useWiki();

  const [os, setOs] = useState<HostOS>(hardware.os);
  const [title, setTitle] = useState('My Local AI');
  const [accentId, setAccentId] = useState<AccentId>('vermilion');
  const [promptId, setPromptId] = useState<PromptId>('everyday');
  const [customPrompt, setCustomPrompt] = useState('You are my private assistant.');
  const [port, setPort] = useState<number>(5500);
  const [activeIdx, setActiveIdx] = useState(0);

  const entries = useMemo(
    () =>
      cartModelSlugs
        .map((s) => getModelBySlug(s))
        .filter((m): m is ModelEntry => Boolean(m)),
    [cartModelSlugs]
  );

  const chatModels: CartModel[] = useMemo(
    () =>
      entries
        .map((m) => ({ slug: m.slug, name: m.name, tag: ollamaTagOf(m) }))
        .filter((m): m is CartModel => Boolean(m.tag)),
    [entries]
  );

  const iface = INTERFACE_CHOICES.find((c) => c.id === cartInterface) ?? INTERFACE_CHOICES[0];
  const accent = ACCENTS.find((a) => a.id === accentId) ?? ACCENTS[0];
  const systemPrompt =
    promptId === 'custom' ? customPrompt : (PROMPTS.find((x) => x.id === promptId)?.text ?? '');
  const safeIdx = Math.min(activeIdx, Math.max(chatModels.length - 1, 0));

  const isCustom = cartInterface === 'custom-web-ui';
  const IfaceIcon = IFACE_META[cartInterface].icon;
  const setupLink = IFACE_SETUP_LINKS[cartInterface];
  const previewUrl = isCustom ? `http://localhost:${port}/local-ai.html` : iface.localUrl;

  const customHtml = useMemo(
    () =>
      buildLocalAiHtml({
        title: title.trim() || 'Local AI',
        accentHex: accent.hex,
        systemPrompt,
        port,
        models: chatModels,
      }),
    [title, accent.hex, systemPrompt, port, chatModels]
  );

  const bundle = useMemo(() => {
    const b = generateStackBundle(entries, cartInterface, { ...hardware, os }, prefs);
    if (cartInterface !== 'custom-web-ui') return b;
    const swap = (s: string) => s.split('5500').join(String(port));
    return {
      ...b,
      oneLineCommand: swap(b.oneLineCommand),
      downloadScript: swap(b.downloadScript).split(b.customUiStarterHtml).join(customHtml),
    };
  }, [entries, cartInterface, hardware, os, prefs, port, customHtml]);

  return (
    <div className="mx-auto w-full max-w-6xl min-w-0 px-4 py-8 sm:px-6 lg:py-12">
      <AtlasHeroPlate
        patternId="interface-hero-grid"
        eyebrow={
          <span className="inline-flex items-center gap-2 text-[var(--signal)]">
            <Sparkles size={14} aria-hidden="true" />
            Interface Studio
          </span>
        }
        title="Pick your app."
        subtitle="Choose the interface. Keep the weights local."
        rightSlot={
          <>
            <p className="m-0 font-mono text-[9px] uppercase tracking-[0.18em] text-[var(--text-muted)]">
              Live interface
            </p>
            <div className="mt-2 flex min-w-0 items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--signal)]/30 bg-[var(--signal)]/10 text-[var(--signal)]">
                <IfaceIcon size={16} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="m-0 truncate text-sm font-semibold text-[var(--text-primary)]" title={iface.name}>
                  {iface.name}
                </p>
                <p className="m-0 mt-0.5 text-[11px] text-[var(--forest)]">
                  {entries.length} models in stack
                </p>
              </div>
            </div>
            <p className="m-0 mt-3 truncate font-mono text-[10px] text-[var(--text-muted)]" title={hardware.shortName}>
              {hardware.shortName}
            </p>
            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3 py-2 text-[11px] font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--ochre)] hover:text-[var(--ochre)] cursor-pointer"
            >
              Edit stack
            </button>
          </>
        }
        stats={[
          { value: iface.name, label: 'Selected app' },
          { value: `${chatModels.length} ready`, label: 'Chat models' },
          { value: `~${bundle.totalDownloadGb} GB`, label: 'Est. download' },
        ]}
      />

      {/* 1. Picker */}
      <section className="mt-7" aria-labelledby="pick-h">
        <h2 id="pick-h" className="m-0 mb-3 text-base font-semibold text-[var(--text-primary)]">
          1. App
        </h2>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {INTERFACE_CHOICES.map((c) => {
            const m = IFACE_META[c.id];
            const Icon = m.icon;
            const on = c.id === cartInterface;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCartInterface(c.id)}
                aria-pressed={on}
                className={`min-w-0 space-y-1 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                  on
                    ? 'border-[var(--link-wiki)] bg-[var(--bg-subtle)] shadow-sm'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--link-wiki)]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Icon size={15} className="text-[var(--link-wiki)]" aria-hidden="true" />
                  <span className="min-w-0 flex-1 text-sm font-semibold text-[var(--text-primary)]">
                    {c.name}
                  </span>
                  {on ? <Check size={14} className="shrink-0 text-[var(--forest)]" aria-hidden="true" /> : null}
                </span>
                <span className="block text-xs text-[var(--text-secondary)]">{c.tagline}</span>
                <span className="block font-mono text-[10.5px] text-[var(--text-muted)]">{c.localUrl}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Preview + customise */}
      <section className="mt-10" aria-labelledby="prev-h">
        <h2 id="prev-h" className="m-0 mb-4 text-lg font-semibold text-[var(--text-primary)]">
          2. Preview {iface.name} with your models
        </h2>
        <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-3">
            <InterfacePreview
              id={cartInterface}
              models={chatModels}
              activeIdx={safeIdx}
              onSelect={setActiveIdx}
              title={title}
              accent={accent.hex}
              prompt={systemPrompt}
              url={previewUrl}
            />
            <p className="m-0 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
              <Users size={13} aria-hidden="true" />
              {chatModels.length} chat model{chatModels.length === 1 ? '' : 's'} from your Stack Cart.
              <button
                type="button"
                onClick={() => setCartDrawerOpen(true)}
                className="font-medium text-[var(--link-wiki)] underline"
              >
                Edit cart
              </button>
            </p>
          </div>

          <div className="min-w-0 space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
            {!isCustom ? (
              <p className="m-0 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--signal)]">
                Setup &amp; Download
              </p>
            ) : null}
            <h3 className="m-0 flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              {isCustom ? (
                <Palette size={15} className="text-[var(--link-wiki)]" aria-hidden="true" />
              ) : (
                <IfaceIcon size={15} className="text-[var(--link-wiki)]" aria-hidden="true" />
              )}
              {isCustom ? 'Customize' : `How ${iface.name} works`}
            </h3>
            {isCustom ? (
              <>
                <label className="block space-y-1 text-xs font-medium text-[var(--text-secondary)]">
                  App title
                  <input
                    className={FIELD}
                    value={title}
                    maxLength={60}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </label>
                <div className="space-y-1.5">
                  <p className="m-0 text-xs font-medium text-[var(--text-secondary)]">Accent color</p>
                  <div className="flex flex-wrap gap-2">
                    {ACCENTS.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => setAccentId(a.id)}
                        aria-pressed={a.id === accentId}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${
                          a.id === accentId
                            ? 'border-[var(--text-primary)] text-[var(--text-primary)]'
                            : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                        }`}
                      >
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ background: a.hex }}
                          aria-hidden="true"
                        />
                        {a.label}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="block space-y-1 text-xs font-medium text-[var(--text-secondary)]">
                  System prompt
                  <select
                    className={FIELD}
                    value={promptId}
                    onChange={(e) => setPromptId(e.target.value as PromptId)}
                  >
                    {PROMPTS.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.label}
                      </option>
                    ))}
                  </select>
                </label>
                {promptId === 'custom' ? (
                  <textarea
                    className={FIELD}
                    rows={3}
                    value={customPrompt}
                    aria-label="Custom system prompt"
                    onChange={(e) => setCustomPrompt(e.target.value)}
                  />
                ) : (
                  <p className="m-0 text-xs leading-relaxed text-[var(--text-muted)]">{systemPrompt}</p>
                )}
                <div className="space-y-1.5">
                  <p className="m-0 text-xs font-medium text-[var(--text-secondary)]">Port</p>
                  <div className="flex gap-2">
                    {PORTS.map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setPort(n)}
                        aria-pressed={n === port}
                        className={`rounded-md border px-3 py-1 font-mono text-xs ${
                          n === port
                            ? 'border-[var(--link-wiki)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                            : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <>
                <dl className="m-0 space-y-3">
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3">
                    <dt className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                      Interface
                    </dt>
                    <dd className="m-0 mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {IFACE_META[cartInterface].looks}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3">
                    <dt className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                      Connection
                    </dt>
                    <dd className="m-0 mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {IFACE_META[cartInterface].connects}
                    </dd>
                  </div>
                </dl>
                {setupLink ? (
                  <a
                    href={setupLink.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--link-wiki)] px-4 py-2.5 text-xs font-semibold text-white no-underline transition-opacity hover:opacity-90"
                  >
                    <ExternalLink size={14} aria-hidden="true" />
                    {setupLink.label}
                  </a>
                ) : null}
                <p className="m-0 border-t border-[var(--border-hairline)] pt-3 text-[11px] leading-relaxed text-[var(--text-muted)]">
                  Want full UI control? Pick Build Your Own Web UI above.
                </p>
              </>
            )}
          </div>
        </div>
      </section>

      {/* 3. Launch */}
      <section className="mt-10" aria-labelledby="launch-h">
        <h2 id="launch-h" className="m-0 mb-4 text-lg font-semibold text-[var(--text-primary)]">
          3. Launch it
        </h2>
        <div className="min-w-0 space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="group"
              aria-label="Operating system"
              className="inline-flex rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1"
            >
              {OSES.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => setOs(o.id)}
                  aria-pressed={o.id === os}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium ${
                    o.id === os
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <p className="m-0 text-xs text-[var(--text-muted)]">
              Total download ~{bundle.totalDownloadGb} GB, peak memory ~{bundle.peakMemoryGb} GB
            </p>
          </div>
          <p className="m-0 text-xs text-[var(--text-secondary)]">{bundle.verdictLabel}</p>

          <div className="min-w-0 rounded-lg bg-[#111110] p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-wider text-[#aaa59b]">
                <Terminal size={12} aria-hidden="true" /> One-line launch
              </span>
              <CopyButton text={bundle.oneLineCommand} />
            </div>
            <pre className="m-0 max-w-full overflow-x-auto whitespace-pre-wrap break-all font-mono text-xs leading-relaxed text-[#3db893]">
              {bundle.oneLineCommand}
            </pre>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => downloadTextFile(bundle.downloadScript, bundle.scriptFilename)}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--link-wiki)] px-4 py-2 text-sm font-semibold text-white"
            >
              <Download size={15} aria-hidden="true" /> Download Full Setup Script
            </button>
            {isCustom ? (
              <button
                type="button"
                onClick={() => downloadTextFile(customHtml, 'local-ai.html', 'text/html')}
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--link-wiki)]"
              >
                <Globe size={15} aria-hidden="true" /> Download Custom local-ai.html
              </button>
            ) : null}
            {cartInterface === 'open-webui' ? (
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(buildCompose(chatModels), 'docker-compose.yml', 'text/yaml')
                }
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--link-wiki)]"
              >
                <Container size={15} aria-hidden="true" /> Download docker-compose.yml
              </button>
            ) : null}
          </div>

          <p className="m-0 flex items-start gap-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            <Rocket size={14} className="mt-0.5 shrink-0 text-[var(--ochre)]" aria-hidden="true" />
            <span className="min-w-0 break-words">
              When it finishes, open <strong>{isCustom ? previewUrl : bundle.openTarget}</strong>.
              {isCustom
                ? ' Double-clicking local-ai.html also works once Ollama runs with OLLAMA_ORIGINS="*".'
                : ''}
            </span>
          </p>
        </div>
      </section>
    </div>
  );
}
