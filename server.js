const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const PORT = 8080;
const ROOT = __dirname;

// ---- proxy de cifras: nenhum site de cifra envia header de CORS,
// ---- então o servidor busca em nome do navegador. ----
const UA_CIFRA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const HOSTS_PERMITIDOS = [
  'www.cifraclub.com.br', 'cifraclub.com.br',
  'www.cifras.com.br', 'cifras.com.br',
  'www.bananacifras.com', 'bananacifras.com',
];
const jarsDeCookie = new Map(); // host -> Map(nome -> valor)

function cookieHeader(host){
  const jar = jarsDeCookie.get(host);
  if(!jar) return '';
  return [...jar.entries()].map(([k, v]) => k + '=' + v).join('; ');
}

function getExterno(urlStr, tentativa = 0){
  return new Promise((resolve, reject) => {
    if(tentativa > 5) return reject(new Error('muitos redirects'));
    let url;
    try { url = new URL(urlStr); } catch(e){ return reject(new Error('url inválida')); }
    if(!HOSTS_PERMITIDOS.includes(url.hostname)) return reject(new Error('host não permitido: ' + url.hostname));
    const headers = {
      'User-Agent': UA_CIFRA,
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
      'Accept-Encoding': 'identity',
      'Sec-Fetch-Dest': 'document', 'Sec-Fetch-Mode': 'navigate',
      'Sec-Fetch-Site': 'none', 'Sec-Fetch-User': '?1',
      'Upgrade-Insecure-Requests': '1', 'Connection': 'keep-alive',
    };
    const ck = cookieHeader(url.hostname);
    if(ck) headers.Cookie = ck;
    const req = https.get(url.href, { headers }, res => {
      for(const c of (res.headers['set-cookie'] || [])){
        const [kv] = c.split(';');
        const i = kv.indexOf('=');
        if(i > 0){
          if(!jarsDeCookie.has(url.hostname)) jarsDeCookie.set(url.hostname, new Map());
          jarsDeCookie.get(url.hostname).set(kv.slice(0, i).trim(), kv.slice(i + 1).trim());
        }
      }
      if(res.statusCode >= 300 && res.statusCode < 400 && res.headers.location){
        res.resume();
        return resolve(getExterno(new URL(res.headers.location, url.href).href, tentativa + 1));
      }
      let body = '';
      res.setEncoding('utf8');
      res.on('data', c => body += c);
      res.on('end', () => resolve({ status: res.statusCode, body, finalUrl: url.href }));
    });
    req.on('error', reject);
    req.setTimeout(25000, () => req.destroy(new Error('timeout')));
  });
}

async function buscarCifra(alvo){
  const host = new URL(alvo).hostname;
  // cifras.com.br exige visitar a home antes (senão devolve desafio 403)
  if(/(^|\.)cifras\.com\.br$/.test(host) && !jarsDeCookie.has(host)){
    await getExterno('https://www.cifras.com.br/').catch(() => {});
  }
  return getExterno(alvo);
}

const MIME = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && (req.url === '/cifra' || req.url.startsWith('/cifra?'))) {
    let alvo = null;
    try { alvo = new URL(req.url, 'http://localhost:8080').searchParams.get('url'); } catch (e) {}
    if (!alvo) { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end('{"error":"url ausente"}'); return; }
    buscarCifra(alvo)
      .then(r => {
        res.writeHead(r.status, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Final-Url': r.finalUrl });
        res.end(r.body);
      })
      .catch(e => {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: e.message }));
      });
    return;
  }

  if (req.method === 'POST' && req.url === '/save') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const { file, content } = JSON.parse(body);
        const safe = path.normalize(file).replace(/^(\.\.[\/\\])+/, '');
        const dest = path.join(ROOT, safe);
        fs.writeFileSync(dest, content, 'utf-8');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end('{"ok":true}');
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: e.message }));
      }
    });
    return;
  }

  let filePath = path.join(ROOT, decodeURIComponent((req.url.split('?')[0]) === '/' ? 'index.html' : req.url.split('?')[0]));
  if (!fs.existsSync(filePath)) { res.writeHead(404); res.end('Not found'); return; }
  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'text/plain' });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, () => {
  console.log(`Repertório server running at http://localhost:${PORT}`);
});
