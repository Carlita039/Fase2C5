// server.js - API de la tienda (json-server + /health)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import jsonServer from 'json-server';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;

const server = jsonServer.create();
const router = jsonServer.router(path.join(__dirname, 'db.json'));
const middlewares = jsonServer.defaults({ logger: false });

server.use(middlewares);
server.get('/health', (_req, res) => res.json({ status: 'ok' }));
server.use(router);

server.listen(PORT, () => console.log(`Tienda API escuchando en http://localhost:${PORT}`));
