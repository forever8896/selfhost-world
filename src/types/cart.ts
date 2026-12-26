export type InterfaceChoiceId =
  | 'lm-studio'
  | 'anythingllm'
  | 'open-webui'
  | 'opencode'
  | 'custom-web-ui';

export interface InterfaceChoice {
  id: InterfaceChoiceId;
  name: string;
  tagline: string;
  bestFor: string;
  /** Where the user goes once setup finishes: a loopback URL or an honest app step */
  localUrl: string;
  /** Plain-English instruction shown after the command finishes */
  openInstruction: string;
  launchNote: string;
  supportsDocuments: boolean;
  supportsCoding: boolean;
}

export const INTERFACE_CHOICES: InterfaceChoice[] = [
  {
    id: 'lm-studio',
    name: 'LM Studio',
    tagline: 'Native desktop app (Mac, Windows, Linux)',
    bestFor: 'Point-and-click simplicity with zero background services to manage.',
    localUrl: 'LM Studio Desktop → Chat',
    openInstruction: 'Open the LM Studio app, go to Chat, and pick one of your downloaded models.',
    launchNote: 'Installs LM Studio plus its lms CLI and downloads every model in your stack with lms get.',
    supportsDocuments: true,
    supportsCoding: true,
  },
  {
    id: 'anythingllm',
    name: 'AnythingLLM',
    tagline: 'Private PDF & folder knowledge workspace',
    bestFor: 'Dropping in PDFs, notes, contracts, and folders for cited offline answers.',
    localUrl: 'AnythingLLM Desktop',
    openInstruction: 'Open the AnythingLLM Desktop app, then Settings → LLM Provider → Ollama (http://127.0.0.1:11434).',
    launchNote: 'Desktop app with built-in document chunking and vector search, using your local Ollama models.',
    supportsDocuments: true,
    supportsCoding: false,
  },
  {
    id: 'open-webui',
    name: 'Open WebUI',
    tagline: 'ChatGPT-style browser workspace for Ollama',
    bestFor: 'Browser chat with sidebar history, model switching, and file uploads.',
    localUrl: 'http://127.0.0.1:8080',
    openInstruction: 'Open http://127.0.0.1:8080 in your browser (bound to this computer only).',
    launchNote: 'Starts Open WebUI on 127.0.0.1 only, with Calendar/Automation tool bloat and the login wall disabled.',
    supportsDocuments: true,
    supportsCoding: true,
  },
  {
    id: 'opencode',
    name: 'OpenCode / VS Code',
    tagline: 'Terminal coding agent wired to local Ollama',
    bestFor: 'Multi-file code edits, repository Q&A, and autocomplete on local repos.',
    localUrl: 'Run opencode in your project folder',
    openInstruction: 'cd into your project folder and run opencode (it is preconfigured for your local Ollama models).',
    launchNote: 'Writes ~/.config/opencode/opencode.json so the OpenCode CLI uses your local Ollama models.',
    supportsDocuments: false,
    supportsCoding: true,
  },
  {
    id: 'custom-web-ui',
    name: 'Build Your Own Web UI',
    tagline: 'Single-file HTML/JS app + local API',
    bestFor: 'Shipping your own custom web interface talking to http://127.0.0.1:11434/v1.',
    localUrl: 'http://127.0.0.1:5500/local-ai.html',
    openInstruction: 'Open http://127.0.0.1:5500/local-ai.html in your browser (served from ~/my-local-ai on this computer only).',
    launchNote: 'Starts Ollama and writes a working local-ai.html chat interface you own, served on 127.0.0.1 only.',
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
