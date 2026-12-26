/**
 * Single source of truth for the self-contained `local-ai.html` chat app that
 * OpenWeights generates (Interface Studio, setup scripts, Stack Cart, Home).
 *
 * Security / honesty rules baked in:
 * - All user-controlled strings are HTML-escaped (title) or JSON-escaped (models, prompt)
 *   so a crafted title or prompt can never break out of its context.
 * - The runtime JS builds the DOM with createElement + textContent only (no innerHTML).
 * - It never tells the user to set OLLAMA_ORIGINS="*": Ollama already allows
 *   http://localhost:* , http://127.0.0.1:* and file:// origins by default.
 * - Thinking models show a subtle "Thinking..." status while reasoning tokens stream.
 */

export interface LocalAiHtmlOptions {
  title?: string;
  accentHex?: string;
  systemPrompt?: string;
  models: Array<{ name: string; tag: string }>;
}

/** Local Ollama OpenAI-compatible base URL used by the generated page. */
export const LOCAL_AI_API_BASE = 'http://127.0.0.1:11434/v1';

const DEFAULT_ACCENT = '#c84b28';
const DEFAULT_MODEL = { name: 'Llama 3.2 3B', tag: 'llama3.2:3b' };

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** JSON literal that is safe to embed inside an inline <script> block. */
function jsLiteral(v: unknown): string {
  return JSON.stringify(v)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function safeAccent(hex: string | undefined): string {
  return hex && /^#[0-9a-fA-F]{3,8}$/.test(hex) ? hex : DEFAULT_ACCENT;
}

export function buildLocalAiHtml(opts: LocalAiHtmlOptions): string {
  const title = (opts.title ?? '').trim() || 'My Local AI';
  const accent = safeAccent(opts.accentHex);
  const systemPrompt = opts.systemPrompt ?? '';
  const models = (opts.models.length > 0 ? opts.models : [DEFAULT_MODEL]).map((m) => ({
    name: String(m.name),
    tag: String(m.tag),
  }));

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
  :root { --accent: ${accent}; --bg: #111110; --panel: #1a1917; --line: #383631; --text: #f4f1ea; --muted: #aaa59b; --err: #e8a08a; }
  * { box-sizing: border-box; }
  body { margin: 0; height: 100vh; display: flex; flex-direction: column; background: var(--bg); color: var(--text); font: 15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
  header { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; padding: 12px 16px; background: var(--panel); border-bottom: 2px solid var(--accent); }
  header h1 { flex: 1 1 180px; min-width: 0; margin: 0; overflow-wrap: anywhere; font-size: 17px; font-weight: 600; letter-spacing: -0.01em; }
  header select { flex: 0 1 200px; max-width: 100%; min-width: 0; }
  select, input, button { font: inherit; border-radius: 8px; border: 1px solid var(--line); background: var(--bg); color: var(--text); padding: 8px 10px; }
  button { background: var(--accent); border-color: var(--accent); color: #fff; cursor: pointer; font-weight: 600; }
  button:disabled { opacity: 0.6; cursor: default; }
  #log { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 10px; }
  .msg { max-width: min(800px, 100%); padding: 10px 14px; border-radius: 12px; white-space: pre-wrap; overflow-wrap: anywhere; background: var(--panel); }
  .user { align-self: flex-end; background: var(--accent); color: #fff; }
  .status { color: var(--muted); font-style: italic; }
  .error { color: var(--err); border: 1px solid var(--err); background: transparent; }
  form { display: flex; gap: 8px; padding: 12px 16px; background: var(--panel); }
  form input { flex: 1; min-width: 0; }
</style>
</head>
<body>
<header><h1 id="title">${escapeHtml(title)}</h1><select id="model" aria-label="Model"></select></header>
<div id="log" aria-live="polite"></div>
<form id="form"><input id="input" placeholder="Message your local model" autocomplete="off" required><button id="send" type="submit">Send</button></form>
<script>
(function () {
  "use strict";
  var API = ${jsLiteral(LOCAL_AI_API_BASE)};
  var SYSTEM = ${jsLiteral(systemPrompt)};
  var MODELS = ${jsLiteral(models)};
  var history = SYSTEM ? [{ role: "system", content: SYSTEM }] : [];
  var log = document.getElementById("log");
  var sel = document.getElementById("model");
  var input = document.getElementById("input");
  var sendBtn = document.getElementById("send");
  MODELS.forEach(function (m) {
    var o = document.createElement("option");
    o.value = m.tag;
    o.textContent = m.name + " (" + m.tag + ")";
    sel.appendChild(o);
  });
  function add(cls, text) {
    var d = document.createElement("div");
    d.className = "msg " + cls;
    d.textContent = text;
    log.appendChild(d);
    log.scrollTop = log.scrollHeight;
    return d;
  }
  function showError(el, text) {
    el.className = "msg error";
    el.textContent = text;
  }
  document.getElementById("form").addEventListener("submit", async function (e) {
    e.preventDefault();
    var text = input.value.trim();
    if (!text) return;
    var model = sel.value;
    input.value = "";
    add("user", text);
    history.push({ role: "user", content: text });
    var out = add("assistant status", "Connecting to " + model + "...");
    var full = "";
    sendBtn.disabled = true;
    try {
      var res;
      try {
        res = await fetch(API + "/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ model: model, messages: history, stream: true })
        });
      } catch (netErr) {
        showError(out, "Could not reach Ollama at " + API + ". Make sure Ollama is running (open the Ollama app or run: ollama serve), then try again.");
        history.pop();
        return;
      }
      if (!res.ok) {
        var detail = "";
        try { detail = (await res.text()).slice(0, 300); } catch (_) {}
        showError(out, res.status === 404
          ? "Model " + model + " is not installed. Run: ollama pull " + model + (detail ? "\\n\\n" + detail : "")
          : "Ollama returned HTTP " + res.status + "." + (detail ? "\\n\\n" + detail : ""));
        history.pop();
        return;
      }
      if (!res.body) {
        showError(out, "This browser cannot stream responses. Try a current Chrome, Edge, Firefox or Safari.");
        history.pop();
        return;
      }
      var reader = res.body.getReader();
      var dec = new TextDecoder();
      var buf = "";
      var thinking = false;
      while (true) {
        var r = await reader.read();
        if (r.done) break;
        buf += dec.decode(r.value, { stream: true });
        var lines = buf.split("\\n");
        buf = lines.pop();
        for (var i = 0; i < lines.length; i++) {
          var line = lines[i].trim();
          if (line.indexOf("data:") !== 0) continue;
          var payload = line.slice(5).trim();
          if (!payload || payload === "[DONE]") continue;
          var j;
          try { j = JSON.parse(payload); } catch (_) { continue; }
          if (j.error) {
            showError(out, "Ollama error: " + (j.error.message || JSON.stringify(j.error)));
            continue;
          }
          var delta = (j.choices && j.choices[0] && j.choices[0].delta) || {};
          if (delta.content) {
            if (!full) out.className = "msg assistant";
            full += delta.content;
            out.textContent = full;
          } else if (!full && (delta.reasoning || delta.reasoning_content) && !thinking) {
            thinking = true;
            out.className = "msg assistant status";
            out.textContent = "Thinking...";
          }
          log.scrollTop = log.scrollHeight;
        }
      }
      if (full) {
        history.push({ role: "assistant", content: full });
      } else if (out.className.indexOf("error") === -1) {
        showError(out, "The model returned an empty reply. Try again or pick another model.");
        history.pop();
      }
    } catch (err) {
      showError(out, "Stream interrupted: " + (err && err.message ? err.message : String(err)));
      if (full) history.push({ role: "assistant", content: full }); else history.pop();
    } finally {
      sendBtn.disabled = false;
      input.focus();
    }
  });
})();
</script>
</body>
</html>
`;
}
