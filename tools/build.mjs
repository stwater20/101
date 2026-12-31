// 上線前跑一次：node tools/build.mjs
// 產生高度表、常見問題、結構化資料、sitemap、404，並替 js/css 蓋版本號。
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { MILESTONES, heightText } from '../js/rules.js';

const root = new URL('../', import.meta.url), SITE = 'https://101.sectools.tw/';
const read = (p) => readFileSync(new URL(p, root), 'utf8'), write = (p, s) => writeFileSync(new URL(p, root), s);
const sum = (...parts) => createHash('sha256').update(parts.join('\0')).digest('hex').slice(0, 8);
const today = new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10);

const FAQ = [
  ['發射 101 要下載或付費嗎？', '不用。打開網頁就能玩，手機、平板和電腦都可以，也不需要註冊帳號。'],
  ['要怎麼飛得更高？', '抓準分節的時機最重要。油表掉進紅色那格再按，就是完美分節，連續成功還會讓後面每一節都飛得更快。再來是少撞東西，因為每撞一次都會漏油。看到珍珠奶茶就去喝，可以多燒一段時間。'],
  ['飛完八節之後會怎樣？', '最後只剩塔頂，會靠慣性再滑一小段，然後打開降落傘平安落地。這棟樓明天還要上班。'],
  ['遊戲裡的高度是真的嗎？', '玉山、聖母峰、卡門線、國際太空站和月球的高度用的是真實數字。太空站和月球的距離一直在變，所以取常見的平均值，火星則是離地球最近時的大約距離。真的大樓當然不會這樣飛。'],
  ['怎麼跟朋友比？', '飛完後按「複製挑戰連結」傳給朋友。對方打開後，天空中會多一條線，標出你飛到的高度。'],
  ['紀錄存在哪裡？', '存在你自己的瀏覽器裡，不會上傳。換裝置或清除瀏覽資料就會重新開始。'],
  ['這是台北 101 的官方遊戲嗎？', '不是。這是玩家自製的免費小遊戲，跟台北 101 大樓及其經營公司沒有關係。'],
];

const SKY = { xinyi: ['#E2432C', 1], tower: ['#EA5530', 0], yushan: ['#F0743A', 0], everest: ['#FA9A48', 0], ozone: ['#FCD98F', 0], strato: ['#A5D8CF', 0], karman: ['#1F6C93', 1], iss: ['#1E4C78', 1], geo: ['#1F3C66', 1], moon: ['#18264A', 1], mars: ['#10172F', 1] };
const table = `<table>
<thead><tr><th scope="col">地點</th><th scope="col">高度</th><th scope="col">飛到這裡時</th></tr></thead>
<tbody>
${[...MILESTONES].reverse().map((m) => `<tr style="--bg:${SKY[m.key][0]};--fg:${SKY[m.key][1] ? '#fff' : '#16203D'}"><th scope="row">${m.name}</th><td>${m.h ? heightText(m.h) : '起飛點'}</td><td>${m.note}</td></tr>`).join('\n')}
</tbody>
</table>`;

const og = existsSync(new URL('assets/og.png', root)) ? `assets/og.png?v=${createHash('sha256').update(readFileSync(new URL('assets/og.png', root))).digest('hex').slice(0, 8)}` : 'assets/og.png';
const ld = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', '@id': `${SITE}#site`, name: '發射 101', alternateName: ['發射101', 'Launch 101'], url: SITE, inLanguage: 'zh-Hant-TW', publisher: { '@id': 'https://sectools.tw/#org' } },
    { '@type': 'Organization', '@id': 'https://sectools.tw/#org', name: 'SecTools.tw', url: 'https://sectools.tw/' },
    {
      '@type': ['VideoGame', 'WebApplication'], '@id': `${SITE}#game`, name: '發射 101', url: SITE, image: SITE + og, inLanguage: 'zh-Hant-TW', isAccessibleForFree: true,
      description: '把台北 101 當成八節火箭發射的免費網頁小遊戲。倒數點火、閃避障礙、抓準時機分節，挑戰飛到月球。',
      genre: ['動作遊戲', '休閒遊戲'], applicationCategory: 'GameApplication', operatingSystem: 'Any', gamePlatform: ['Web browser', 'Mobile web'], playMode: 'https://schema.org/SinglePlayer',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'TWD' }, publisher: { '@id': 'https://sectools.tw/#org' },
    },
    { '@type': 'FAQPage', '@id': `${SITE}#faq`, mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ],
};

