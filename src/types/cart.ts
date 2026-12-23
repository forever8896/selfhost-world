export type InterfaceChoiceId =
  | 'openweights-studio'
  | 'open-webui'
  | 'lm-studio'
  | 'anythingllm'
  | 'opencode'
  | 'custom-web-ui';

export interface InterfaceChoice {
  id: InterfaceChoiceId;
  name: string;
  tagline: string;
  bestFor: string;
  localUrl: string;
  launchNote: string;
  supportsDocuments: boolean;
  supportsCoding: boolean;
}

export const INTERFACE_CHOICES: InterfaceChoice[] = [
  {
    id: 'openweights-studio',
    name: 'OpenWeights Studio',
    tagline: 'Lightweight all-in-one local workspace (Recommended)',
    bestFor: 'Instant streaming chat, Whisper audio transcription, Kokoro voice, and PDF search—zero login, zero hidden tools.',
    localUrl: 'http://localhost:8080',
    launchNote: 'One tiny local Python app that wires every model in your cart into working tabs (Chat, Transcribe, Voice, Documents).',
    supportsDocuments: true,
    supportsCoding: true,
  },
  {
    id: 'open-webui',
    name: 'Open WebUI',
    tagline: 'Full multi-user ChatGPT-style web workspace',
    bestFor: 'Teams or power users who want user accounts, plugins, and a heavier Docker/Python web UI.',
    localUrl: 'http://localhost:8080',
    launchNote: 'Starts Open WebUI with Calendar/Automation tool bloat and login wall disabled.',
    supportsDocuments: true,
    supportsCoding: true,
  },
  {
    id: 'lm-studio',
    name: 'LM Studio',
    tagline: 'Native desktop app (Mac, Windows, Linux)',
    bestFor: 'Point-and-click simplicity with zero background services to manage.',
    localUrl: 'http://localhost:1234',
    launchNote: 'Downloads and loads your models visually and exposes a local OpenAI-compatible API.',
    supportsDocuments: true,
    supportsCoding: true,
  },
  {
    id: 'anythingllm',
    name: 'AnythingLLM',
    tagline: 'Private PDF & folder knowledge workspace',
    bestFor: 'Dropping in PDFs, notes, contracts, and folders for cited offline answers.',
    localUrl: 'http://localhost:3001',
    launchNote: 'Desktop app with built-in document chunking and vector search wired to Ollama.',
    supportsDocuments: true,
    supportsCoding: false,
  },
  {
    id: 'opencode',
    name: 'OpenCode / VS Code',
    tagline: 'Terminal & editor coding agent',
    bestFor: 'Multi-file code edits, repository Q&A, and autocomplete on local repos.',
    localUrl: 'http://localhost:11434/v1',
    launchNote: 'Connects OpenCode CLI or Continue.dev directly to your local Ollama server.',
    supportsDocuments: false,
    supportsCoding: true,
  },
  {
    id: 'custom-web-ui',
    name: 'Build Your Own Web UI',
    tagline: 'Single-file HTML/JS app + local API',
    bestFor: 'Shipping your own custom web interface talking to http://localhost:11434/v1.',
    localUrl: 'http://localhost:5500',
    launchNote: 'Starts Ollama with CORS enabled and writes a working index.html chat interface you own.',
    supportsDocuments: false,
    supportsCoding: true,
  },
];

export interface GeneratedStackBundle {
  /** Single copy-paste command installing runtime (if needed), pulling models, and launching the chosen UI */
  oneLineCommand: string;
  /** Complete formatted shell or PowerShell script ready to download as setup-my-ai.sh / .ps1 */
  downloadScript: string;
  scriptFilename: string;
  /** Exact URL or app step to open once the command finishes */
  openTarget: string;
  /** Summary of total disk download across all models in cart */
  totalDownloadGb: number;
  /** Peak memory needed when running the largest single model in the cart */
  peakMemoryGb: number;
  /** Human-readable verdict for the whole cart on this computer */
  verdictLabel: string;
  verdictTone: 'great' | 'tight' | 'heavy';
  /** Minimal self-contained starter code for building your own web interface against the local stack */
  customUiStarterHtml: string;
  /** Clean 10-line fetch / curl snippet for developers */
  apiSnippet: string;
}
