#!/usr/bin/env python3
"""
OpenWeights Local Studio — Lightweight, zero-bloat local workspace.
Wires EVERY model in your OpenWeights stack into one clean browser app:
  - Chat tab        -> Ollama streaming chat (no injected calendar/automation tools)
  - Transcribe tab  -> faster-whisper offline speech-to-text (audio upload + mic)
  - Voice tab       -> Kokoro natural offline text-to-speech (+ Read Aloud on replies)
  - Documents tab   -> Ollama /api/embed local RAG with citations (.pdf, .txt, .md)

Standard-library HTTP server: zero web framework dependencies, zero login wall.
"""

from __future__ import annotations

import io
import json
import math
import os
import sys
import tempfile
import traceback
import urllib.error
import urllib.request
from email.parser import BytesParser
from email.policy import default as email_default_policy
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

OLLAMA_HOST = os.environ.get("OLLAMA_HOST", "http://127.0.0.1:11434").rstrip("/")
PORT = int(os.environ.get("OW_PORT", "8080"))
DEFAULT_CHAT_MODEL = os.environ.get("OW_CHAT_MODEL", "")
DEFAULT_EMBED_MODEL = os.environ.get("OW_EMBED_MODEL", "nomic-embed-text:v1.5")
DATA_DIR = Path.home() / ".openweights"
DOCS_FILE = DATA_DIR / "docs.json"

_whisper_model = None
_kokoro_pipeline = None


def _has_module(name: str) -> bool:
    try:
        __import__(name)
        return True
    except Exception:
        return False


def ollama_request(path: str, payload: dict[str, Any] | None = None, timeout: int = 120) -> Any:
    url = f"{OLLAMA_HOST}{path}"
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    headers = {"Content-Type": "application/json"} if data is not None else {}
    req = urllib.request.Request(url, data=data, headers=headers, method="POST" if data is not None else "GET")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def list_ollama_models() -> tuple[list[str], list[str], bool]:
    try:
        data = ollama_request("/api/tags", timeout=5)
        names = [m.get("name", "") for m in data.get("models", []) if m.get("name")]
        embed_models = [n for n in names if any(k in n.lower() for k in ("embed", "bge", "rerank", "minilm"))]
        chat_models = [n for n in names if n not in embed_models]
        return chat_models, embed_models, True
    except Exception:
        return [], [], False


def load_docs() -> list[dict[str, Any]]:
    if not DOCS_FILE.exists():
        return []
    try:
        return json.loads(DOCS_FILE.read_text(encoding="utf-8"))
    except Exception:
        return []


def save_docs(docs: list[dict[str, Any]]) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    DOCS_FILE.write_text(json.dumps(docs), encoding="utf-8")


def chunk_text(text: str, size: int = 800, overlap: int = 140) -> list[str]:
    clean = " ".join(text.split())
    if not clean:
        return []
    chunks: list[str] = []
    start = 0
    while start < len(clean):
        end = min(len(clean), start + size)
        chunks.append(clean[start:end])
        if end >= len(clean):
            break
        start = max(0, end - overlap)
    return chunks


def extract_document_text(filename: str, raw: bytes) -> str:
    lower = filename.lower()
    if lower.endswith(".pdf"):
        try:
            from pypdf import PdfReader  # type: ignore

            reader = PdfReader(io.BytesIO(raw))
            pages = [(page.extract_text() or "").strip() for page in reader.pages]
            text = "\n\n".join(p for p in pages if p)
            if not text:
                raise RuntimeError("No selectable text found in this PDF.")
            return text
        except ImportError as exc:
            raise RuntimeError(
                "PDF support needs pypdf. Install it with: uv pip install --python ~/.openweights/venv/bin/python pypdf"
            ) from exc
    return raw.decode("utf-8", errors="replace")


def embed_texts(texts: list[str], model_name: str) -> list[list[float]]:
    res = ollama_request("/api/embed", {"model": model_name, "input": texts}, timeout=180)
    embeddings = res.get("embeddings")
    if not embeddings:
        raise RuntimeError(f"Ollama did not return embeddings for model '{model_name}'.")
    return embeddings


