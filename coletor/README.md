# Coletor de telemetria (grátis)

1. Crie conta em dash.cloudflare.com (grátis, sem cartão).
2. Workers & Pages → Create → Worker → nome `autogestaox-telemetria` → Deploy.
3. Edit code → apague tudo e cole o conteúdo de `worker.js` → Deploy.
4. Storage & Databases → KV → Create namespace `TELEMETRIA`.
5. No Worker: Settings → Bindings → Add → KV namespace, variável `TELEMETRIA`, namespace criado.
6. Copie a URL do Worker (algo como https://autogestaox-telemetria.SEUUSUARIO.workers.dev) e passe para o Muse preencher no app.

Plano grátis: 100 mil requisições/dia — sobra para o app.
Os eventos ficam 90 dias no KV e depois somem sozinhos.
