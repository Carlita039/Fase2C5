// scripts/load-test.js
// Prueba de carga sin dependencias (Node 18+). Evalúa el SLA y actúa como QUALITY GATE:
//   p95 < P95_MS  y  tasa de error < MAX_ERROR_PCT   -> exit 0 (VERDE)
//   si no                                            -> exit 1 (ROJO, detiene el deploy)
const BASE_URL      = process.env.BASE_URL      || 'http://localhost:3000';
const CATALOG_PATH  = process.env.CATALOG_PATH  || '/productos';
const ORDERS_PATH   = process.env.ORDERS_PATH   || '/pedidos';
const DURATION_S    = Number(process.env.DURATION_S    || 20);
const CONCURRENCY   = Number(process.env.CONCURRENCY   || 20);
const P95_MS        = Number(process.env.P95_MS        || 800);
const MAX_ERROR_PCT = Number(process.env.MAX_ERROR_PCT || 1);

const latencias = [];
let total = 0;
let errores = 0;

async function una(i) {
  const t0 = performance.now();
  try {
    // 80% lecturas del catálogo, 20% creación de pedidos
    const r = i % 5 === 0
      ? await fetch(BASE_URL + ORDERS_PATH, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ productoId: 1, cantidad: 1, cliente: 'carga' }),
        })
      : await fetch(BASE_URL + CATALOG_PATH);
    await r.arrayBuffer();
    if (!r.ok) errores++;
  } catch (_) {
    errores++;
  }
  latencias.push(performance.now() - t0);
  total++;
}

async function worker(fin, id) {
  let i = id;
  while (Date.now() < fin) { await una(i); i += CONCURRENCY; }
}

function percentil(ordenado, p) {
  if (!ordenado.length) return NaN;
  const idx = Math.min(ordenado.length - 1, Math.ceil((p / 100) * ordenado.length) - 1);
  return ordenado[idx];
}

(async () => {
  console.log(`LOAD TEST: ${CONCURRENCY} usuarios virtuales, ${DURATION_S}s, ${BASE_URL}`);
  console.log(`SLA: p95 < ${P95_MS} ms  y  error < ${MAX_ERROR_PCT}%`);
  const fin = Date.now() + DURATION_S * 1000;
  await Promise.all(Array.from({ length: CONCURRENCY }, (_, id) => worker(fin, id)));

  latencias.sort((a, b) => a - b);
  const p50 = percentil(latencias, 50);
  const p95 = percentil(latencias, 95);
  const p99 = percentil(latencias, 99);
  const errPct = total ? (errores / total) * 100 : 100;

  console.log('--------------------------------------------');
  console.log(`Peticiones : ${total}  (${(total / DURATION_S).toFixed(1)} req/s)`);
  console.log(`Errores    : ${errores}  (${errPct.toFixed(2)}%)`);
  console.log(`Latencia   : p50=${p50.toFixed(0)} ms  p95=${p95.toFixed(0)} ms  p99=${p99.toFixed(0)} ms`);
  console.log('--------------------------------------------');

  const okP95 = p95 < P95_MS;
  const okErr = errPct < MAX_ERROR_PCT;
  console.log(`${okP95 ? '✔' : '✘'} p95 ${p95.toFixed(0)} ms ${okP95 ? '<' : '>='} ${P95_MS} ms`);
  console.log(`${okErr ? '✔' : '✘'} error ${errPct.toFixed(2)}% ${okErr ? '<' : '>='} ${MAX_ERROR_PCT}%`);

  if (okP95 && okErr) {
    console.log('QUALITY GATE DE CARGA: VERDE ✔');
    process.exit(0);
  }
  console.error('QUALITY GATE DE CARGA: ROJO ✘ (el deploy se detiene)');
  process.exit(1);
})();