def cosine_sim(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0 or nb == 0:
        return 0.0
    return dot / (na * nb)


def get_whisper():
    global _whisper_model
    if _whisper_model is None:
        from faster_whisper import WhisperModel  # type: ignore

        _whisper_model = WhisperModel("large-v3-turbo", device="auto", compute_type="auto")
    return _whisper_model


def get_kokoro():
    global _kokoro_pipeline
    if _kokoro_pipeline is None:
        from kokoro import KPipeline  # type: ignore

        _kokoro_pipeline = KPipeline(lang_code="a")
    return _kokoro_pipeline


HTML_PAGE = r"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>OpenWeights Local Studio</title>
  <style>
    :root {
      --bg: #f5f3ee; --surface: #fcfbf8; --subtle: #ebe7de; --border: #ded9ce;
      --ink: #141311; --muted: #5d5952; --signal: #c84b28; --forest: #1b5e4b;
      --ochre: #a9711b; --ultra: #1e3f8a; --plum: #7f2f4c;
    }
    .dark {
      --bg: #111110; --surface: #181715; --subtle: #22211e; --border: #2f2d28;
      --ink: #f4f1ea; --muted: #a6a095; --signal: #e86a42; --forest: #3db893;
      --ochre: #e0a84b; --ultra: #648df5; --plum: #d66b8e;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0; background: var(--bg); color: var(--ink);
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif;
      line-height: 1.5; min-height: 100vh; display: flex; flex-direction: column;
    }
    header {
      border-bottom: 1px solid var(--border); background: var(--surface);
      padding: 12px 20px; display: flex; align-items: center; justify-content: space-between;
      gap: 12px; flex-wrap: wrap; position: sticky; top: 0; z-index: 20;
    }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 700; letter-spacing: -0.02em; }
    .brand small { font-weight: 500; color: var(--muted); font-size: 12px; }
    .pills { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
    .pill {
      font-size: 11px; font-weight: 600; padding: 3px 9px; border-radius: 999px;
      border: 1px solid var(--border); background: var(--subtle); color: var(--muted);
      display: inline-flex; align-items: center; gap: 5px;
    }
    .pill.live { border-color: color-mix(in srgb, var(--forest) 45%, transparent); color: var(--forest); background: color-mix(in srgb, var(--forest) 10%, transparent); }
    .dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
    nav.tabs {
      display: flex; gap: 6px; padding: 10px 20px; border-bottom: 1px solid var(--border);
      background: var(--bg); overflow-x: auto;
    }
    .tab {
      border: 1px solid var(--border); background: var(--surface); color: var(--muted);
      padding: 8px 14px; border-radius: 10px; font-size: 13px; font-weight: 600;
      cursor: pointer; white-space: nowrap; display: inline-flex; align-items: center; gap: 7px;
    }
    .tab.active { background: var(--ink); color: var(--bg); border-color: var(--ink); }
    .tab .badge { font-size: 10px; opacity: 0.78; font-weight: 500; }
    main { flex: 1; width: 100%; max-width: 920px; margin: 0 auto; padding: 20px; display: flex; flex-direction: column; }
    .panel { display: none; flex-direction: column; gap: 14px; flex: 1; }
    .panel.active { display: flex; }
    .toolbar {
      display: flex; gap: 10px; align-items: center; justify-content: space-between;
      flex-wrap: wrap; padding: 10px 14px; border: 1px solid var(--border);
      border-radius: 12px; background: var(--surface);
    }
    select, input[type="text"], textarea {
      background: var(--bg); color: var(--ink); border: 1px solid var(--border);
      border-radius: 10px; padding: 8px 12px; font-size: 14px; font-family: inherit;
    }
    button.btn {
      border: 1px solid var(--border); background: var(--surface); color: var(--ink);
      padding: 8px 14px; border-radius: 10px; font-size: 13px; font-weight: 600; cursor: pointer;
    }
    button.btn:hover { border-color: var(--ink); }
    button.btn.primary { background: var(--signal); color: #fff; border-color: var(--signal); }
    button.btn.primary:disabled { opacity: 0.5; cursor: not-allowed; }
    .chat-log {
      flex: 1; min-height: 360px; max-height: 60vh; overflow-y: auto;
      display: flex; flex-direction: column; gap: 12px; padding: 4px 2px;
    }
    .msg {
      padding: 13px 16px; border-radius: 14px; border: 1px solid var(--border);
      background: var(--surface); max-width: 88%; white-space: pre-wrap; word-break: break-word;
    }
    .msg.user { align-self: flex-end; background: var(--ink); color: var(--bg); border-color: var(--ink); }
    .msg.assistant { align-self: flex-start; }
    .msg-meta {
      display: flex; align-items: center; gap: 10px; margin-top: 8px; font-size: 11px; color: var(--muted);
    }
    .msg-meta button {
      background: none; border: 1px solid var(--border); color: var(--ink);
      border-radius: 999px; padding: 2px 9px; font-size: 11px; cursor: pointer;
    }
    .composer { display: flex; gap: 8px; align-items: flex-end; }
    .composer textarea { flex: 1; resize: vertical; min-height: 46px; max-height: 160px; }
    .card {
      border: 1px solid var(--border); background: var(--surface);
      border-radius: 14px; padding: 18px; display: flex; flex-direction: column; gap: 12px;
    }
    .muted { color: var(--muted); font-size: 13px; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
    .drop {
      border: 1.5px dashed var(--border); border-radius: 12px; padding: 22px; text-align: center;
      background: var(--bg); cursor: pointer;
    }
    .drop:hover { border-color: var(--signal); }
    .doc-list { display: flex; flex-wrap: wrap; gap: 8px; }
    .cite {
      border-left: 3px solid var(--ultra); padding: 8px 12px; background: var(--bg);
      border-radius: 0 8px 8px 0; font-size: 12px;
    }
    .empty { text-align: center; padding: 40px 16px; color: var(--muted); }
    label.toggle { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--muted); cursor: pointer; }
    audio { width: 100%; }
  </style>
</head>
<body>
  <header>
    <div class="brand">
      <svg width="26" height="26" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <circle cx="18" cy="18" r="15" stroke="currentColor" stroke-width="1.6"/>
        <polygon points="18,4 21.5,18 18,16 14.5,18" fill="var(--signal)"/>
        <polygon points="18,32 21.5,18 18,20 14.5,18" fill="currentColor" opacity="0.45"/>
        <circle cx="18" cy="18" r="2.2" fill="var(--bg)" stroke="currentColor" stroke-width="1.4"/>
      </svg>
      <div>
        <div>OpenWeights Local Studio</div>
        <small>100% private · localhost · zero hidden tools</small>
      </div>
    </div>
    <div class="pills" id="statusPills"></div>
    <button class="btn" id="themeBtn" type="button">Dark mode</button>
  </header>

  <nav class="tabs" id="tabBar">
    <button class="tab active" data-tab="chat">Chat <span class="badge" id="chatBadge">Ollama</span></button>
    <button class="tab" data-tab="transcribe">Transcribe <span class="badge" id="whisperBadge">Whisper</span></button>
    <button class="tab" data-tab="voice">Voice / Read Aloud <span class="badge" id="kokoroBadge">Kokoro</span></button>
    <button class="tab" data-tab="docs">Documents <span class="badge" id="docsBadge">RAG</span></button>
  </nav>

  <main>
    <!-- CHAT -->
    <section class="panel active" id="panel-chat">
      <div class="toolbar">
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <label for="modelSelect" class="muted">Model</label>
          <select id="modelSelect"></select>
          <label class="toggle" title="Skip hidden reasoning monologues on Qwen3 models for instant replies">
            <input type="checkbox" id="fastMode" checked /> Fast replies (no hidden thinking)
          </label>
        </div>
        <button class="btn" id="clearChatBtn" type="button">New chat</button>
      </div>
      <div class="chat-log" id="chatLog">
        <div class="empty">Say hello—your conversation stays 100% on this machine with clean memory and zero extra tool bloat.</div>
      </div>
      <form class="composer" id="chatForm">
        <button class="btn" id="chatMicBtn" type="button" title="Record voice with local Whisper" style="display:none;">Mic</button>
        <textarea id="chatInput" placeholder="Ask anything locally... (Enter to send, Shift+Enter for newline)"></textarea>
        <button class="btn primary" id="sendBtn" type="submit">Send</button>
      </form>
    </section>

    <!-- TRANSCRIBE -->
    <section class="panel" id="panel-transcribe">
      <div class="card">
        <div>
          <strong>Offline Audio &amp; Voice Transcription (Whisper)</strong>
          <div class="muted" id="whisperStatusNote">Drop an MP3, WAV, M4A, or MP4 file—or record straight from your microphone.</div>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
          <label class="btn primary" style="cursor:pointer;">
            Choose audio / video file
            <input type="file" id="audioFileInput" accept="audio/*,video/*" hidden />
          </label>
          <button class="btn" id="recordBtn" type="button">Record from microphone</button>
          <span class="muted" id="transcribeState"></span>
        </div>
        <textarea id="transcriptOut" rows="9" placeholder="Your timestamped transcript will appear here..."></textarea>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn" id="copyTranscriptBtn" type="button">Copy transcript</button>
          <button class="btn primary" id="sendTranscriptBtn" type="button">Summarize in Chat</button>
        </div>
      </div>
    </section>

    <!-- VOICE -->
    <section class="panel" id="panel-voice">
      <div class="card">
        <div>
          <strong>Natural Local Speech (Kokoro 82M)</strong>
          <div class="muted" id="kokoroStatusNote">Paste any article, notes, or draft to hear it read aloud offline.</div>
        </div>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
          <label class="muted" for="voiceSelect">Voice</label>
          <select id="voiceSelect">
            <option value="af_heart">Heart (Warm US Female)</option>
            <option value="af_bella">Bella (Clear US Female)</option>
            <option value="am_michael">Michael (Calm US Male)</option>
            <option value="bf_emma">Emma (British Female)</option>
            <option value="bm_george">George (British Male)</option>
          </select>
          <button class="btn primary" id="speakBtn" type="button">Generate speech</button>
          <span class="muted" id="speakState"></span>
        </div>
        <textarea id="speakInput" rows="5" placeholder="Paste text you want read aloud locally...">Welcome to your private local AI studio. Every word you type and hear stays completely on your own computer.</textarea>
        <audio id="audioPlayer" controls style="display:none;"></audio>
      </div>
    </section>

    <!-- DOCUMENTS -->
    <section class="panel" id="panel-docs">
      <div class="card">
        <div>
          <strong>Private Document Q&amp;A (Local Embeddings + Chat)</strong>
          <div class="muted" id="docsStatusNote">Drop PDF, Markdown, or text files. Indexed locally using your Ollama embedding model—never uploaded anywhere.</div>
        </div>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
          <label class="btn primary" style="cursor:pointer;">
            Add PDF / TXT / MD
            <input type="file" id="docFileInput" accept=".pdf,.txt,.md,.markdown,.csv,.json" hidden />
          </label>
          <select id="embedSelect"></select>
          <button class="btn" id="clearDocsBtn" type="button">Clear files</button>
          <span class="muted" id="docUploadState"></span>
        </div>
        <div class="doc-list" id="docList"></div>
      </div>
      <div class="card">
        <form id="docQueryForm" style="display:flex;gap:8px;flex-wrap:wrap;">
          <input type="text" id="docQuestion" style="flex:1;min-width:220px;" placeholder="Ask a question across your local files..." />
          <button class="btn primary" id="docAskBtn" type="submit">Search &amp; Answer</button>
        </form>
        <div id="docAnswer" style="white-space:pre-wrap;"></div>
        <div id="docCites" style="display:flex;flex-direction:column;gap:8px;"></div>
      </div>
    </section>
  </main>

  <script>
    let state = { chatModels: [], embedModels: [], whisper: false, kokoro: false, docs: [], history: [] };
    let mediaRecorder = null, audioChunks = [], activeMicTarget = null;

    const $ = (id) => document.getElementById(id);
    const savedTheme = localStorage.getItem('ow-studio-theme');
    if (savedTheme === 'dark') { document.documentElement.classList.add('dark'); $('themeBtn').textContent = 'Light mode'; }
    $('themeBtn').onclick = () => {
      const dark = document.documentElement.classList.toggle('dark');
      localStorage.setItem('ow-studio-theme', dark ? 'dark' : 'light');
      $('themeBtn').textContent = dark ? 'Light mode' : 'Dark mode';
    };

    function switchTab(name) {
      document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
      document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('active', p.id === 'panel-' + name));
    }
    document.querySelectorAll('.tab').forEach((t) => { t.onclick = () => switchTab(t.dataset.tab); });

    async function loadStatus() {
      const res = await fetch('/api/status');
      const s = await res.json();
      state.chatModels = s.chatModels || [];
      state.embedModels = s.embedModels || [];
      state.whisper = !!s.whisper;
      state.kokoro = !!s.kokoro;
      state.docs = s.docs || [];

      const pills = [];
      pills.push(`<span class="pill ${s.ollamaOnline ? 'live' : ''}"><span class="dot"></span>${s.ollamaOnline ? 'Ollama ready' : 'Ollama offline'}</span>`);
      if (state.whisper) pills.push('<span class="pill live"><span class="dot"></span>Whisper ready</span>');
      if (state.kokoro) pills.push('<span class="pill live"><span class="dot"></span>Kokoro voice ready</span>');
      if (state.embedModels.length) pills.push('<span class="pill live"><span class="dot"></span>Docs RAG ready</span>');
      $('statusPills').innerHTML = pills.join('');

      const ms = $('modelSelect');
      ms.innerHTML = state.chatModels.length
        ? state.chatModels.map((m) => `<option value="${m}" ${m === s.defaultChatModel ? 'selected' : ''}>${m}</option>`).join('')
        : '<option value="">No chat models pulled yet</option>';
      $('chatBadge').textContent = state.chatModels[0] || 'Ollama';

      const es = $('embedSelect');
      es.innerHTML = state.embedModels.length
        ? state.embedModels.map((m) => `<option value="${m}" ${m === s.defaultEmbedModel ? 'selected' : ''}>${m}</option>`).join('')
        : `<option value="${s.defaultEmbedModel}">${s.defaultEmbedModel} (pull with ollama)</option>`;

      $('whisperBadge').textContent = state.whisper ? 'Ready' : 'Not installed';
      $('kokoroBadge').textContent = state.kokoro ? 'Ready' : 'Not installed';
      $('docsBadge').textContent = state.docs.length ? `${state.docs.length} file(s)` : (state.embedModels.length ? 'Ready' : 'Needs embed');
      $('chatMicBtn').style.display = state.whisper ? 'inline-block' : 'none';
      if (!state.whisper) $('whisperStatusNote').textContent = 'Whisper is not installed in this Python environment yet. Add Whisper to your stack on OpenWeights to enable offline transcription.';
      if (!state.kokoro) $('kokoroStatusNote').textContent = 'Kokoro is not installed in this Python environment yet. Add Kokoro 82M to your stack on OpenWeights to enable local speech.';
      renderDocList();
    }

    function renderDocList() {
      const el = $('docList');
      if (!state.docs.length) { el.innerHTML = '<span class="muted">No files indexed yet.</span>'; return; }
      el.innerHTML = state.docs.map((d) => `<span class="pill live">${d.name} (${d.chunks} chunks)</span>`).join('');
      $('docsBadge').textContent = `${state.docs.length} file(s)`;
    }

    function appendMessage(role, text) {
      const log = $('chatLog');
      const empty = log.querySelector('.empty');
      if (empty) empty.remove();
      const wrap = document.createElement('div');
      wrap.className = 'msg ' + role;
      const body = document.createElement('div');
      body.textContent = text;
      wrap.appendChild(body);
      log.appendChild(wrap);
      log.scrollTop = log.scrollHeight;
      return { wrap, body };
    }

    async function speakTextInline(text, btn) {
      const prev = btn.textContent;
      btn.textContent = 'Generating audio...';
      btn.disabled = true;
      try {
        const res = await fetch('/api/speak', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, voice: $('voiceSelect').value }),
        });
        if (!res.ok) throw new Error(await res.text());
        const blob = await res.blob();
        const audio = new Audio(URL.createObjectURL(blob));
        audio.play();
      } catch (err) {
        alert('Speech error: ' + err.message);
      } finally {
        btn.textContent = prev;
        btn.disabled = false;
      }
    }

    async function sendChat(textOverride) {
      const input = $('chatInput');
      const text = (textOverride ?? input.value).trim();
      const model = $('modelSelect').value;
      if (!text || !model) return;
      if (textOverride === undefined) input.value = '';
      appendMessage('user', text);
      state.history.push({ role: 'user', content: text });

      const { wrap, body } = appendMessage('assistant', '');
      body.textContent = '...';
      $('sendBtn').disabled = true;
      const started = performance.now();
      let full = '';
      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model,
            messages: state.history,
            think: !$('fastMode').checked,
          }),
        });
        if (!res.ok) throw new Error(await res.text());
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buf = '';
        body.textContent = '';
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const lines = buf.split('\n');
          buf = lines.pop() || '';
          for (const line of lines) {
            if (!line.trim()) continue;
            const obj = JSON.parse(line);
            const delta = obj.message?.content || '';
            if (delta) {
              full += delta;
              body.textContent = full;
              $('chatLog').scrollTop = $('chatLog').scrollHeight;
            }
          }
        }
        state.history.push({ role: 'assistant', content: full });
        const secs = ((performance.now() - started) / 1000).toFixed(1);
        const meta = document.createElement('div');
        meta.className = 'msg-meta';
        meta.innerHTML = `<span>${model} · ${secs}s</span>`;
        if (state.kokoro && full) {
          const sb = document.createElement('button');
          sb.type = 'button';
          sb.textContent = 'Read aloud';
          sb.onclick = () => speakTextInline(full, sb);
          meta.appendChild(sb);
        }
        wrap.appendChild(meta);
      } catch (err) {
        body.textContent = 'Error: ' + err.message;
      } finally {
        $('sendBtn').disabled = false;
      }
    }

    $('chatForm').onsubmit = (e) => { e.preventDefault(); sendChat(); };
    $('chatInput').onkeydown = (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat(); }
    };
    $('clearChatBtn').onclick = () => {
      state.history = [];
      $('chatLog').innerHTML = '<div class="empty">Fresh conversation started.</div>';
    };

    async function transcribeBlob(blob, filename, target) {
      const label = target === 'chat' ? $('chatMicBtn') : $('transcribeState');
      if (target === 'chat') label.textContent = 'Transcribing...';
      else label.textContent = 'Transcribing locally with Whisper...';
      try {
        const fd = new FormData();
        fd.append('file', blob, filename);
        const res = await fetch('/api/transcribe', { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Transcription failed');
        if (target === 'chat') {
          $('chatInput').value = data.text;
          $('chatInput').focus();
        } else {
          $('transcriptOut').value = data.formatted || data.text;
          label.textContent = `Done (${data.language || 'auto'})`;
        }
      } catch (err) {
        if (target === 'chat') alert(err.message);
        else label.textContent = 'Error: ' + err.message;
      } finally {
        if (target === 'chat') label.textContent = 'Mic';
      }
    }

    $('audioFileInput').onchange = (e) => {
      const f = e.target.files?.[0];
      if (f) transcribeBlob(f, f.name, 'tab');
    };

    async function toggleRecord(target, btn) {
      if (mediaRecorder && mediaRecorder.state === 'recording') {
        mediaRecorder.stop();
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioChunks = [];
        activeMicTarget = target;
        mediaRecorder = new MediaRecorder(stream);
        mediaRecorder.ondataavailable = (ev) => { if (ev.data.size) audioChunks.push(ev.data); };
        mediaRecorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          btn.textContent = target === 'chat' ? 'Mic' : 'Record from microphone';
          const blob = new Blob(audioChunks, { type: mediaRecorder.mimeType || 'audio/webm' });
          transcribeBlob(blob, 'recording.webm', activeMicTarget);
        };
        mediaRecorder.start();
        btn.textContent = 'Stop recording';
      } catch (err) {
        alert('Microphone access error: ' + err.message);
      }
    }
    $('recordBtn').onclick = () => toggleRecord('tab', $('recordBtn'));
    $('chatMicBtn').onclick = () => toggleRecord('chat', $('chatMicBtn'));
    $('copyTranscriptBtn').onclick = () => navigator.clipboard.writeText($('transcriptOut').value);
    $('sendTranscriptBtn').onclick = () => {
      const t = $('transcriptOut').value.trim();
      if (!t) return;
      switchTab('chat');
      sendChat('Summarize this transcript into key points and action items:\n\n' + t);
    };

    $('speakBtn').onclick = async () => {
      const text = $('speakInput').value.trim();
      if (!text) return;
      $('speakBtn').disabled = true;
      $('speakState').textContent = 'Generating speech locally with Kokoro...';
      try {
        const res = await fetch('/api/speak', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, voice: $('voiceSelect').value }),
        });
        if (!res.ok) throw new Error(await res.text());
        const blob = await res.blob();
        const player = $('audioPlayer');
        player.src = URL.createObjectURL(blob);
        player.style.display = 'block';
        player.play();
        $('speakState').textContent = 'Ready';
      } catch (err) {
        $('speakState').textContent = 'Error: ' + err.message;
      } finally {
        $('speakBtn').disabled = false;
      }
    };

    $('docFileInput').onchange = async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      $('docUploadState').textContent = `Indexing ${f.name} locally...`;
      try {
        const fd = new FormData();
        fd.append('file', f, f.name);
        fd.append('embedModel', $('embedSelect').value);
        const res = await fetch('/api/docs/upload', { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Indexing failed');
        state.docs = data.docs || [];
        renderDocList();
        $('docUploadState').textContent = `Indexed ${f.name} (${data.addedChunks} chunks)`;
      } catch (err) {
        $('docUploadState').textContent = 'Error: ' + err.message;
      }
    };

    $('clearDocsBtn').onclick = async () => {
      await fetch('/api/docs/clear', { method: 'POST' });
      state.docs = [];
      renderDocList();
      $('docAnswer').textContent = '';
      $('docCites').innerHTML = '';
    };

    $('docQueryForm').onsubmit = async (e) => {
      e.preventDefault();
      const q = $('docQuestion').value.trim();
      if (!q) return;
      $('docAskBtn').disabled = true;
      $('docAnswer').textContent = 'Searching your local documents...';
      $('docCites').innerHTML = '';
      try {
        const res = await fetch('/api/docs/query', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question: q,
            chatModel: $('modelSelect').value,
            embedModel: $('embedSelect').value,
            think: !$('fastMode').checked,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Search failed');
        $('docAnswer').textContent = data.answer || '';
        $('docCites').innerHTML = (data.citations || []).map((c) =>
          `<div class="cite"><strong>${c.name}</strong> <span class="muted">(${Math.round(c.score * 100)}% match)</span><div>${c.text}</div></div>`
        ).join('');
      } catch (err) {
        $('docAnswer').textContent = 'Error: ' + err.message;
      } finally {
        $('docAskBtn').disabled = false;
      }
    };

    loadStatus();
  </script>
</body>
</html>
"""


def parse_multipart(content_type: str, body: bytes) -> dict[str, dict[str, Any]]:
    """Zero-dependency multipart/form-data parser compatible with Python 3.8-3.14+."""
    header = f"Content-Type: {content_type}\r\nMIME-Version: 1.0\r\n\r\n".encode("utf-8")
    msg = BytesParser(policy=email_default_policy).parsebytes(header + body)
    parts: dict[str, dict[str, Any]] = {}
    if msg.is_multipart():
        for part in msg.iter_parts():
            name = part.get_param("name", header="content-disposition")
            if not name:
                continue
            parts[name] = {
                "filename": part.get_filename(),
                "data": part.get_payload(decode=True) or b"",
            }
    return parts


class StudioHandler(BaseHTTPRequestHandler):
    def log_message(self, fmt: str, *args: Any) -> None:
        return

    def _send_json(self, obj: Any, status: int = 200) -> None:
        raw = json.dumps(obj).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def _read_json(self) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length", "0"))
        body = self.rfile.read(length) if length > 0 else b"{}"
        return json.loads(body.decode("utf-8"))

    def do_GET(self) -> None:
        if self.path in ("/", "/index.html"):
            raw = HTML_PAGE.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)
            return

        if self.path == "/api/status":
            chat_models, embed_models, online = list_ollama_models()
            docs = load_docs()
            doc_summary = [{"name": d["name"], "chunks": len(d.get("chunks", []))} for d in docs]
            default_chat = DEFAULT_CHAT_MODEL if DEFAULT_CHAT_MODEL in chat_models else (chat_models[0] if chat_models else "")
            default_embed = DEFAULT_EMBED_MODEL if DEFAULT_EMBED_MODEL in embed_models else (embed_models[0] if embed_models else DEFAULT_EMBED_MODEL)
            self._send_json(
                {
                    "ollamaOnline": online,
                    "chatModels": chat_models,
                    "embedModels": embed_models,
                    "defaultChatModel": default_chat,
                    "defaultEmbedModel": default_embed,
                    "whisper": _has_module("faster_whisper"),
                    "kokoro": _has_module("kokoro") and _has_module("soundfile"),
                    "docs": doc_summary,
                }
            )
            return

        self.send_error(404, "Not found")

    def do_POST(self) -> None:
        try:
            if self.path == "/api/chat":
                body = self._read_json()
                payload: dict[str, Any] = {
                    "model": body["model"],
                    "messages": body.get("messages", []),
                    "stream": True,
                }
                if body.get("think") is False:
                    payload["think"] = False
                req = urllib.request.Request(
                    f"{OLLAMA_HOST}/api/chat",
                    data=json.dumps(payload).encode("utf-8"),
                    headers={"Content-Type": "application/json"},
                    method="POST",
                )
                with urllib.request.urlopen(req, timeout=300) as resp:
                    self.send_response(200)
                    self.send_header("Content-Type", "application/x-ndjson")
                    self.end_headers()
                    for line in resp:
                        self.wfile.write(line)
                        self.wfile.flush()
                return

            if self.path == "/api/transcribe":
                length = int(self.headers.get("Content-Length", "0"))
                parts = parse_multipart(self.headers.get("Content-Type", ""), self.rfile.read(length))
                item = parts.get("file")
                if not item:
                    self._send_json({"error": "No audio file uploaded"}, 400)
                    return
                suffix = Path(item.get("filename") or "audio.webm").suffix or ".webm"
                with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
                    tmp.write(item["data"])
                    tmp_path = tmp.name
                try:
                    model = get_whisper()
                    segments, info = model.transcribe(tmp_path, vad_filter=True)
                    seg_list = list(segments)
                    plain = " ".join(s.text.strip() for s in seg_list).strip()
                    formatted = "\n".join(
                        f"[{int(s.start // 60):02d}:{int(s.start % 60):02d}] {s.text.strip()}" for s in seg_list
                    )
                    self._send_json({"text": plain, "formatted": formatted, "language": getattr(info, "language", "auto")})
                finally:
                    Path(tmp_path).unlink(missing_ok=True)
                return

            if self.path == "/api/speak":
                body = self._read_json()
                text = (body.get("text") or "").strip()
                voice = body.get("voice") or "af_heart"
                if not text:
                    self._send_json({"error": "No text provided"}, 400)
                    return
                import numpy as np  # type: ignore
                import soundfile as sf  # type: ignore

                pipe = get_kokoro()
                pieces = [chunk.audio for chunk in pipe(text, voice=voice) if getattr(chunk, "audio", None) is not None]
                if not pieces:
                    self._send_json({"error": "Kokoro produced no audio"}, 500)
                    return
                audio = np.concatenate(pieces) if len(pieces) > 1 else pieces[0]
                buf = io.BytesIO()
                sf.write(buf, audio, 24000, format="WAV")
                wav_bytes = buf.getvalue()
                self.send_response(200)
                self.send_header("Content-Type", "audio/wav")
                self.send_header("Content-Length", str(len(wav_bytes)))
                self.end_headers()
                self.wfile.write(wav_bytes)
                return

            if self.path == "/api/docs/upload":
                length = int(self.headers.get("Content-Length", "0"))
                parts = parse_multipart(self.headers.get("Content-Type", ""), self.rfile.read(length))
                item = parts.get("file")
                if not item:
                    self._send_json({"error": "No file uploaded"}, 400)
                    return
                embed_part = parts.get("embedModel")
                embed_model = (embed_part["data"].decode("utf-8").strip() if embed_part else "") or DEFAULT_EMBED_MODEL
                filename = Path(item.get("filename") or "document.txt").name
                text = extract_document_text(filename, item["data"])
                chunks = chunk_text(text)
                if not chunks:
                    self._send_json({"error": "Document had no readable text"}, 400)
                    return
                vectors = embed_texts(chunks, embed_model)
                docs = [d for d in load_docs() if d["name"] != filename]
                docs.append({"name": filename, "chunks": [{"text": c, "vec": v} for c, v in zip(chunks, vectors)]})
                save_docs(docs)
                self._send_json(
                    {
                        "addedChunks": len(chunks),
                        "docs": [{"name": d["name"], "chunks": len(d["chunks"])} for d in docs],
                    }
                )
                return

            if self.path == "/api/docs/clear":
                save_docs([])
                self._send_json({"ok": True})
                return

            if self.path == "/api/docs/query":
                body = self._read_json()
                question = (body.get("question") or "").strip()
                chat_model = body.get("chatModel") or DEFAULT_CHAT_MODEL
                embed_model = body.get("embedModel") or DEFAULT_EMBED_MODEL
                docs = load_docs()
                if not docs:
                    self._send_json({"error": "Upload at least one file first."}, 400)
                    return
                q_vec = embed_texts([question], embed_model)[0]
                scored: list[tuple[float, str, str]] = []
                for d in docs:
                    for ch in d.get("chunks", []):
                        scored.append((cosine_sim(q_vec, ch["vec"]), d["name"], ch["text"]))
                scored.sort(key=lambda x: x[0], reverse=True)
                top = scored[:4]
                context_block = "\n\n".join(f"[{name}]\n{txt}" for _, name, txt in top)
                prompt = (
                    "Answer the user's question using ONLY the document excerpts below. "
                    "Cite the filename in square brackets when you use an excerpt.\n\n"
                    f"Excerpts:\n{context_block}\n\nQuestion: {question}"
                )
                chat_payload: dict[str, Any] = {
                    "model": chat_model,
                    "messages": [{"role": "user", "content": prompt}],
                    "stream": False,
                }
                if body.get("think") is False:
                    chat_payload["think"] = False
                res = ollama_request("/api/chat", chat_payload, timeout=180)
                answer = res.get("message", {}).get("content", "")
                self._send_json(
                    {
                        "answer": answer,
                        "citations": [{"name": name, "score": score, "text": txt} for score, name, txt in top],
                    }
                )
                return

            self.send_error(404, "Not found")
        except Exception as exc:
            traceback.print_exc(file=sys.stderr)
            self._send_json({"error": str(exc)}, 500)


def main() -> None:
    port = PORT
    if "--port" in sys.argv:
        idx = sys.argv.index("--port")
        if idx + 1 < len(sys.argv):
            port = int(sys.argv[idx + 1])
    server = ThreadingHTTPServer(("127.0.0.1", port), StudioHandler)
    print(f"\n  OpenWeights Local Studio is live at: http://localhost:{port}")
    print(f"  Connected to Ollama at: {OLLAMA_HOST}")
    print("  Press Ctrl+C to stop.\n", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped OpenWeights Local Studio.")


if __name__ == "__main__":
    main()
