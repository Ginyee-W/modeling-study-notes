(() => {
  'use strict';

  const root = document.getElementById('xgbdemo');
  if (!root) return;
  const $ = s => root.querySelector(s);
  const stage = $('.stage'), bd = $('.bd'), note = $('.note'), tree = $('.tree'), svg = tree.querySelector('svg');
  const math = $('.equation');
  const formulas = new Map();

  // 示例数据：id, 特征值 x, 梯度 g, Hessian h, 是否在当前节点
  const D = [['E',3.2,0.4,.22,1],['A',1.5,-0.6,.24,1],['G',4.8,0.8,.20,0],['D',2.7,-0.2,.18,1],
             ['B',1.5,-0.3,.21,1],['H',5.1,0.9,.19,0],['F',3.9,0.5,.24,1],['C',2.0,-0.7,.25,1]]
            .map(([id,x,g,h,n]) => ({id,x,g,h,n}));
  const LAM = 1, f2 = v => v.toFixed(2);
  const sorted = [...D.keys()].sort((a,b) => D[a].x - D[b].x);
  const node = sorted.filter(i => D[i].n), others = sorted.filter(i => !D[i].n);
  const G = node.reduce((s,i) => s + D[i].g, 0), H = node.reduce((s,i) => s + D[i].h, 0);
  const sc = (g,h) => g*g/(h+LAM);
  const gains = []; let gl = 0, hl = 0;
  for (let r = 1; r < node.length; r++) {
    const p = D[node[r-1]]; gl += p.g; hl += p.h;
    const ok = p.x !== D[node[r]].x;
    gains.push({r, gl, hl, ok, gain: ok ? .5*(sc(gl,hl) + sc(G-gl,H-hl) - sc(G,H)) : 0});
  }
  const best = gains.filter(o => o.ok).reduce((a,b) => b.gain > a.gain ? b : a);
  const thr = (D[node[best.r-1]].x + D[node[best.r]].x) / 2;
  const ids = a => a.map(i => D[i].id).join(' ');

  function addFormula(key, wide, narrow) {
    const block = document.createElement('div');
    block.hidden = true;
    if (narrow) {
      for (const [layout, tex] of [['wide', wide], ['narrow', narrow]]) {
        const line = document.createElement('span');
        line.className = 'equation-' + layout;
        line.textContent = '\\[' + tex + '\\]';
        block.append(line);
      }
    } else {
      block.textContent = '\\[' + wide + '\\]';
    }
    formulas.set(key, block);
    math.append(block);
  }

  function setInfo(text, key) {
    note.textContent = text;
    math.hidden = !key;
    for (const [id, block] of formulas) block.hidden = id !== key;
  }

  const gathered = lines => '\\begin{gathered}' + lines.join('\\\\[5pt]') + '\\end{gathered}';
  const totals = ['G=\\sum_{i\\in I}g_i=' + f2(G), 'H=\\sum_{i\\in I}h_i=' + f2(H)];
  addFormula('total', totals.join('\\qquad '), gathered(totals));

  for (const {r, gl, hl} of gains) {
    const left = ['G_L=' + f2(gl), 'H_L=' + f2(hl)];
    const right = ['G_R=G-G_L=' + f2(G - gl), 'H_R=H-H_L=' + f2(H - hl)];
    addFormula('scan-' + r,
      gathered([left.join('\\qquad '), right.join('\\qquad ')]),
      gathered([...left, ...right]));
  }

  const leftScore = '\\frac{G_L^2}{H_L+\\lambda}';
  const rightScore = '\\frac{G_R^2}{H_R+\\lambda}';
  const parentScore = '\\frac{G^2}{H+\\lambda}';
  addFormula('gain',
    '\\operatorname{Gain}=\\frac12\\left[' + leftScore + '+' + rightScore + '-' + parentScore + '\\right]',
    '\\begin{aligned}\\operatorname{Gain}&=\\frac12\\Bigl[' + leftScore +
      '\\\\[6pt]&\\;+' + rightScore + '-' + parentScore + '\\Bigr]\\end{aligned}');
  addFormula('best', '\\operatorname{Gain}_{\\max}\\approx ' + f2(best.gain));

  // 树
  const TN = {
    root:{x:340,y:6,  t:'根节点',   s:ids(sorted)},
    n1:  {x:200,y:76, t:'当前节点', s:ids(node)},
    n2:  {x:480,y:76, t:'其他节点', s:ids(others)},
    L:   {x:110,y:148,t:'左子节点', s:ids(node.slice(0,best.r))},
    R:   {x:300,y:148,t:'右子节点', s:ids(node.slice(best.r))}
  };
  Object.values(TN).forEach(n => {
    n.el = document.createElement('div'); n.el.className = 'tn';
    n.el.innerHTML = `<b>${n.t}</b><span>${n.s}</span>`;
    n.el.style.left = n.x + 'px'; n.el.style.top = n.y + 'px'; tree.appendChild(n.el);
  });
  const edge = (a, b, cls, color) => {
    const p = document.createElementNS('http://www.w3.org/2000/svg','path'), y0 = a.y + 28, m = (y0 + b.y) / 2;
    p.setAttribute('d', `M${a.x},${y0} C${a.x},${m} ${b.x},${m} ${b.x},${b.y}`);
    if (cls) { p.setAttribute('class', cls); p.setAttribute('pathLength', 1); p.style.stroke = color; }
    svg.appendChild(p); return p;
  };
  edge(TN.root, TN.n1); edge(TN.root, TN.n2);
  const eL = edge(TN.n1, TN.L, 'g', 'var(--a)'), eR = edge(TN.n1, TN.R, 'g', 'var(--b)');
  const elab = (x, y, h) => { const d = document.createElement('div'); d.className = 'el';
    d.style.left = x + 'px'; d.style.top = y + 'px'; d.innerHTML = h; tree.appendChild(d); return d; };
  const lL = elab(118, 126, `<i>x</i> &lt; ${thr}`), lR = elab(292, 126, `<i>x</i> ≥ ${thr}`);

  // 样本卡片和增益柱
  const X = s => 12 + s*78 + (s >= 6 ? 24 : 0), BX = r => X(r) - 5;
  const cards = D.map(d => {
    const c = document.createElement('div'); c.className = 'card';
    c.innerHTML = `<div class="cid">${d.id}</div><div>x ${d.x}</div><div class="gh">g ${d.g}<br>h ${d.h}</div>`;
    stage.appendChild(c); return c;
  });
  const bars = gains.map(o => {
    const b = document.createElement('div'); b.className = 'bar'; b.style.left = BX(o.r) + 'px';
    b.innerHTML = `<span>${o.ok ? f2(o.gain) : '× 同值'}</span>`; stage.appendChild(b); return b;
  });
  const tag = (txt, x) => { const t = document.createElement('div'); t.className = 'tag'; t.textContent = txt;
    t.style.left = x + 'px'; stage.appendChild(t); return t; };
  const tagO = tag('其他节点', X(6)), tagL = tag('左子节点', X(0)), tagR = tag('右子节点', X(best.r) + 10);

  let timers = [], playTimer, cur = 0, playing = false;
  const T = (fn, ms) => timers.push(setTimeout(fn, ms));
  const place = (i, s, dx = 0) => cards[i].style.transform = `translateX(${X(s) + dx}px)`;
  function reset() {
    timers.forEach(clearTimeout); timers = [];
    cards.forEach(c => c.classList.remove('L','R','out'));
    bd.classList.remove('show'); bars.forEach(b => { b.classList.remove('show','best'); b.style.height = 0; });
    [tagO, tagL, tagR].forEach(t => t.classList.remove('show'));
    TN.n1.el.classList.remove('cur'); TN.n2.el.classList.remove('out');
    [TN.L.el, TN.R.el, lL, lR].forEach(e => e.classList.add('hide'));
    TN.L.el.classList.remove('L'); TN.R.el.classList.remove('R');
    [eL, eR].forEach(e => e.classList.remove('on'));
  }
  function layoutNode(split = 0) {
    node.forEach((i,s) => place(i, s, split ? (s < best.r ? -10 : 10) : 0));
    others.forEach((i,k) => { place(i, 6 + k); cards[i].classList.add('out'); });
    tagO.classList.add('show');
    TN.n1.el.classList.add('cur'); TN.n2.el.classList.add('out');
  }
  function showBars(step) {
    gains.forEach((o,k) => T(() => {
      bars[k].classList.add('show'); bars[k].style.height = (o.gain / best.gain * 70) + 'px';
    }, k * step));
  }

  const STEPS = [
    {t:'1. 准备有序列', d:'每个特征按值从小到大排好，记住样本编号。只排一次，后面每棵树、每个节点都复用。', run() {
      D.forEach((_,i) => place(i, i)); setInfo('原始顺序：' + D.map(d => d.id).join('  '));
      T(() => { sorted.forEach((i,s) => place(i, s)); setInfo('按 x 排好：' + ids(sorted).replace(/ /g,' → ')); }, 800);
      return 1600; }},
    {t:'2. 定位当前节点的样本', d:'树上蓝色的是当前要分的节点。只看它里面的样本，顺序不变；别的节点不参与。', run() {
      layoutNode();
      setInfo(`当前节点 ${node.length} 个样本，先算出总和`, 'total');
      return 900; }},
    {t:'3. 顺序扫描并累加', d:'边界从左往右走。走过的样本，g 和 h 加到左边；右边 = 总和 − 左边。', run() {
      layoutNode(); bd.style.left = BX(1) + 'px';
      gains.forEach((o,k) => T(() => {
        bd.classList.add('show'); bd.style.left = BX(o.r) + 'px';
        node.forEach((i,s) => { cards[i].classList.toggle('L', s < o.r); cards[i].classList.toggle('R', s >= o.r); });
        setInfo(`边界在 ${D[node[o.r-1]].id} 和 ${D[node[o.r]].id} 之间`, 'scan-' + o.r);
      }, k * 900));
      return gains.length * 900; }},
    {t:'4. 比较增益', d:'只在 x 不同的相邻样本之间算增益。A、B 都是 1.5，不能分开。有缺失时，再比缺失送左还是送右。', run() {
      layoutNode(); showBars(250);
      setInfo('每个能分的边界都算一次增益（λ = 1）', 'gain');
      return gains.length * 250 + 600; }},
    {t:'5. 汇总并执行分裂', d:'选增益最大的边界分裂，树上长出两个子节点。每个特征都这样找一遍（可并行），取最好的，再去处理子节点。', run() {
      layoutNode(1); showBars(0); bars[best.r - 1].classList.add('best');
      node.forEach((i,s) => cards[i].classList.add(s < best.r ? 'L' : 'R'));
      tagO.classList.remove('show'); tagL.classList.add('show'); tagR.classList.add('show');
      T(() => [eL, eR].forEach(e => e.classList.add('on')), 50);
      T(() => { TN.L.el.classList.remove('hide'); TN.R.el.classList.remove('hide');
                TN.L.el.classList.add('L'); TN.R.el.classList.add('R');
                lL.classList.remove('hide'); lR.classList.remove('hide'); }, 600);
      setInfo(`最佳分裂：x < ${thr} 去左边，其余去右边`, 'best');
      return 1200; }}
  ];

  const dots = $('.dots');
  const playBtn = $('[data-k="play"]');
  function setPlay(value) {
    playing = value;
    playBtn.textContent = value ? '❚❚ 暂停' : '▶ 播放';
    if (!value) clearTimeout(playTimer);
  }

  function go(k) {
    clearTimeout(playTimer);
    reset();
    cur = k;
    [...dots.children].forEach((button, i) => {
      button.classList.toggle('on', i <= k);
      if (i === k) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    $('.xg-title').textContent = STEPS[k].t;
    $('.desc').textContent = STEPS[k].d;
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

  STEPS.forEach((step, k) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'dot';
    button.setAttribute('aria-label', step.t);
    button.addEventListener('click', () => selectStep(k));
    dots.append(button);
  });
  $('[data-k="prev"]').onclick = () => selectStep(Math.max(0, cur - 1));
  $('[data-k="next"]').onclick = () => selectStep(Math.min(STEPS.length - 1, cur + 1));
  playBtn.onclick = () => {
    cancelAutoplay();
    if (playing) return setPlay(false);
    setPlay(true);
    go(cur === STEPS.length - 1 ? 0 : cur);
  };
  go(0);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) autoplay.observe(dots);
})();
