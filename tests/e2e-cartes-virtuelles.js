const { chromium } = require('/tmp/deps/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const Q = process.env.Q || '?fbemu=localhost:9000', URL = 'http://localhost:8080/table-poker/' + Q;
  const mk = async (w = 390, h = 844) => { const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message)); return p; };
  const A = await mk(), B = await mk(), C = await mk(), T = await mk(1600, 900);
  await A.goto(URL); await A.fill('#nn', 'Boris'); await A.selectOption('#ncards', 'virtuelles'); await A.click('#fNew button'); await A.waitForSelector('.felt');
  const key = await A.evaluate(() => window.__tapis.key);
  for (const [P, n] of [[B, 'Marie'], [C, 'Léo']]) { await P.goto(URL + '#' + key); await P.fill('#jn', n); await P.click('#fJoin button'); await P.waitForSelector('.felt'); }
  await T.goto('http://localhost:8080/table-poker/spectateur.html' + Q + '#' + key);
  await A.waitForFunction(() => { const s = window.__tapis.state; return s.players.length === 3 && s.players.every(p => p.pub); }, null, { timeout: 15000 });
  const st = () => A.evaluate(() => window.__tapis.state);
  const pages = {}; for (const P of [A, B, C]) pages[await P.evaluate(() => window.__tapis.myId)] = P;
  await A.click('[data-a=start]'); await A.waitForFunction(() => window.__tapis.state.hand);
  let s = await st();
  const raw = JSON.stringify(s.hand); console.log('plain cards in state?', /"[2-9TJQKA][shdc]"/.test(raw));
  // chaque joueur voit ses cartes
  for (const P of [A, B, C]) { await P.waitForSelector('.hole[data-a=peek]'); await P.click('.hole'); }
  const holes = []; for (const P of [A, B, C]) holes.push(await P.$$eval('.hole .pc', els => els.map(e => e.textContent).join(' ')));
  console.log('holes', holes);
  await B.screenshot({ path: 'vc-hole.png' });
  { const s0 = await st(); const P = pages[s0.hand.toAct]; await P.click('[data-t=call]'); await P.screenshot({ path: 'vc-armed.png' }); await P.click('[data-t=fold]'); console.log('re-armed', await P.$eval('.armed', e => e.dataset.t)); await P.waitForTimeout(4300); console.log('disarmed after 4s', await P.$('.armed') === null); }
  const wv = v => A.waitForFunction(v0 => window.__tapis.state.v > v0, v);
  const act = async sel => { const s = await st(); const P = pages[s.hand.toAct]; await P.click(sel); await P.click(sel + '.armed'); await wv(s.v); };
  await act('[data-t=call]'); await act('[data-t=call]'); await act('[data-t=check]');
  await A.waitForFunction(() => (window.__tapis.state.hand.board || []).length === 3, null, { timeout: 8000 });
  s = await st(); console.log('flop', s.hand.board);
  await A.screenshot({ path: 'vc-flop.png' });
  for (let i = 0; i < 12; i++) { await A.waitForTimeout(300); s = await st(); if (!s.hand || s.hand.street === 'showdown') break; await act('[data-t=check]'); }
  await A.screenshot({ path: 'vc-armed-before.png' });
  await A.waitForFunction(() => !window.__tapis.state.hand, null, { timeout: 10000 });
  await A.waitForTimeout(500); await A.screenshot({ path: 'vc-after.png' }); await T.screenshot({ path: 'vc-tv-showdown.png' });
  s = await st(); console.log('last', JSON.stringify(s.last), 'log', s.log.slice(0,3)); await T.waitForTimeout(6000); await T.screenshot({ path: 'vc-tv-after.png' });
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
