(() => {
  const root = document.getElementById('spdemo');
  if (!root) return;
  const $ = s => root.querySelector(s);
  const note = $('.note'), math = $('.equation');

  function setInfo(text) {
    note.textContent = text;
  }
  const setNote = t => note.textContent = t;
  const mk = (cls, p, html) => { const d = document.createElement('div'); d.className = cls; if (html != null) d.innerHTML = html; p.appendChild(d); return d; };
  const f2 = x => x.toFixed(2), fs = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(2), pn = x => x >= 0 ? 'p' : 'n';

  // 示例数据（假）：基准值 0.20；两个客户各自的特征值和 SHAP 值
  const BASE = .20, FN = ['A', 'B', 'C'];
  const CU = [
    {n:'客户甲', x:'x_A = 6，x_B = 2，x_C = 1', phi:[.22, .12, -.04]},
    {n:'客户乙', x:'x_A = 1，x_B = 1，x_C = 0', phi:[-.08, .06, -.03]}
  ];
  CU.forEach(c => c.f = BASE + c.phi.reduce((s, v) => s + v, 0));

  // 第 1–3 步：两个客户的瀑布图（横轴 0 ~ 0.6）
  const X = v => 'calc(46px + (100% - 89px) * ' + (v / .6) + ')';
  const cols = CU.map(c => {
    const col = mk('col', $('.two'));
    mk('hd', col, `<b>${c.n}</b><span class="sc"><small>预测坏账概率</small>${f2(c.f)}</span>`);
    mk('xs', col, c.x);
    const q = mk('q', col, '<i style="width:70%"></i><i style="width:50%"></i><i style="width:30%"></i><span>待展开特征贡献</span>');
    const lB = mk('vl', col, `<span>基准 ${f2(BASE)}</span>`), lF = mk('vl f', col, `<span>${f2(c.f)}</span>`);
    lB.style.left = X(BASE); lF.style.left = X(c.f);
    let at = BASE;
    const rows = c.phi.map((d, k) => {
      const r = mk('rw', col, `<div class="rn">特征 ${FN[k]}</div><div class="bar ${pn(d)}"></div><div class="rv ${pn(d)}">${fs(d)}</div>`);
      r.style.top = (76 + k * 36) + 'px';
      const b = r.children[1], lo = Math.min(at, at + d);
      b.style.left = X(lo); b.style.width = 'calc((100% - 89px) * ' + (Math.abs(d) / .6) + ')';
      at += d;
      return r;
    });
    return {q, lB, lF, rows};
  });

  // 第 4 步：客户甲的特征 A，在 6 种加入顺序下的贡献
  const ORD = [['A → B → C', .18], ['A → C → B', .18], ['B → A → C', .25], ['B → C → A', .25], ['C → A → B', .21], ['C → B → A', .25]];
  const AV = ORD.reduce((s, o) => s + o[1], 0) / ORD.length;
  const p2 = $('.p2 .nl'), X2 = v => 'calc(16px + (100% - 91px) * ' + ((v - .1) / .2) + ')';
  mk('ax', p2); [.1, .15, .2, .25, .3].forEach(v => { const t = mk('tk', p2); t.style.left = X2(v); t.textContent = v.toFixed(2); });
  const od = ORD.map(([o, v], k) => { const y = 44 + k * 20;
    const d = mk('od', p2); d.style.left = X2(v); d.style.top = y + 'px';
    const l = mk('ol', p2, o); l.style.left = X2(v); l.style.top = y + 'px';
    return [d, l]; });
  const avL = mk('av', p2, `<span>平均 ${fs(AV)} = A 的 SHAP 值</span>`); avL.style.left = X2(AV);

  // 第 5 步：300 个客户的蜂群图
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const gs = () => { let u = 0; for (let i = 0; i < 6; i++) u += rnd(); return (u - 3) / 1.4; };
  const NS = 300, SL = [.30, .16, .07], DIR = [1, 1, -1];
  const p3 = $('.p3 .nl'), X3 = v => (20 + (v + .2) / .5 * 51) + '%', RY = [56, 115, 174];
  mk('zl', p3).style.left = X3(0);
  [-.2, -.1, 0, .1, .2, .3].forEach(v => { const t = mk('tk', p3); t.style.left = X3(v); t.style.top = '198px'; t.textContent = (v > 0 ? '+' : '') + v.toFixed(1); });
  const imp = [], bees = FN.map((f, k) => {
    const lab = mk('bn', p3, '特征 ' + f); lab.style.top = RY[k] + 'px';
    const pts = []; let tot = 0;
    for (let j = 0; j < NS; j++) {
      const xv = rnd(), s = DIR[k] * SL[k] * (xv - .45) + gs() * .012;
      tot += Math.abs(s);
      const d = mk('bd', p3); d.style.left = X3(Math.max(-.2, Math.min(.3, s))); d.style.top = (RY[k] + gs() * 9) + 'px';
      d.style.background = `color-mix(in srgb,var(--b) ${Math.round(xv * 100)}%,var(--a))`; pts.push(d);
    }
    imp.push(tot / NS); return pts;
  });
  const MX = Math.max(...imp);
  const ibs = imp.map((m, k) => { const b = mk('ib', p3); b.style.top = RY[k] + 'px';
    const t = mk('it', p3, m.toFixed(3)); t.style.top = (RY[k] - 22) + 'px'; return [b, t, m]; });
  mk('it show', p3, '平均 |SHAP|').style.top = '12px';
  mk('lgd', p3, '特征值 低 <i></i> 高　　横轴：SHAP 值');

  const panes = {p1: $('.p1'), p2: $('.p2'), p3: $('.p3')};
  const show = k => Object.entries(panes).forEach(([n, e]) => e.hidden = n !== k);
  let timers = [], playTimer, cur = 0, playing = false;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const T = (fn, ms) => {
    if (reducedMotion.matches) fn();
    else timers.push(setTimeout(fn, ms));
  };
  function reset() {
    timers.forEach(clearTimeout); timers = [];
    cols.forEach(c => { c.q.classList.remove('hide'); c.lB.classList.remove('show'); c.lF.classList.remove('show'); c.rows.forEach(r => r.classList.remove('show', 'hl')); });
    od.flat().forEach(e => e.classList.remove('show')); avL.classList.remove('show');
    bees.flat().forEach(d => d.classList.remove('show')); ibs.forEach(([b, t]) => { b.style.width = 0; t.classList.remove('show'); });
  }
  const openCol = (c, delay) => { c.q.classList.add('hide'); c.lB.classList.add('show');
    c.rows.forEach((r, k) => T(() => r.classList.add('show'), delay + k * 450)); T(() => c.lF.classList.add('show'), delay + 3 * 450); };
  const showCol = c => { c.q.classList.add('hide'); c.lB.classList.add('show'); c.lF.classList.add('show'); c.rows.forEach(r => r.classList.add('show')); };
  const sumTeX = c => `${f2(c.f)}=${f2(BASE)}` + c.phi.map(v => (v >= 0 ? '+' : '-') + f2(Math.abs(v))).join('');

  const STEPS = [
    {t:'1. 查看两个客户的预测', d:'同一个模型对客户甲、乙给出的预测坏账概率分别是 0.50 和 0.15。接下来逐步展开两个预测。', run() {
      setInfo('两张图使用同一个参考基准。');
      return 1200; }},
    {t:'2. 从基准拆解预测', d:'基准 0.20 是背景样本的平均模型预测。橙色表示推高预测，蓝色表示拉低预测。三段贡献依次相加，到达客户甲的 0.50。', run() {
      openCol(cols[0], 300);
      setInfo('对客户甲，特征 A 推高 0.22，特征 C 拉低 0.04。');
      return 300 + 4 * 450 + 400; }},
    {t:'3. 对比两个客户的归因', d:'每条样本都有自己的贡献值。两个客户的特征 A 对预测概率的贡献方向相反。', run() {
      showCol(cols[0]); openCol(cols[1], 300);
      setInfo('');
      T(() => { cols.forEach(c => c.rows[0].classList.add('hl')); setNote('特征 A 对甲的贡献为 +0.22，对乙为 −0.08。'); }, 300 + 4 * 450 + 300);
      return 300 + 4 * 450 + 1200; }},
    {t:'4. 平均不同顺序的边际贡献', d:'以客户甲的特征 A 为例。A 加入之前已知的特征不同，加入 A 带来的输出变化也不同。对 6 种顺序的边际贡献等权平均，得到 A 的 Shapley 值。', run() {
      show('p2');
      od.forEach(([d, l], k) => T(() => { d.classList.add('show'); l.classList.add('show'); }, 300 + k * 350));
      T(() => avL.classList.add('show'), 300 + 6 * 350 + 300);
      setInfo('6 次边际贡献合计为 1.32，平均为 0.22。');
      return 300 + 6 * 350 + 900; }},
    {t:'5. 汇总样本看全局', d:'这幅蜂群图用 300 个模拟客户演示。每个点对应一位客户在该特征上的贡献。横轴是 SHAP 值，颜色表示特征取值，右侧条形汇总平均绝对贡献。', run() {
      show('p3');
      bees.forEach((pts, k) => pts.forEach((d, j) => T(() => d.classList.add('show'), 200 + k * 500 + (j % 30) * 12)));
      T(() => ibs.forEach(([b, t, m]) => { b.style.width = (m / MX * 19) + '%'; t.classList.add('show'); }), 1900);
      setInfo('示例中，A 的较大取值通常对应更高的 SHAP 值，C 的趋势相反。');
      return 2600; }}
  ];

  const narrowSums = [
    '\\begin{gathered}f(x)=\\varphi_0+\\sum_i\\varphi_i\\\\[6pt]\\begin{aligned}0.50&=0.20+0.22\\\\&\\quad+0.12-0.04\\end{aligned}\\end{gathered}',
    '\\begin{aligned}0.15&=0.20-0.08\\\\&\\quad+0.06-0.03\\end{aligned}'
  ];
  const formulas = [
    '\\hat p_{\\text{甲}}=0.50,\\quad \\hat p_{\\text{乙}}=0.15',
    '\\begin{gathered}f(x)=\\varphi_0+\\sum_i\\varphi_i\\\\[6pt]' + sumTeX(CU[0]) + '\\end{gathered}',
    sumTeX(CU[1]),
    '\\varphi_A=\\frac{1.32}{6}=0.22',
    'I_i=\\frac{1}{n}\\sum_{j=1}^{n}\\left|\\varphi_i^{(j)}\\right|'
  ].map((tex, index) => {
    const block = document.createElement('div');
    const narrow = narrowSums[index - 1];
    if (narrow) {
      for (const [layout, source] of [['wide', tex], ['narrow', narrow]]) {
        const variant = document.createElement('div');
        variant.className = 'equation-' + layout;
        variant.textContent = '\\[' + source + '\\]';
        block.append(variant);
      }
    } else {
      block.textContent = '\\[' + tex + '\\]';
    }
    block.hidden = true;
    math.append(block);
    return block;
  });

  const dots = $('.dots');
  const prev = $('[data-k=prev]');
  const playBtn = $('[data-k=play]');
  const next = $('[data-k=next]');
  const progress = STEPS.map((step, k) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'dot';
    button.setAttribute('aria-label', step.t);
    button.onclick = () => selectStep(k);
    dots.append(button);
    return button;
  });

  function setPlay(value) {
    playing = value;
    playBtn.textContent = value ? '❚❚ 暂停' : '▶ 播放';
    if (!value) clearTimeout(playTimer);
  }

  function go(k) {
    clearTimeout(playTimer);
    reset();
    cur = k;
    show('p1');
    progress.forEach((button, i) => {
      button.classList.toggle('on', i <= k);
      if (i === k) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
      formulas[i].hidden = i !== k;
    });
    prev.disabled = k === 0;
    next.disabled = k === STEPS.length - 1;
    $('.sp-title').textContent = STEPS[k].t;
    $('.desc').textContent = STEPS[k].d;
    const duration = STEPS[k].run();
    if (playing) {
      playTimer = setTimeout(() => {
        if (k < STEPS.length - 1) go(k + 1);
        else setPlay(false);
      }, duration + 2200);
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

  prev.onclick = () => selectStep(cur - 1);
  next.onclick = () => selectStep(cur + 1);
  playBtn.onclick = () => {
    cancelAutoplay();
    if (playing) return setPlay(false);
    setPlay(true);
    go(cur === STEPS.length - 1 ? 0 : cur);
  };
  go(0);
  if (!reducedMotion.matches) autoplay.observe(dots);
})();
