// 重拍說明頁圖片、分享圖和圖示：node tools/shoot.mjs（需要 Google Chrome）。拍完再跑 build.mjs。
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, extname, normalize } from 'node:path';
const root = new URL('../', import.meta.url).pathname, MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png' };
await mkdir(join(root, 'assets/pics'), { recursive: true });
let finish; const done = new Promise((r) => (finish = r)); let bad = 0;
const srv = createServer(async (q, a) => {
  const path = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (q.method === 'POST') { const b = []; for await (const c of q) b.push(c); const body = Buffer.concat(b); if (/^\/save\/[\w./-]+$/.test(path) && !path.includes('..')) { await writeFile(join(root, 'assets', path.slice(6)), body); console.log(path.slice(6), `${(body.length / 1024).toFixed(1)} KB`); } else if (path === '/log') { bad++; console.log(body.toString()); } else if (path === '/done') finish(); a.end(); if (bad && body.includes('error')) finish(); return; }
  try { const f = await readFile(join(root, path)); a.writeHead(200, { 'content-type': MIME[extname(path)] ?? 'application/octet-stream' }).end(f); } catch { a.writeHead(404).end(); }
}).listen(0, '127.0.0.1', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'shoot-')), chrome = spawn(process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--use-angle=metal', '--enable-gpu', '--no-first-run', '--no-default-browser-check', `--user-data-dir=${dir}`, '--window-size=1300,900', `http://127.0.0.1:${srv.address().port}/tools/art.html`], { stdio: 'ignore' });
  const late = setTimeout(() => { console.log('error 逾時'); bad++; finish(); }, 80000); await done; clearTimeout(late); const gone = new Promise((r) => chrome.once('exit', r)); chrome.kill(); await gone; srv.close(); srv.closeAllConnections(); await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); process.exitCode = bad ? 1 : 0;
});
