(() => {
  'use strict';

  const root = document.getElementById('efdemo');
  if (!root) return;
  const $ = selector => root.querySelector(selector);
  const note = $('.note'), math = $('.equation'), summary = $('.two');
  const boxes = [...summary.querySelectorAll('.box')];

  function setInfo(text, key) {
    note.textContent = text;
    math.hidden = !key;
    for (const [id, block] of formulaBlocks) block.hidden = id !== key;
  }

  // 示例数据：10 行 × 6 个稀疏特征，数字是该特征的箱号，0 = 未激活（假数据）
  const NF = 6, NR = 10, NBIN = [2,3,2,2,2,3];
  const X = Array.from({length: NR}, () => Array(NF).fill(0));
  [[0,0,1],[3,0,2],[6,0,1],  [1,1,3],[4,1,1],[7,1,2],  [2,2,2],[5,2,1],[8,2,1],
   [0,3,1],[9,3,2],  [1,4,2],[6,4,1],
   [0,5,2],[1,5,1],[2,5,3],[3,5,1],[4,5,2],[5,5,3],[6,5,1]].forEach(([r,f,v]) => X[r][f] = v);

  // 贪心分包：特征依次放进第一个“冲突为 0”的包
  const bundles = [], log = [];
  for (let f = 0; f < NF; f++) {
    let put = -1;
    for (let b = 0; b < bundles.length; b++) {
      const rows = new Set(); bundles[b].forEach(g => X.forEach((r,i) => r[g] && rows.add(i)));
      const cf = X.map((r,i) => r[f] && rows.has(i) ? i : -1).filter(i => i >= 0);
      if (!cf.length) { put = b; break; }
      log[f] = log[f] || {cf, b};
    }
    if (put < 0) { bundles.push([f]); (log[f] = log[f] || {cf: [], b: -1}).newB = bundles.length - 1; }
    else { bundles[put].push(f); log[f] = {cf: [], b: put, join: true}; }
  }
  const BN = 'ABC', bOf = []; bundles.forEach((g,b) => g.forEach(f => bOf[f] = b));
  const off = []; bundles.forEach(g => { let o = 0; g.forEach(f => { off[f] = o; o += NBIN[f]; }); });
  const code = bundles.map(g => X.map(r => { let c = 0; g.forEach(f => { if (r[f]) c = r[f] + off[f]; }); return c; }));

  // 主表：行号 + 6 个特征 + 空隙 + 3 个包
  const tb = $('.mx table'), mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const hr = mk('tr'); hr.appendChild(mk('th')); for (let f = 0; f < NF; f++) hr.appendChild(mk('th', '', 'f' + (f+1)));
  hr.appendChild(mk('th', 'gap')); bundles.forEach((_,b) => hr.appendChild(mk('th', '', '包 ' + BN[b]))); tb.appendChild(hr);
  const fc = [], bc = [];
  X.forEach((r,i) => { const tr = mk('tr'); tr.appendChild(mk('td', 'rn', 'r' + (i+1)));
    fc.push(r.map(v => { const td = mk('td', v ? 'nz' : 'z', v ? v : '·'); tr.appendChild(td); return td; }));
    tr.appendChild(mk('td', 'gap'));
    bc.push(bundles.map(() => { const td = mk('td', 'z', '·'); tr.appendChild(td); return td; })); tb.appendChild(tr); });
  const ths = [...hr.querySelectorAll('th')].slice(1, 1 + NF), bths = [...hr.querySelectorAll('th')].slice(2 + NF);
  const bunEl = $('.bun'), chips = bundles.map((g,b) => { const c = mk('div', 'chip ' + 'ABC'[b], `包 ${BN[b]}：${g.map(f => 'f' + (f+1)).join(' ')}`); bunEl.appendChild(c); return c; });

  // 直方图（包 A）
  const hist = $('.hist'), hl = $('.hl'), rng = $('.rng'), gA = bundles[0], maxc = 1 + gA.reduce((s,f) => s + NBIN[f], 0);
  const cnt = Array(maxc).fill(0); code[0].forEach(c => cnt[c]++);
  const hcs = Array.from({length: maxc}, (_, c) => {
    const f = c === 0 ? -1 : gA.findIndex(g => c > off[g] && c <= off[g] + NBIN[g]);
    const d = mk('div', 'hc ' + (f < 0 ? 'f0' : 'f' + (f+1))); d.innerHTML = `<div class="hb"></div>${cnt[c]}`; hist.appendChild(d);
    hl.appendChild(mk('div', '', '码 ' + c)); return {d, f, bar: d.firstChild}; });
  for (const row of [hist, hl, rng]) row.style.setProperty('--bins', maxc);
  rng.appendChild(mk('div', 'zero-range'));
  const rs = gA.map(f => {
    const range = mk('div', '', 'f' + (f + 1) + ' · ' + (off[f] + 1) + '–' + (off[f] + NBIN[f]));
    range.style.gridColumn = 'span ' + NBIN[f];
    rng.appendChild(range);
    return range;
  });
  const f2 = gA[1], lo = off[f2] + 1, hi = off[f2] + NBIN[f2];
  const inSum = cnt.slice(lo, hi + 1).reduce((a, b) => a + b, 0);

  const formulas = {
    offset: '\\begin{gathered}\\text{编码}=b+o_j\\quad(b\\ne 0)\\\\[6pt]o_j=\\sum_{i<j}B_i\\end{gathered}',
    zeroBin: [
      'n_0=N-\\sum_{c=' + lo + '}^{' + hi + '}n_c=' + NR + '-' + inSum + '=' + (NR - inSum),
      '\\begin{aligned}n_0&=N-\\sum_{c=' + lo + '}^{' + hi + '}n_c\\\\[6pt]&=' + NR + '-' + inSum + '=' + (NR - inSum) + '\\end{aligned}'
    ],
    oneHot: '\\begin{gathered}\\text{直接相加}=\\sum_j x_j\\in\\{0,1\\}\\\\[6pt]\\text{偏移编码}=\\sum_j j\\cdot x_j\\end{gathered}'
  };
  // Attach every formula before the note's initial MathJax typesetting.
  const formulaBlocks = Object.entries(formulas).map(([key, tex]) => {
    const block = mk('div');
    if (Array.isArray(tex)) {
      block.dataset.efbEquation = key;
      block.append(
        mk('div', 'equation-wide', '\\[' + tex[0] + '\\]'),
        mk('div', 'equation-narrow', '\\[' + tex[1] + '\\]')
      );
    } else {
      block.textContent = '\\[' + tex + '\\]';
    }
    block.hidden = true;
    math.appendChild(block);
    return [key, block];
  });

  // 互斥独热示例
  const oh = $('.oh table');
  oh.innerHTML = '<tr><th>输入 (x₁, x₂, x₃)</th><th>直接相加</th><th>偏移编码</th><th>保留的信息</th></tr>';
  const OHR = [[[0,0,0],'三个特征均未激活'],[[1,0,0],'第一个特征激活'],[[0,1,0],'第二个特征激活'],[[0,0,1],'第三个特征激活']];
  const ohr = OHR.map(([v,t],i) => { const s = v.reduce((a,b) => a+b, 0), c = v.findIndex(x => x) + 1;
    const tr = mk('tr', 'fadein'); tr.innerHTML = `<td>(${v.join(', ')})</td><td class="${i > 1 ? 'bad' : ''}">${s}</td><td class="ok">${c}</td><td style="opacity:.7">${t}</td>`;
    oh.appendChild(tr); return tr; });

  const panes = {mx: $('.mx'), hs: $('.hs'), oh: $('.oh')};
  const show = k => Object.entries(panes).forEach(([n, e]) => e.classList.toggle('hide', n !== k));
  let timers = [], playTimer, cur = 0, playing = false;
  const T = (fn, ms) => timers.push(setTimeout(fn, ms));
  function colorCols(on) {
    ths.forEach((t,f) => t.className = on ? 'ABC'[bOf[f]] : '');
    fc.forEach(r => r.forEach((td,f) => { td.classList.remove('A','B','C'); if (on) td.classList.add('ABC'[bOf[f]]); }));
  }
  function reset() {
    timers.forEach(clearTimeout); timers = []; colorCols(false);
    fc.flat().forEach(td => td.classList.remove('cf','fl'));
    bc.flat().forEach(td => { td.className = 'z'; td.textContent = '·'; });
    bths.forEach(t => t.className = ''); chips.forEach(c => c.classList.remove('show'));
    hcs.forEach(h => { h.d.classList.remove('dim'); h.bar.style.height = 0; }); rs.forEach(d => d.classList.remove('dim'));
    ohr.forEach(r => r.classList.remove('show'));
    summary.hidden = true;
    boxes.forEach(box => box.classList.remove('show'));
    ths.forEach(t => t.style.opacity = '');
  }
  const fillBundles = (anim) => bc.forEach((r,i) => r.forEach((td,b) => { const f = () => { const c = code[b][i];
      td.className = 'ABC'[b] + (c ? ' nz fl' : ' z'); td.textContent = c || '·'; };
      anim ? T(f, 120 + i * 220) : f(); }));

  const STEPS = [
    {t:'1. 找可捆绑的特征', d:'数字是特征的箱号，· 是 0（未激活）。f1、f2、f3 从不在同一行同时非零，是互斥的。贪心：特征依次放进第一个“冲突为 0”的包，放不进就新建一个包。', run() {
      show('mx'); setInfo('');
      let t = 300;
      for (let f = 0; f < NF; f++) { const L = log[f]; T(() => {
        ths.forEach((h,q) => h.style.opacity = q === f ? 1 : '');
        fc.flat().forEach(td => td.classList.remove('cf'));
        L.cf.forEach(i => {
          fc[i][f].classList.add('cf');
          bundles[L.b].filter(g => g < f && X[i][g]).forEach(g => fc[i][g].classList.add('cf'));
        });
        const bb = bOf[f];
        if (!L.join && L.cf.length) setNote(`f${f+1} 和包 ${BN[L.b]} 在 ${L.cf.map(i => 'r' + (i+1)).join('、')} 同时非零，冲突 → 新建包 ${BN[bb]}`);
        else if (L.join) setNote(`f${f+1} 和包 ${BN[bb]} 没有冲突 → 放进包 ${BN[bb]}`);
        else setNote(`f${f+1} 先建第一个包 ${BN[bb]}`);
        const upto = bundles.map((g,b) => g.filter(x => x <= f).length ? b : -1).filter(b => b >= 0);
        chips.forEach((c,b) => { c.classList.toggle('show', upto.includes(b)); c.textContent = `包 ${BN[b]}：${bundles[b].filter(x => x <= f).map(x => 'f' + (x+1)).join(' ')}`; });
        colorCols(true); fc.forEach(r => r.forEach((td,q) => { if (q > f) td.classList.remove('A','B','C'); })); ths.forEach((h,q) => { if (q > f) h.className = ''; });
      }, t); t += 1300; }
      T(() => { ths.forEach(h => h.style.opacity = ''); fc.flat().forEach(td => td.classList.remove('cf'));
        colorCols(true); chips.forEach((c,b) => c.textContent = `包 ${BN[b]}：${bundles[b].map(x => 'f' + (x+1)).join(' ')}`);
        setNote('6 列 → 3 个特征包。f6 与前两个包都存在冲突，因此单独成包。'); }, t);
      return t + 600; }},
    {t:'2. 给每个特征的箱分配不同区间', d:'在同一个包里，Bᵢ 是第 i 个特征的非零箱数，oⱼ 是第 j 个特征的偏移量。原始非零箱号 b 加上偏移后落入专属编码区间。0 表示整个包都未激活。', run() {
      show('mx'); colorCols(true); chips.forEach((c,b) => { c.classList.add('show'); c.textContent = `包 ${BN[b]}：${bundles[b].map(x => 'f' + (x+1)).join(' ')}`; });
      bths.forEach((t,b) => t.className = 'ABC'[b]);
      setInfo(`偏移：${bundles[0].map(f => `f${f+1} +${off[f]}`).join('，')}（包 A）；${bundles[1].map(f => `f${f+1} +${off[f]}`).join('，')}（包 B）`,
        'offset');
      fillBundles(true);
      return 120 + NR * 220 + 400; }},
    {t:'3. 按特征包统计直方图', d:'按包汇总编码。要评估某个原始特征的分裂，从它自己的区间读取非零箱统计，再用总量减去这些箱的合计，得到该特征的 0 箱统计。', run() {
      show('hs'); setInfo('包 A 的直方图：柱高 = 落在这个编码的样本数');
      hcs.forEach((h,c) => T(() => h.bar.style.height = (cnt[c] / Math.max(...cnt) * 80) + 'px', 200 + c * 90));
      T(() => { hcs.forEach((h,c) => h.d.classList.toggle('dim', !(c >= lo && c <= hi))); rs.forEach((d,q) => d.classList.toggle('dim', gA[q] !== f2));
        setInfo('f' + (f2 + 1) + ' 的非零箱对应码 ' + lo + '–' + hi + '。10 条样本减去这段区间的 3 条样本，得到该特征 0 箱的 7 条样本。', 'zeroBin'); }, 200 + maxc * 90 + 900);
      return 200 + maxc * 90 + 2400; }},
    {t:'4. 为什么不能直接相加', d:'三个互斥的独热列，直接相加都是 1，分不出是哪一个特征激活。不同激活状态需要不同的编码。', run() {
      show('oh'); setInfo('表中用激活列的编号示意偏移编码。', 'oneHot');
      ohr.forEach((r,i) => T(() => r.classList.add('show'), 200 + i * 450));
      return 200 + 4 * 450 + 800; }},
    {t:'5. 适用范围与取舍', d:'高维、稀疏、接近互斥的数据受益多；稠密特征同时非零多，能捆绑的空间有限。允许少量冲突是近似做法，不能说任何捆绑都无损。', run() {
      show('mx'); colorCols(true); bths.forEach((t,b) => t.className = 'ABC'[b]); fillBundles(false);
      chips.forEach((c,b) => { c.classList.add('show'); c.textContent = `包 ${BN[b]}：${bundles[b].map(x => 'f' + (x+1)).join(' ')}`; });
      summary.hidden = false;
      T(() => boxes.forEach(box => box.classList.add('show')), 400);
      setInfo('本例要求零冲突，压缩后保留了原始非零箱信息。');
      return 1800; }}
  ];
  const setNote = t => note.textContent = t;

  const dots = $('.dots');
  const playBtn = $('[data-k="play"]');
  const prevBtn = $('[data-k="prev"]');
  const nextBtn = $('[data-k="next"]');
  const progress = STEPS.map((step, k) => {
    const button = mk('button', 'dot');
    button.type = 'button';
    button.setAttribute('aria-label', step.t);
    button.addEventListener('click', () => selectStep(k));
    dots.appendChild(button);
    return button;
  });

  function setPlay(value) {
    playing = value;
    playBtn.textContent = playing ? '❚❚ 暂停' : '▶ 播放';
    if (!playing) clearTimeout(playTimer);
  }

  function go(k) {
    clearTimeout(playTimer);
    reset();
    cur = k;
    progress.forEach((button, i) => {
      button.classList.toggle('on', i <= k);
      if (i === k) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    prevBtn.disabled = k === 0;
    nextBtn.disabled = k === STEPS.length - 1;
    $('.ef-title').textContent = STEPS[k].t;
    $('.desc').textContent = STEPS[k].d;
    setInfo('');
    const duration = STEPS[k].run();
    if (playing) {
      playTimer = setTimeout(() => {
        if (k < STEPS.length - 1) go(k + 1);
        else setPlay(false);
      }, duration + 1800);
    }
  }

  const autoplay = new IntersectionObserver(([entry]) => {
    if (!entry?.isIntersecting) return;
    autoplay.disconnect();
    setPlay(true);
    go(0);
  });

  function cancelAutoplay() {
    autoplay.takeRecords();
    autoplay.disconnect();
  }

  function selectStep(k) {
    cancelAutoplay();
    setPlay(false);
    go(k);
  }

  prevBtn.addEventListener('click', () => selectStep(cur - 1));
  nextBtn.addEventListener('click', () => selectStep(cur + 1));
  playBtn.addEventListener('click', () => {
    cancelAutoplay();
    if (playing) return setPlay(false);
    setPlay(true);
    go(cur === STEPS.length - 1 ? 0 : cur);
  });
  go(0);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) autoplay.observe(dots);
})();
