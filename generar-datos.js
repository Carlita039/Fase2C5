// generar-datos.js
// Genera db.json (catálogo de la tienda) de forma 100% reproducible.
// Uso:  npm install  &&  node generar-datos.js
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { faker } from '@faker-js/faker';

// En módulos ES no existe __dirname: se reconstruye así.
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ---------- 1. Semilla fija ----------
// Misma semilla + misma versión de faker = mismos datos en cualquier máquina.
const SEED = Number(process.env.SEED) || 20260101;
faker.seed(SEED);
// Fecha de referencia fija: sin esto, las fechas "recientes" cambiarían cada día.
faker.setDefaultRefDate('2026-01-01T00:00:00.000Z');

// ---------- 2. Categorías y productos coherentes ----------
const CATEGORIAS = [
  { id: 1, nombre: 'Electrónica', precio: [25, 1200], stock: [0, 60],
    tipos: ['Auriculares', 'Teclado mecánico', 'Mouse inalámbrico', 'Monitor', 'Cargador USB-C', 'Webcam'] },
  { id: 2, nombre: 'Hogar', precio: [8, 350], stock: [5, 150],
    tipos: ['Lámpara de mesa', 'Juego de sábanas', 'Cafetera', 'Set de ollas', 'Organizador', 'Almohada'] },
  { id: 3, nombre: 'Ropa', precio: [10, 180], stock: [10, 300],
    tipos: ['Camiseta', 'Chaqueta', 'Jeans', 'Zapatillas', 'Gorra', 'Sudadera'] },
  { id: 4, nombre: 'Deportes', precio: [6, 500], stock: [3, 120],
    tipos: ['Balón', 'Mancuernas', 'Esterilla de yoga', 'Bicicleta estática', 'Botella térmica', 'Guantes de gimnasio'] },
  { id: 5, nombre: 'Libros', precio: [5, 60], stock: [0, 200],
    tipos: ['Novela', 'Manual técnico', 'Libro de cocina', 'Biografía', 'Cómic', 'Ensayo'] },
];

const PRODUCTOS_POR_CATEGORIA = 5; // 5 categorías x 5 = 25 productos (> 20)

function generarProductos() {
  const productos = [];
  let id = 1;
  for (const cat of CATEGORIAS) {
    for (let i = 0; i < PRODUCTOS_POR_CATEGORIA; i++) {
      const tipo = cat.tipos[i % cat.tipos.length];
      const nombre = `${tipo} ${faker.commerce.productAdjective()}`;
      productos.push({
        id: id++,
        nombre,
        descripcion: faker.commerce.productDescription(),
        precio: Number(faker.commerce.price({ min: cat.precio[0], max: cat.precio[1], dec: 2 })),
        stock: faker.number.int({ min: cat.stock[0], max: cat.stock[1] }),
        categoriaId: cat.id,
        categoria: cat.nombre,
        sku: `${cat.nombre.slice(0, 3).toUpperCase()}-${faker.string.alphanumeric({ length: 6, casing: 'upper' })}`,
        creadoEn: faker.date.past({ years: 1 }).toISOString(),
      });
    }
  }
  return productos;
}

// ---------- 3. Reto extra: dump "real" ficticio + anonimización ----------
// Simula un volcado de producción con datos personales reales.
const DUMP_REAL_FICTICIO = [
  { id: 1, nombre: 'María Fernanda López', email: 'maria.lopez@gmail.com', telefono: '+593 99 123 4567' },
  { id: 2, nombre: 'Carlos Andrade Pérez', email: 'candrade@empresa.com.ec', telefono: '+593 98 765 4321' },
  { id: 3, nombre: 'Lucía Mendoza', email: 'lucia.mendoza@hotmail.com', telefono: '+593 97 111 2222' },
  { id: 4, nombre: 'Jorge Villacís', email: 'jvillacis@outlook.com', telefono: '+593 96 333 4444' },
];

// Hash determinista: el mismo correo original siempre da el mismo seudónimo,
// y nunca se puede revertir al correo real.
const hash = (valor) =>
  crypto.createHash('sha256').update(`${SEED}:${valor}`).digest('hex').slice(0, 10);

function anonimizar(clientes) {
  return clientes.map((c) => {
    faker.seed(parseInt(hash(c.email), 16)); // nombre falso estable por cliente
    const anon = {
      id: c.id,
      nombre: faker.person.fullName(),
      email: `user_${hash(c.email)}@example.test`, // dominio reservado, no existe
      telefono: '+593 00 000 0000',
    };
    return anon;
  });
}

// ---------- 4. Escritura de db.json ----------
const productos = generarProductos();
const clientes = anonimizar(DUMP_REAL_FICTICIO);

const db = {
  categorias: CATEGORIAS.map(({ id, nombre }) => ({ id, nombre })),
  productos,
  clientes,
  pedidos: [], // colección vacía: la app y los tests crean pedidos aquí
};

const destino = path.join(__dirname, 'db.json');
fs.writeFileSync(destino, JSON.stringify(db, null, 2));
console.log(`✔ db.json generado (semilla ${SEED}): ` +
  `${db.categorias.length} categorías, ${productos.length} productos, ${clientes.length} clientes anonimizados`);
