import http from 'http';

const EXPOSE_PORT = Number(process.env.PORT) || 8080;
const INTERNAL_PORT = Number(process.env.INTERNAL_PORT) || 3001;

process.env.PORT = String(INTERNAL_PORT);

import('./index.mjs').catch((err) => {
  console.error('Failed to start internal helper server:', err);
  process.exit(1);
});

function startProxy() {
  const proxy = http.createServer((req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET,POST,OPTIONS,HEAD',
        'Access-Control-Allow-Headers': 'Content-Type,Range,Authorization',
        'Access-Control-Max-Age': '86400',
      });
      res.end();
      return;
    }
    const proxyReq = http.request({
      hostname: '127.0.0.1',
      port: INTERNAL_PORT,
      path: req.url,
      method: req.method,
      headers: { ...req.headers, host: `127.0.0.1:${INTERNAL_PORT}` },
    }, (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 502, {
        ...proxyRes.headers,
        'access-control-allow-origin': '*',
      });
      proxyRes.pipe(res);
    });
    proxyReq.on('error', (err) => {
      res.writeHead(502, { 'access-control-allow-origin': '*', 'content-type': 'text/plain' });
      res.end('Bad gateway: ' + err.message);
    });
    req.pipe(proxyReq);
  });

  proxy.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${EXPOSE_PORT} already in use. Set PORT=xxxx or stop the other process.`);
    } else {
      console.error(err);
    }
    process.exit(1);
  });

  proxy.listen(EXPOSE_PORT, '0.0.0.0', () => {
    console.log(`Proxy 0.0.0.0:${EXPOSE_PORT} -> 127.0.0.1:${INTERNAL_PORT}`);
  });
}

setTimeout(startProxy, 800);