// 標題字型只抓真的有用到的字，檔案會小很多
const showText = [...new Set([
  ...read('index.html').replace(/<!-- (\w+):start -->[\s\S]*?<!-- \1:end -->/g, '').matchAll(/<(h[123]|b|button)[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => m[2].replace(/<[^>]+>/g, '')).concat(
  MILESTONES.map((m) => m.name), [...read('js/game.js').matchAll(/'([^'\n]*[\u4e00-\u9fff][^'\n]*)'/g)].map((m) => m[1]), [...read('js/share.js').matchAll(/['`]([^'`\n]*[\u4e00-\u9fff][^'`\n]*)['`]/g)].map((m) => m[1]),
  '0123456789.,×/公尺公里萬 完美朋友你的紀錄101.sectools.tw暫停'))].join('');
const glyphs = [...new Set(showText.replace(/[^\u4e00-\u9fff0-9a-z.,×/]/g, ''))].sort().join('');
const font = `https://fonts.googleapis.com/css2?family=Dela+Gothic+One&amp;display=swap&amp;text=${encodeURIComponent(glyphs)}`;

const files = readdirSync(new URL('js/', root)).filter((f) => f.endsWith('.js')).sort();
const V = sum(...files.map((f) => read(`js/${f}`)), read('css/style.css'));
const put = (s, name, body) => s.replace(new RegExp(`<!-- ${name}:start -->[\\s\\S]*?<!-- ${name}:end -->`), () => `<!-- ${name}:start -->\n${body}\n<!-- ${name}:end -->`);
let html = read('index.html');
html = put(html, 'font', `<link rel="stylesheet" href="${font}">`);
html = put(html, 'table', table);
html = put(html, 'faq', FAQ.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('\n'));
html = put(html, 'ld', `<script type="application/ld+json">${JSON.stringify(ld)}</script>`);
html = put(html, 'v', `<script type="importmap">${JSON.stringify({ imports: Object.fromEntries(files.filter((f) => f !== 'game.js').map((f) => [`./js/${f}`, `./js/${f}?v=${V}`])) })}</script>\n${files.map((f) => `<link rel="modulepreload" href="js/${f}?v=${V}">`).join('\n')}`);
html = html.replace(/css\/style\.css(\?v=\w+)?/, `css/style.css?v=${V}`).replace(/src="js\/game\.js(\?v=\w+)?"/, `src="js/game.js?v=${V}"`).replace(/assets\/og\.png(\?v=\w+)?(?=">)/g, og);
write('index.html', html);

write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
<url><loc>${SITE}</loc><lastmod>${today}</lastmod><image:image><image:loc>${SITE}${og}</image:loc></image:image></url>
</urlset>
`);
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
write('404.html', `<!doctype html>
<html lang="zh-Hant-TW">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>這裡沒有東西｜發射 101</title>
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/css/style.css?v=${V}">
</head>
<body>
<main class="paper" style="min-height:100vh;display:grid;place-content:center;text-align:center">
<h1 style="font:400 40px/1.3 var(--show)">這頁已經飛走了</h1>
<p style="margin:12px auto 28px">網址可能打錯，或是頁面不在了。</p>
<p><a class="cta" href="/" style="text-decoration:none;display:inline-block">回去發射 101</a></p>
</main>
</body>
</html>
`);
console.log(`v=${V}，標題字型 ${glyphs.length} 個字`);
