const { chromium } = require('/tmp/deps/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const Q = '?fbemu=localhost:9000', URL = 'http://localhost:8080/table-poker/' + Q;
  const mk = async () => { const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message)); return p; };
  const A = await mk(), B = await mk(), C = await mk();
  await A.goto(URL); console.log('sync kind', await A.evaluate(() => window.__tapis.sync));
  await A.fill('#nn', 'Boris'); await A.fill('#npw', 'Secret'); await A.click('#fNew button'); await A.waitForSelector('.felt');
  const key = await A.evaluate(() => window.__tapis.key), code = key.split('~')[0]; console.log('key', key);
  // code seul => introuvable
  await B.goto(URL); await B.fill('#jc', code); await B.fill('#jn', 'Marie'); await B.click('#fJoin button');
  await B.waitForTimeout(2500); console.log('code only -> home?', await B.$('#fJoin') !== null);
  // code + mot de passe
  await B.fill('#jc', code); await B.fill('#jp', 'secret'); await B.fill('#jn', 'Marie'); await B.click('#fJoin button'); await B.waitForSelector('.felt');
  // lien complet
  await C.goto(URL + '#' + key); await C.fill('#jn', 'Léo'); await C.click('#fJoin button'); await C.waitForSelector('.felt');
  await A.waitForFunction(() => window.__tapis.state.players.length === 3);
  console.log('players', (await A.evaluate(() => window.__tapis.state.players.map(p => p.name))).join(','));
  for (const P of [A, B, C]) console.log('renders/3s', await P.evaluate(() => new Promise(r => { let c = 0; const o = new MutationObserver(() => c++); o.observe(document.getElementById('app'), { childList: true }); setTimeout(() => r(c), 3000); })));
  // concurrence : deux personnes cliquent "Distribuer" en même temps
  await Promise.all([A, B, C].map(P => P.evaluate(() => document.querySelector('[data-a=start]').click())));
  await A.waitForTimeout(1500);
  const s = await A.evaluate(() => window.__tapis.state);
  console.log('handNo after triple click', s.handNo, 'v', s.v);
  // home recent list
  await A.click('[data-a=menu]'); await A.click('[data-a=leave]'); await A.waitForSelector('[data-a=recent]');
  await A.screenshot({ path: 'fb-home.png', fullPage: true });
  await A.click('[data-a=recent]'); await A.waitForSelector('.felt'); console.log('rejoined via recent', await A.evaluate(() => window.__tapis.state.code));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
