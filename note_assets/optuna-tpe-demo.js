(() => {
  'use strict';

  const root = document.getElementById('opdemo');
  if (!root) return;
  const $ = selector => root.querySelector(selector);
  const { mount, stepTimers } = window.NoteGuidedDemo;
  const note = $('.note'), NS = 'http://www.w3.org/2000/svg';

  const setNote = t => note.textContent = t;

  // 演示预算、TPE 启动次数和候选数。好组比例按示例设定。
  const NTRIAL = 24, NSTART = 10, NCAND = 24, GAM = .25;
  const MIN_LOG_LR = -3, MAX_LOG_LR = Math.log10(.3);

  // ===== 示例数据（假）：验证集 AUC 随 lr（对数）和 max_depth 变化 =====
  const F = (x, d) => .70 + .08 * Math.exp(-(((x + 1.3) / .35) ** 2)) + .045 * Math.exp(-(((x + 2.4) / .3) ** 2)) - .015 * (x + 1.5) ** 2 - .004 * (d - 6) ** 2;
  let seed = 3; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const gs = () => { let u = 0; for (let i = 0; i < 6; i++) u += rnd(); return (u - 3) / 1.4; };
  const kde = (xs, x, bw) => xs.reduce((s, v) => s + Math.exp(-.5 * (((x - v) / bw) ** 2)), 0) / xs.length;
  // 简化版 TPE：历史按 AUC 分成好组（前 25%）和差组，从好组附近抽 24 个候选，挑 ℓ/g 最大的
  const TR = [];
  for (let t = 0; t < NTRIAL; t++) { let x, d, good = null;
    if (t < NSTART) { x = MIN_LOG_LR + rnd() * (MAX_LOG_LR - MIN_LOG_LR); d = 3 + Math.floor(rnd() * 7); }
    else { const o = [...TR.keys()].sort((a, b) => TR[b].v - TR[a].v), ng = Math.max(2, Math.ceil(GAM * TR.length)); good = new Set(o.slice(0, ng));
      const G = o.slice(0, ng).map(i => TR[i]), B = o.slice(ng).map(i => TR[i]); let br = -1; x = 0; d = 6;
      for (let c = 0; c < NCAND; c++) { const g = G[Math.floor(rnd() * G.length)], cx = Math.max(MIN_LOG_LR, Math.min(MAX_LOG_LR, g.x + gs() * .25)), cd = Math.max(3, Math.min(9, g.d + Math.round(gs())));
        const r = (kde(G.map(q => q.x), cx, .25) + 1e-6) / (kde(B.map(q => q.x), cx, .25) + 1e-6); if (r > br) { br = r; x = cx; d = cd; } } }
    TR.push({x, d, v: F(x, d), by: t < NSTART ? '随机' : 'TPE', good}); }
  const lrS = x => { const v = 10 ** x; return v < .01 ? v.toFixed(4) : v.toFixed(3); }, f3 = v => v.toFixed(3);
  const bestOf = n => TR.slice(0, n).reduce((a, b, i) => b.v > a.v ? {v: b.v, i} : a, {v: -1, i: -1});

  // ===== 历史表 =====
  const tbody = $('tbody'), hb = $('.hb');
  function table(n, opt = {}) {
    const b = bestOf(n), from = Math.max(0, n - 11); tbody.innerHTML = '';
    for (let i = from; i < n; i++) { const o = opt.rows ? opt.rows[i] : TR[i], tr = document.createElement('tr');
      if (i === b.i && !opt.rows) tr.className = 'best'; if (o.pr) tr.className = 'pr';
      tr.innerHTML = `<td>${i + 1}</td><td>${lrS(o.x)}</td><td>${o.d}</td><td>${o.pr ? '—' : f3(o.v)}</td><td class="s">${o.by}</td>`; tbody.appendChild(tr); }
    hb.innerHTML = opt.head != null ? opt.head : n ? `目前最好：<b>AUC ${f3(b.v)}</b>（第 ${b.i + 1} 次）` : '';
  }

  // ===== 画面 1：循环图 =====
  const el = (tag, a, txt, p) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; p.appendChild(e); return e; };
  const s1 = $('.l1 svg');
  const BOX = {S: [20, 18, '采样器 Sampler', '决定这次试哪组参数'], O: [240, 18, 'objective（你写的）', '用这组参数训练、打分'],
               P: [240, 110, '剪枝器 Pruner', '训练中途看分数，太差就停'], R: [240, 202, '记录 Study', '记下参数和分数']};
  const bxs = {}; Object.entries(BOX).forEach(([k, [x, y, t, s]]) => { bxs[k] = el('rect', {class:'bx' + (k === 'P' ? ' dash' : ''), x, y, width:160, height:52, rx:9}, null, s1);
    el('text', {class:'bt', x:x + 12, y:y + 22}, t, s1); el('text', {class:'bs', x:x + 12, y:y + 41}, s, s1); });
  el('path', {class:'ar', d:'M180,44 L236,44'}, null, s1); el('path', {class:'ar', d:'M320,70 L320,106'}, null, s1); el('path', {class:'ar', d:'M320,162 L320,198'}, null, s1);
  el('path', {class:'ar', d:'M240,228 L100,228 L100,74'}, null, s1);
  el('text', {class:'tx', x:110, y:220}, '有了新记录，再选下一组 ↑', s1);
  el('text', {class:'tx', x:20, y:100}, '一圈 = 一次 trial', s1);
  el('text', {class:'tx', x:20, y:116}, '转 n_trials 圈后停', s1);
  const tok = el('circle', {class:'tk', r:7, cx:100, cy:44}, null, s1);
  const PATH = [['S', 100, 44], ['O', 320, 44], ['P', 320, 136], ['R', 320, 228], [null, 100, 228], ['S', 100, 44]];
  function loop(t0, onDone) { const seg = 380;
    PATH.slice(1).forEach(([k, x, y], j) => { const [pk, px, py] = PATH[j];
      T(() => { Object.values(bxs).forEach(b => b.classList.remove('on')); if (pk) bxs[pk].classList.add('on');
        if (reducedMotion.matches) {
          tok.setAttribute('cx', x);
          tok.setAttribute('cy', y);
          return;
        }
        const st = performance.now(), mv = now => { const u = Math.min(1, (now - st) / seg); tok.setAttribute('cx', px + (x - px) * u); tok.setAttribute('cy', py + (y - py) * u); if (u < 1) raf.push(requestAnimationFrame(mv)); };
        raf.push(requestAnimationFrame(mv)); }, t0 + j * seg); });
    T(() => { Object.values(bxs).forEach(b => b.classList.remove('on')); bxs.R.classList.add('on'); onDone && onDone(); }, t0 + 3 * seg);
    return 5 * seg; }

  // ===== 画面 2：代码 =====
  const CODE = [
    ['import optuna', ''],
    ['', ''],
    ['def objective(trial):', '一次 trial 要做的事'],
    ['    lr = trial.suggest_float("lr", 1e-3, 0.3, log=True)', '向采样器要一个 lr'],
    ['    depth = trial.suggest_int("max_depth", 3, 9)', '向采样器要一个深度'],
    ['    model = train(lr, depth)', '你自己的训练代码'],
    ['    return auc(model, valid)', '分数交回去记录'],
    ['', ''],
    ['study = optuna.create_study(direction="maximize")', '新建记录，AUC 越大越好'],
    ['study.optimize(objective, n_trials=24)', '转 24 圈'],
    ['print(study.best_params)', '拿最好的那组参数']];
  const lines = CODE.map(([c, t]) => { const d = document.createElement('div'); d.className = 'ln'; d.innerHTML = `<code>${c.replace(/</g, '&lt;') || ' '}</code><i>${t}</i>`; $('.l2 pre').appendChild(d); return d; });
  const hl = ids => lines.forEach((l, i) => l.classList.toggle('on', ids.includes(i)));

  // ===== 画面 3：lr–AUC 散点 =====
  const s3 = $('.l3 svg');
  const PX = x => 50 + (x - MIN_LOG_LR) / (MAX_LOG_LR - MIN_LOG_LR) * 350, PY = v => 228 - (v - .62) / .18 * 205;
  el('line', {class:'ax', x1:46, x2:404, y1:228, y2:228}, null, s3); el('line', {class:'ax', x1:46, x2:46, y1:16, y2:228}, null, s3);
  [MIN_LOG_LR, -2.5, -2, -1.5, -1, MAX_LOG_LR].forEach(x => el('text', {class:'tx', x:PX(x), y:243, 'text-anchor':'middle'}, lrS(x).replace(/0+$/, ''), s3));
  [.65, .7, .75, .8].forEach(v => el('text', {class:'tx', x:40, y:PY(v) + 4, 'text-anchor':'end'}, v, s3));
  el('text', {class:'tx', x:404, y:258, 'text-anchor':'end'}, 'lr（对数刻度）', s3); el('text', {class:'tx', x:46, y:10}, '验证集 AUC（每个点是一次 trial）', s3);
  const bl = el('line', {class:'bl fade', x1:46, x2:404}, null, s3);
  const lgG = el('g', {class:'fade'}, null, s3);
  [['var(--b)', '好组（约 25%）'], ['var(--a)', '差组'], ['var(--c)', '这次 TPE 挑的']].forEach(([c, t], k) => {
    el('circle', {cx:60 + k * 118, cy:30, r:5, fill:c}, null, lgG); el('text', {class:'lg', x:70 + k * 118, y:34}, t, lgG); });
  const pts = TR.map(o => el('circle', {class:'pt rnd', cx:PX(o.x), cy:PY(o.v), r:5.5, opacity:0}, null, s3));
  function scatter(n, mode, k) {
    pts.forEach((p, i) => { p.setAttribute('opacity', i < n ? 1 : 0);
      let c = 'pt rnd'; if (mode === 'tpe' && k != null && TR[k].good) c = 'pt ' + (i === k ? 'new' : TR[k].good.has(i) ? 'good' : i < k ? 'bad' : 'rnd'); p.setAttribute('class', c); p.style.opacity = ''; });
    if (n) {
      const y = PY(bestOf(n).v);
      bl.setAttribute('y1', y);
      bl.setAttribute('y2', y);
    }
    bl.classList.toggle('show', n > 0);
  }

  // ===== 画面 4：剪枝（MedianPruner：前 5 个 trial 不剪，前 2 步不剪）=====
  const s4 = $('.l4 svg'), NSTEP = 10, PST = 5, PWU = 2;
  const FIN = TR.slice(0, 10).map(o => o.v);   // 用前 10 次 trial 的最终 AUC
  const CUR = FIN.map((fv, k) => Array.from({length: NSTEP}, (_, s) => fv - (fv - .6) * Math.exp(-(s + 1) / 2.2) + .004 * Math.sin(s * 1.7 + k)));
  const PR = []; CUR.forEach((c, k) => { let cut = NSTEP;
    if (k >= PST) for (let s = PWU; s < NSTEP - 1; s++) { const p = CUR.slice(0, k).map((q, j) => PR[j] === NSTEP ? q[s] : null).filter(v => v != null).sort((a, b) => a - b);
      if (p.length) { const m = p.length % 2 ? p[(p.length - 1) / 2] : (p[p.length / 2 - 1] + p[p.length / 2]) / 2; if (Math.max(...c.slice(0, s + 1)) < m) { cut = s + 1; break; } } }
    PR.push(cut); });
  const SX = s => 50 + (s - 1) / 9 * 330, SY = v => 228 - (v - .6) / .2 * 205;
  el('line', {class:'ax', x1:46, x2:390, y1:228, y2:228}, null, s4); el('line', {class:'ax', x1:46, x2:46, y1:16, y2:228}, null, s4);
  for (const s of [1, 3, 5, 7, 10]) el('text', {class:'tx', x:SX(s), y:243, 'text-anchor':'middle'}, s * 100, s4);
  [.6, .7, .8].forEach(v => el('text', {class:'tx', x:40, y:SY(v) + 4, 'text-anchor':'end'}, v, s4));
  el('text', {class:'tx', x:390, y:258, 'text-anchor':'end'}, '已经训练的树数', s4); el('text', {class:'tx', x:46, y:10}, '训练中途的验证集 AUC（前 10 次 trial）', s4);
  const cvs = CUR.map((c, k) => el('polyline', {class:'cv ' + (k < PST ? 'st' : PR[k] < NSTEP ? 'pr' : 'ok'), opacity:0, points:c.slice(0, PR[k]).map((v, s) => `${SX(s + 1)},${SY(v)}`).join(' ')}, null, s4));
  const xxs = CUR.map((c, k) => { if (PR[k] >= NSTEP) return null; const x = SX(PR[k]), y = SY(c[PR[k] - 1]), g = el('g', {opacity:0}, null, s4);
    el('line', {class:'xx', x1:x - 5, x2:x + 5, y1:y - 5, y2:y + 5}, null, g); el('line', {class:'xx', x1:x - 5, x2:x + 5, y1:y + 5, y2:y - 5}, null, g); return g; });
  const labelsByStep = new Map();
  const endpoints = CUR.map((curve, index) => ({index, y:SY(curve[PR[index] - 1])}));
  endpoints.forEach(endpoint => {
    const step = PR[endpoint.index];
    if (!labelsByStep.has(step)) labelsByStep.set(step, []);
    labelsByStep.get(step).push(endpoint);
  });
  for (const labels of labelsByStep.values()) {
    labels.sort((a, b) => a.y - b.y);
    let nextY = 20;
    for (const label of labels) {
      label.textY = Math.max(label.y, nextY);
      nextY = label.textY + 14;
    }
    let lastY = 220;
    for (const label of [...labels].reverse()) {
      label.textY = Math.min(label.textY, lastY);
      lastY = label.textY - 14;
    }
  }
  const tls = endpoints.map(({index, y, textY}) => {
    const x = SX(PR[index]);
    const group = el('g', {opacity:0}, null, s4);
    if (Math.abs(textY - y) > 1) {
      el('line', {class:'ar', x1:x+5, y1:y, x2:x+11, y2:textY}, null, group);
    }
    el('text', {class:'lg', x:x+12, y:textY+4}, `#${index+1}`, group);
    return group;
  });
  const PROWS = CUR.map((c, k) => ({x: TR[k].x, d: TR[k].d, v: c.at(-1), pr: PR[k] < NSTEP, by: PR[k] < NSTEP ? `剪枝 @${PR[k] * 100}` : '跑完'}));
  const saved = PR.reduce((s, p) => s + NSTEP - p, 0), npr = PR.filter(p => p < NSTEP).length;

  // ===== 步骤控制 =====
  const panes = ['.l1', '.l2', '.l3', '.l4'].map(s => $(s));
  function show(k) {
    panes.forEach((panel, index) => { panel.hidden = index !== k; });
    $('.hist').hidden = k === 1;
  }
  const timers = stepTimers();
  const T = timers.run;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let raf = [];
  function reset() {
    timers.clear(); raf.forEach(cancelAnimationFrame); raf = [];
    Object.values(bxs).forEach(b => b.classList.remove('on')); tok.setAttribute('cx', 100); tok.setAttribute('cy', 44);
    hl([]); scatter(0); lgG.classList.remove('show'); [...cvs, ...xxs.filter(Boolean), ...tls].forEach(e => e.setAttribute('opacity', 0)); table(0);
  }

  const STEPS = [
    {t:"1. 一轮试验怎样运行", d:"采样器给出一组参数，目标函数训练并评分，Study 保存试验结果。如果训练过程中报告中间分数，剪枝器可以判断是否提前停止。下面使用模拟 AUC。", tex:"", run() {
      show(0); let t = 200;
      for (let n = 1; n <= 3; n++) { const k = n; t += loop(t, () => { table(k); setNote(`第 ${k} 次 trial：lr = ${lrS(TR[k - 1].x)}，depth = ${TR[k - 1].d}，AUC = ${f3(TR[k - 1].v)}`); }); }
      return t + 200; }},
    {t:"2. 定义搜索空间与评分", d:"用 trial.suggest_* 声明参数范围，在 objective 中训练模型并返回开发验证集 AUC。图中 train 和 auc 代表你自己的训练和评分函数。", tex:"", run() {
      show(1); const seq = [[2], [3, 4], [5], [6], [8], [9], [10]];
      seq.forEach((ids, k) => T(() => hl(ids), 200 + k * 900));
      return 200 + seq.length * 900 + 400; }},
    {t:"3. 先随机探索", d:"本例串行完成 10 次随机试验，建立供 TPE 参考的记录。启动试验数由采样器的 n_startup_trials 控制。", tex:"", run() {
      show(2);
      for (let n = 1; n <= NSTART; n++) T(() => { scatter(n); table(n); }, 200 + (n - 1) * 300);
      setNote(`10 次随机，最好 AUC ${f3(bestOf(NSTART).v)}`);
      return 200 + NSTART * 300 + 400; }},
    {t:"4. TPE 利用已有试验", d:"动画把历史中 AUC 较高的一组标成橙色，其余标成蓝色。它用学习率近似演示两组密度之比，从候选集合 C 挑出比值较高的新值。绿点是这一轮选出的试验。", tex:"x_{\\mathrm{next}}=\\arg\\max_{x\\in C}\\frac{\\ell(x)}{g(x)}", run() {
      show(2); scatter(NSTART); table(NSTART); lgG.classList.add('show');
      for (let k = NSTART; k < NTRIAL; k++) T(() => { scatter(k + 1, 'tpe', k); table(k + 1);
        setNote(`第 ${k + 1} 次：好组 ${TR[k].good.size} 个，挑 lr = ${lrS(TR[k].x)}，AUC = ${f3(TR[k].v)}`); }, 300 + (k - NSTART) * 520);
      T(() => { setNote(`24 次里最好 AUC ${f3(bestOf(NTRIAL).v)}（第 ${bestOf(NTRIAL).i + 1} 次）`); }, 300 + (NTRIAL - NSTART) * 520 + 200);
      return 300 + (NTRIAL - NSTART) * 520 + 600; }},
    {t:"5. 剪枝节省单次试验预算", d:"动画每 100 棵树报告一次验证 AUC。前 5 次完成前先积累记录，单次试验也有 2 个报告点的预热。后续用本次截至当前最好的 AUC，对比已完成试验在同一步的 AUC 中位数。", tex:"b_k(s)<\\operatorname{median}_{j\\in J}v_j(s)", run() {
      show(3); table(0, {head: ''});
      CUR.forEach((_, k) => T(() => { cvs[k].setAttribute('opacity', 1); tls[k].setAttribute('opacity', 1); if (xxs[k]) xxs[k].setAttribute('opacity', 1);
        table(k + 1, {rows: PROWS, head: ''});
        setNote(k < PST ? `#${k + 1}：前 5 个 trial 不剪，跑完` : PR[k] < NSTEP ? `#${k + 1}：第 ${PR[k] * 100} 棵树时低于中位数，剪掉` : `#${k + 1}：一直不低于中位数，跑完`); }, 300 + k * 600));
      T(() => { hb.innerHTML = `剪掉 <b>${npr}</b> 个，少跑训练轮数 <b>${Math.round(saved / NSTEP / CUR.length * 100)}%</b>`; setNote('比例按模拟训练轮数计算。'); }, 300 + CUR.length * 600 + 200);
      return 300 + CUR.length * 600 + 900; }}
  ];

  mount(root, STEPS, reset);
})();
