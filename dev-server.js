const http = require('http');

const server = http.createServer((req, res) => {
  console.log(new Date().toISOString(), req.method, req.url);
  if (req.url === '/ping') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('pong');
  } else {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('OK');
  }
});

server.on('error', (err) => {
  console.error('Server error', err);
});

server.listen(3000, () => console.log('dev-server running on http://localhost:3000'));