const http = require('http');
const os = require('os');

const port = Number(process.env.PORT || 3000);

let products = [
  {
    id: 1,
    name: 'Laptop Pro 14',
    category: 'Computo',
    description: 'Equipo liviano para productividad, ventas online y gestion de inventario.',
    price: 4299
  },
  {
    id: 2,
    name: 'Smartphone X',
    category: 'Moviles',
    description: 'Telefono de alto rendimiento para clientes que buscan velocidad y autonomia.',
    price: 2499
  },
  {
    id: 3,
    name: 'Monitor 27',
    category: 'Accesorios',
    description: 'Pantalla amplia para trabajo, estudio y entretenimiento.',
    price: 899
  },
  {
    id: 4,
    name: 'Audifonos BT',
    category: 'Audio',
    description: 'Audio inalambrico con bateria de larga duracion.',
    price: 229
  },
  {
    id: 5,
    name: 'Router Mesh',
    category: 'Redes',
    description: 'Cobertura estable para hogares y pequenos negocios.',
    price: 519
  },
  {
    id: 6,
    name: 'Teclado Mecanico',
    category: 'Perifericos',
    description: 'Teclas resistentes y respuesta rapida para trabajo intensivo.',
    price: 319
  }
];

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*'
  });
  response.end(JSON.stringify(payload));
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let body = '';
    request.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        request.destroy();
        reject(new Error('Payload demasiado grande'));
      }
    });
    request.on('end', () => resolve(body));
    request.on('error', reject);
  });
}

const server = http.createServer((request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);

  if (url.pathname === '/api/health') {
    sendJson(response, 200, {
      status: 'ok',
      service: 'techretail-backend',
      hostname: os.hostname(),
      database: process.env.MYSQL_HOST || 'database',
      cache: process.env.REDIS_HOST || 'cache',
      timestamp: new Date().toISOString()
    });
    return;
  }

  if (url.pathname === '/api/products' && request.method === 'GET') {
    sendJson(response, 200, {
      count: products.length,
      products
    });
    return;
  }

  if (url.pathname === '/api/products' && request.method === 'POST') {
    readBody(request)
      .then((body) => {
        const input = JSON.parse(body || '{}');
        const name = String(input.name || '').trim();
        const category = String(input.category || '').trim();
        const description = String(input.description || '').trim();
        const price = Number(input.price);

        if (!name || !category || !description || !Number.isFinite(price) || price <= 0) {
          sendJson(response, 400, {
            error: 'Datos invalidos. Envie name, category, description y price mayor a 0.'
          });
          return;
        }

        const product = {
          id: Date.now(),
          name,
          category,
          description,
          price
        };

        products = [product, ...products];
        sendJson(response, 201, product);
      })
      .catch((error) => {
        sendJson(response, 400, {
          error: error.message
        });
      });
    return;
  }

  sendJson(response, 404, {
    error: 'Ruta no encontrada',
    availableRoutes: ['/api/health', '/api/products']
  });
});

server.listen(port, '0.0.0.0', () => {
  console.log(`TechRetail backend escuchando en puerto ${port}`);
});
