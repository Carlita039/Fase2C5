// scripts/smoke-test.js
// Smoke test: valida que la app "encendió": health, catálogo y crear pedido.
// Sale con exit 1 si cualquier chequeo falla (esto detiene el pipeline).
const BASE_URL      = process.env.BASE_URL      || 'http://localhost:3000';
const HEALTH_PATH   = process.env.HEALTH_PATH   || '/health';
const CATALOG_PATH  = process.env.CATALOG_PATH  || '/productos';
const ORDERS_PATH   = process.env.ORDERS_PATH   || '/pedidos';
const WAIT_SECONDS  = Number(process.env.WAIT_SECONDS || 30);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForApp() {
  const limite = Date.now() + WAIT_SECONDS * 1000;
  while (Date.now() < limite) {
    try {
      const r = await fetch(BASE_URL + HEALTH_PATH);
      if (r.ok) return;
    } catch (_) { /* la app aún está arrancando */ }
    await sleep(1000);
  }
  throw new Error(`La app no respondió en ${WAIT_SECONDS}s en ${BASE_URL}${HEALTH_PATH}`);
}

async function check(nombre, fn) {
  try {
    await fn();
    console.log(`  ✔ ${nombre}`);
    return true;
  } catch (e) {
    console.error(`  ✘ ${nombre}: ${e.message}`);
    return false;
  }
}

(async () => {
  console.log(`SMOKE TEST contra ${BASE_URL}`);
  try { await waitForApp(); } catch (e) { console.error('✘ ' + e.message); process.exit(1); }

  const resultados = [];

  resultados.push(await check('Health responde 200', async () => {
    const r = await fetch(BASE_URL + HEALTH_PATH);
    if (r.status !== 200) throw new Error(`status ${r.status}`);
  }));

  let primerProducto;
  resultados.push(await check('Catálogo devuelve productos', async () => {
    const r = await fetch(BASE_URL + CATALOG_PATH);
    if (!r.ok) throw new Error(`status ${r.status}`);
    const data = await r.json();
    if (!Array.isArray(data) || data.length === 0) throw new Error('catálogo vacío');
    primerProducto = data[0];
  }));

  resultados.push(await check('Crear pedido responde 2xx', async () => {
    const pedido = {
      productoId: primerProducto ? primerProducto.id : 1,
      cantidad: 1,
      cliente: 'smoke-test',
    };
    const r = await fetch(BASE_URL + ORDERS_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(pedido),
    });
    if (r.status < 200 || r.status >= 300) throw new Error(`status ${r.status}`);
  }));

  if (resultados.every(Boolean)) {
    console.log('SMOKE TEST: OK');
    process.exit(0);
  }
  console.error('SMOKE TEST: FALLÓ');
  process.exit(1);
})();
