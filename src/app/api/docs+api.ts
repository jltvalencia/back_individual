import { CORS_HEADERS, optionsResponse } from '../../lib/http';

export function OPTIONS() {
  return optionsResponse();
}

/**
 * Documentación interactiva autónoma (funciona sin conexión externa a CDN).
 */
export function GET() {
  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>API Mi Horario · Docs</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; margin: 0; background: #0f172a; color: #e2e8f0; }
    header { background: #1e293b; padding: 20px 24px; border-bottom: 1px solid #334155; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; }
    h1 { margin: 0; font-size: 20px; }
    .pill { background: #7c3aed; color: #fff; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; }
    main { max-width: 980px; margin: 24px auto; padding: 0 16px 48px; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 14px; padding: 16px; margin-bottom: 16px; }
    .row { display:flex; gap:10px; align-items:center; flex-wrap:wrap; }
    input, select, textarea, button { font: inherit; border-radius: 8px; border: 1px solid #475569; background: #0f172a; color: #f8fafc; padding: 8px 10px; }
    button { background: #7c3aed; border-color: #7c3aed; font-weight: 700; cursor: pointer; }
    button:hover { opacity: 0.92; }
    .method { font-weight: 800; font-size: 12px; padding: 3px 8px; border-radius: 6px; }
    .GET { background: #0284c7; } .POST { background: #059669; } .PUT, .PATCH { background: #d97706; } .DELETE { background: #dc2626; }
    pre { background: #020617; padding: 12px; border-radius: 10px; overflow: auto; font-size: 12.5px; }
    a { color: #38bdf8; }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>API Mi Horario <span class="pill">OpenAPI 3.0</span></h1>
      <small>Backend por capas (Controller &rarr; Service &rarr; Repository) · <a href="/api/schema">Ver JSON /api/schema</a></small>
    </div>
    <div class="row">
      <input id="token" placeholder="Bearer access_token (opcional)" style="min-width:260px" />
    </div>
  </header>
  <main>
    <div class="card">
      <strong>Probador rápido</strong>
      <div class="row" style="margin-top:10px">
        <select id="method">
          <option>GET</option><option>POST</option><option>PUT</option><option>DELETE</option>
        </select>
        <input id="path" value="/api/classes?page=1" style="flex:1;min-width:220px" />
        <button onclick="sendReq()">Enviar</button>
      </div>
      <textarea id="body" rows="4" style="width:100%;margin-top:10px;box-sizing:border-box" placeholder='{"email":"...","password":"..."}'></textarea>
      <pre id="out">Listo para probar endpoints...</pre>
    </div>
    <div id="endpoints"></div>
  </main>
  <script>
    async function loadSpec() {
      const res = await fetch('/api/schema');
      const spec = await res.json();
      const box = document.getElementById('endpoints');
      for (const [p, methods] of Object.entries(spec.paths)) {
        for (const [m, info] of Object.entries(methods)) {
          const el = document.createElement('div');
          el.className = 'card';
          el.innerHTML = '<div class="row"><span class="method ' + m.toUpperCase() + '">' + m.toUpperCase() + '</span><code>/api' + p + '</code><span>' + (info.summary || '') + '</span></div>';
          el.style.cursor = 'pointer';
          el.onclick = () => {
            document.getElementById('method').value = m.toUpperCase();
            document.getElementById('path').value = '/api' + p;
          };
          box.appendChild(el);
        }
      }
    }
    async function sendReq() {
      const m = document.getElementById('method').value;
      const p = document.getElementById('path').value;
      const t = document.getElementById('token').value.trim();
      const b = document.getElementById('body').value.trim();
      const headers = {};
      if (t) headers['Authorization'] = 'Bearer ' + t;
      if (b && m !== 'GET' && m !== 'DELETE') headers['Content-Type'] = 'application/json';
      const r = await fetch(p, { method: m, headers, body: (b && m !== 'GET' && m !== 'DELETE') ? b : undefined });
      const text = await r.text();
      document.getElementById('out').textContent = 'HTTP ' + r.status + '\\n' + text;
    }
    loadSpec();
  </script>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'text/html; charset=utf-8',
    },
  });
}
