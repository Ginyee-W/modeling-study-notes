(() => {
  'use strict';

  const { mount, stepTimers } = window.NoteGuidedDemo;

  function initQuantile() {
    const root = document.getElementById('qsdemo');
    if (!root) return;
    const $ = selector => root.querySelector(selector);
    const svg = $('svg'), note = $('.note'), NS = 'http://www.w3.org/2000/svg';

    const setNote = text => { note.textContent = text; };

    // 示例数据（假）：24 个样本的特征值 x；logloss 下 h = p(1 − p)
    const N = 24, Q = 4;
    let seed = 23; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const XS = Array.from({length: N}, () => .3 + rnd() * 9.4).sort((a, b) => a - b);
    const hOf = c => XS.map(x => { const p = 1 / (1 + Math.exp(1.3 * (x - c))); return p * (1 - p); });
    const H1 = hOf(5.6), H2 = hOf(2.8);   // 第 1 棵树、第 2 棵树前的 h
    const mid = i => (XS[i] + XS[i + 1]) / 2;
    const eqCuts = () => Array.from({length: Q - 1}, (_, k) => (k + 1) * N / Q - 1);
    const wCuts = h => { const tot = h.reduce((s, v) => s + v, 0), c = []; let acc = 0;
      h.forEach((v, i) => { acc += v; while (c.length < Q - 1 && acc >= tot * (c.length + 1) / Q && i < N - 1) c.push(i); }); return c; };
    const shares = (h, cuts) => { const tot = h.reduce((s, v) => s + v, 0), b = [-1, ...cuts, N - 1];
      return b.slice(1).map((e, k) => { let s = 0; for (let i = b[k] + 1; i <= e; i++) s += h[i]; return s / tot; }); };
    const pc = v => Math.round(v * 100) + '%';

    // 画布
    const el = (tag, a, txt) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; svg.appendChild(e); return e; };
    const X = x => 40 + x / 10 * 600, YB = 206, YC = r => YB - r * 160;
    el('line', {class:'ax', x1:30, x2:650, y1:YB, y2:YB});
    [0, 2, 4, 6, 8, 10].forEach(v => el('text', {class:'tx', x:X(v), y:YB + 30, 'text-anchor':'middle'}, v));
    el('text', {class:'tx', x:650, y:YB + 44, 'text-anchor':'end'}, '特征 x');
    const exs = XS.slice(0, -1).map((_, i) => el('line', {class:'ex', x1:X(mid(i)), x2:X(mid(i)), y1:30, y2:YB}));
    const hbs = XS.map(x => el('rect', {class:'hb', x:X(x) - 5, width:10, y:YB - 140, height:140}));
    XS.forEach(x => el('circle', {class:'pt', cx:X(x), cy:YB + 12, r:4}));
    const cum = el('polyline', {class:'cum'});
    const gds = [1, 2, 3].map(k => [el('line', {class:'gd', x1:30, x2:650, y1:YC(k / Q), y2:YC(k / Q)}), el('text', {class:'gt', x:648, y:YC(k / Q) + 4}, pc(k / Q))]);
    const mkCuts = cls => Array.from({length: Q - 1}, () => el('line', {class:'cut ' + cls, x1:0, x2:0, y1:22, y2:YB}));
    const cE = mkCuts('e'), cW = mkCuts('w');
    const binLabels = $('.quantile-bin-labels');
    const tagE = el('text', {class:'tag', x:40, y:-6, fill:'currentColor'}, ''), tagW = el('text', {class:'tag', x:360, y:-6, fill:'var(--b)'}, '');

    function setH(h, on) { hbs.forEach((r, i) => r.style.transform = on ? `scaleY(${h[i] / .25})` : 'scaleY(0)'); }
    function setCum(h, on) {
      const tot = h.reduce((s, v) => s + v, 0); let acc = 0; const p = [`${X(0)},${YC(0)}`];
      XS.forEach((x, i) => { p.push(`${X(x)},${YC(acc / tot)}`); acc += h[i]; p.push(`${X(x)},${YC(acc / tot)}`); });
      p.push(`${X(10)},${YC(1)}`); cum.setAttribute('points', p.join(' ')); cum.classList.toggle('show', on);
      gds.flat().forEach(e => e.classList.toggle('show', on));
    }
    function setCuts(lines, cuts, on) {
      const xs = cuts.map(mid);
      lines.forEach((l, k) => { l.style.transform = `translateX(${X(xs[k])}px)`; l.classList.toggle('show', on); });
    }
    function showBins(values) {
      binLabels.replaceChildren(...values.map((value, index) => {
        const item = document.createElement('span');
        item.textContent = `箱 ${index + 1} · ${value}`;
        return item;
      }));
    }
    const binN = cuts => { const b = [-1, ...cuts, N - 1]; return b.slice(1).map((e, k) => (e - b[k]) + ' 个'); };

    const timers = stepTimers();
    const T = timers.run;
    function reset() {
      timers.clear();
      exs.forEach(l => l.classList.remove('show')); setH(H1, false); setCum(H1, false);
      setCuts(cE, eqCuts(), false); setCuts(cW, wCuts(H1), false);
      showBins([]);
      [tagE, tagW].forEach(t => t.classList.remove('show'));
    }
    const E = eqCuts(), W1 = wCuts(H1), W2 = wCuts(H2);

    const STEPS = [
      {t:'1. 精确贪心：扫描相邻不同取值的边界', d:'按特征值排序后，在相邻的不同取值间比较分裂。本例 24 个取值互不相同，数值内部有 23 个候选边界。', tex: "24-1=23", run() {
        exs.forEach((l, i) => T(() => l.classList.add('show'), 200 + i * 50));
        setNote(`候选切点 ${N - 1} 个`);
        return 200 + N * 50 + 400; }},
      {t:'2. 近似：用分位点缩小搜索范围', d:'先用等频分箱说明候选如何减少。24 个样本分成 4 箱，每箱 6 个样本，箱间有 3 个候选边界。', tex: "24/4=6,\\quad 4-1=3", run() {
        exs.forEach(l => l.classList.add('show'));
        T(() => exs.forEach(l => l.classList.remove('show')), 300);
        T(() => { setCuts(cE, E, true); showBins(binN(E)); }, 700);
        setNote('候选切点 23 个 → 3 个');
        return 1400; }},
      {t:'3. 问题：每个样本的分量不一样', d:'柱高是每个样本的二阶导 h。在未加权的二分类 logloss 中，预测概率 p 越接近 0.5，h 越大。本例中间的样本满足这个条件，所以等频箱的 Hessian 总量并不均匀。', tex: "h_i=p_i(1-p_i)", run() {
        setCuts(cE, E, true);
        showBins(binN(E));
        T(() => setH(H1, true), 300);
        T(() => showBins(shares(H1, E).map(v => 'h 占 ' + pc(v))), 1200);
        setNote('图中百分比是各箱的 Hessian 和占全部 Hessian 的比例。');
        return 1800; }},
      {t:'4. 加权分位点：按累计 Hessian 选边界', d:'橙线累计每个样本的 Hessian 权重。示例在累计比例达到 25%、50%、75% 时选附近的边界，各箱的实际比例可以不同。', tex: "r(z)=\\frac{\\sum_{x_i\\le z}h_i}{\\sum_i h_i}", run() {
        setH(H1, true); setCuts(cE, E, true);
        showBins(shares(H1, E).map(v => 'h 占 ' + pc(v)));
        T(() => { setCuts(cE, E, false); setCum(H1, true); showBins([]); }, 300);
        T(() => { setCuts(cW, W1, true); showBins(shares(H1, W1).map(v => 'h 占 ' + pc(v))); }, 1100);
        return 1900; }},
      {t:'5. approx 和 hist 的区别', d:'approx 在建树前按当轮 Hessian 选候选边界。hist 在训练前按用户提供的样本权重建箱，后续各轮沿用箱边界，并用当轮梯度和 Hessian 评估分裂。', tex: "", run() {
        setH(H1, true); setCuts(cE, E, true); setCuts(cW, W1, true);
        tagE.textContent = 'hist：切点固定（灰）'; tagW.textContent = 'approx：切点跟着 h 走（橙）';
        [tagE, tagW].forEach(t => t.classList.add('show'));
        setNote('第 1 棵树前');
        T(() => { setH(H2, true); setCuts(cW, W2, true); setNote('第 2 棵树前，approx 的候选边界随 Hessian 更新，hist 沿用原有边界。'); }, 1400);
        return 4000; }}
    ];
    mount(root, STEPS, reset);
  }

  function initSparsity() {
    const root = document.getElementById('sademo');
    if (!root) return;
    const $ = selector => root.querySelector(selector);
    const svg = $('svg'), note = $('.note'), NS = 'http://www.w3.org/2000/svg';

    const setNote = text => { note.textContent = text; };

    // 示例数据（假）：8 个有值的样本（已按 x 排好）+ 4 个缺失样本，各自的 g、h
    const XV = [1.2, 2.0, 2.8, 3.5, 4.6, 5.3, 6.1, 7.4], G = [-.5, -.4, -.6, -.3, .4, .5, .6, .3], H = [.25, .24, .25, .23, .24, .25, .22, .24];
    const MG = [-.4, -.5, -.3, -.45], MH = [.24, .25, .23, .24], LAM = 1, NV = XV.length, NM = MG.length, NK = NV - 1;
    const sum = a => a.reduce((s, v) => s + v, 0), sc = (g, h) => g * g / (h + LAM), f2 = v => v.toFixed(2);
    const GT = sum(G) + sum(MG), HT = sum(H) + sum(MH), gain = (gl, hl) => .5 * (sc(gl, hl) + sc(GT - gl, HT - hl) - sc(GT, HT));
    const DR = [], DL = [];   // DR：缺失放右；DL：缺失放左
    for (let k = 0; k < NK; k++) {
      const glR = sum(G.slice(0, k + 1)), hlR = sum(H.slice(0, k + 1)); DR.push({gl: glR, gr: GT - glR, g: gain(glR, hlR)});
      const grL = sum(G.slice(k + 1)), hrL = sum(H.slice(k + 1)); DL.push({gl: GT - grL, gr: grL, g: gain(GT - grL, HT - hrL)});
    }
    const best = [...DR.map((o, k) => ({d: 'R', k, g: o.g})), ...DL.map((o, k) => ({d: 'L', k, g: o.g}))].reduce((a, b) => b.g > a.g ? b : a);
    const thr = (XV[best.k] + XV[best.k + 1]) / 2;

    // 画布
    const el = (tag, a, txt, p = svg) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; p.appendChild(e); return e; };
    const X = x => 40 + x / 8 * 470, YP = 118, YB = 238, GS = 80 / Math.max(...DL.map(o => o.g), ...DR.map(o => o.g));
    el('line', {class:'ax', x1:76, x2:520, y1:YP, y2:YP});
    el('text', {class:'lg', x:0, y:YP - 12}, '上：梯度 g');
    el('text', {class:'lg', x:0, y:YP + 18}, '下：特征 x');
    el('text', {class:'tx', x:520, y:YP + 36, 'text-anchor':'end'}, '有值的 8 个样本，按 x 从小到大排');
    const gvs = [], pts = XV.map((x, i) => { gvs.push(el('text', {class:'gv', x:X(x), y:YP - 12, 'text-anchor':'middle'}, (G[i] > 0 ? '+' : '') + G[i]));
      el('text', {class:'tx', x:X(x), y:YP + 18, 'text-anchor':'middle'}, x); return el('circle', {class:'pt', cx:X(x), cy:YP, r:6}); });
    el('rect', {class:'mbox', x:534, y:YP - 30, width:140, height:60, rx:10});
    el('text', {class:'mq', x:604, y:YP - 38}, `缺失 ${NM} 个`);
    const mpts = MG.map((g, i) => { gvs.push(el('text', {class:'gv', x:556 + i * 32, y:YP - 12, 'text-anchor':'middle'}, g));
      el('text', {class:'tx', x:556 + i * 32, y:YP + 18, 'text-anchor':'middle'}, '?'); return el('circle', {class:'pt', cx:556 + i * 32, cy:YP, r:6}); });
    const bd = el('line', {class:'bd', x1:0, x2:0, y1:YP - 34, y2:YP + 24});
    el('line', {class:'ax', x1:30, x2:520, y1:YB, y2:YB});
    const MX = k => X((XV[k] + XV[k + 1]) / 2);
    const bars = Array.from({length: NK}, (_, k) => {
      const mk = (cls, dx, o) => { const h = Math.abs(o.g) * GS;
        const b = el('rect', {class:'gb ' + cls + (o.g < 0 ? ' negative' : ''), x:MX(k) + dx - 6, width:12, y:o.g < 0 ? YB : YB - h, height:h});
        const t = el('text', {class:'gl', x:MX(k) + dx, y:o.g < 0 ? YB + h + 12 : YB - h - (cls === 'l' ? 6 : 18)}, f2(o.g)); return [b, t]; };
      return {r: mk('r', -7, DR[k]), l: mk('l', 7, DL[k])}; });
    const legG = el('g', {class:'tree'});
    el('rect', {x:540, y:YB - 54, width:10, height:10, fill:'color-mix(in srgb,currentColor 35%,transparent)'}, null, legG);
    el('text', {class:'lg', x:556, y:YB - 45}, '缺失放右', legG);
    el('rect', {x:540, y:YB - 34, width:10, height:10, fill:'var(--c)'}, null, legG);
    el('text', {class:'lg', x:556, y:YB - 25}, '缺失放左', legG);
    el('text', {class:'tx', x:540, y:YB - 64}, '分裂增益', legG);

    // 第 5 步：树节点和默认方向
    const tree = el('g', {class:'tree'});
    el('rect', {class:'nd', x:250, y:-2, width:170, height:28, rx:8}, null, tree);
    el('text', {class:'ndt', x:335, y:17}, `x < ${f2(thr)} ?`, tree);
    el('path', {class:best.d === 'L' ? 'eg def' : 'eg', d:'M300,26 C300,48 230,44 230,62'}, null, tree);
    el('path', {class:best.d === 'R' ? 'eg def' : 'eg', d:'M370,26 C370,48 440,44 440,62'}, null, tree);
    el('text', {class:'tx', x:212, y:48, style:'opacity:.85'}, best.d === 'L' ? '是 / 缺失' : '是', tree);
    el('text', {class:'tx', x:446, y:48, style:'opacity:.85'}, best.d === 'R' ? '否 / 缺失' : '否', tree);
    el('rect', {class:'nd', x:190, y:62, width:80, height:22, rx:6}, null, tree); el('text', {class:'ndt', x:230, y:77}, '左子节点', tree);
    el('rect', {class:'nd', x:400, y:62, width:80, height:22, rx:6}, null, tree); el('text', {class:'ndt', x:440, y:77}, '右子节点', tree);
    const np = el('circle', {class:'np', cx:0, cy:0, r:6}, null, tree);
    const npT = el('text', {class:'tx', x:470, y:12, style:'opacity:.85'}, '新样本 x = ?', tree);

    const colorBy = (k, mDir) => { pts.forEach((p, i) => p.setAttribute('class', 'pt ' + (k < 0 ? '' : i <= k ? 'L' : 'R')));
      mpts.forEach(p => p.setAttribute('class', 'pt ' + (mDir || ''))); };
    const moveBd = k => { bd.style.transform = `translateX(${MX(k)}px)`; bd.classList.add('show'); };
    const showBar = (b, on, cls) => { b[0].style.transform = on ? 'scaleY(1)' : 'scaleY(0)'; b[1].classList.toggle('show', on); if (cls != null) b[0].classList.toggle('best', cls); };

    const timers = stepTimers();
    const T = timers.run;
    function reset() {
      timers.clear(); colorBy(-1); bd.classList.remove('show');
      bars.forEach(o => { showBar(o.r, false, false); showBar(o.l, false, false); });
      [tree, legG].forEach(e => e.classList.remove('show')); gvs.forEach(t => t.classList.remove('hide'));
      np.style.transform = 'translate(470px,-2px)'; npT.classList.remove('hide');
    }
    const ms = 650;

    const STEPS = [
      {t:'1. 数据里有缺失值', d:'这个节点有 12 个样本：8 个有 x 的值，4 个 x 缺失。数字是每个样本的梯度 g。对树模型，稀疏矩阵未存储的位置也走缺失路径。显式存储的零默认仍是有效值。', tex: "8+4=12", run() {
        setNote(`有值 ${NV} 个，缺失 ${NM} 个`);
        return 1000; }},
      {t:'2. 只扫有值的样本', d:'动画比较 8 个有值样本之间的 7 个内部边界。扫描只访问有值项，缺失项的梯度和 Hessian 仍在父节点合计中。', tex: "8-1=7", run() {
        for (let k = 0; k < NK; k++) T(() => { moveBd(k); colorBy(k); }, 200 + k * 380);
        T(() => { bd.classList.remove('show'); colorBy(-1); }, 200 + NK * 380 + 200);
        setNote(`本例展示 ${NK} 个内部切点。`);
        return 200 + NK * 380 + 500; }},
      {t:'3. 方向一：缺失全部放右边', d:'从左往右扫。左侧只累加有值样本的梯度与 Hessian。用父节点总量减去左侧，右侧统计就包含了全部缺失项。', tex: "\\begin{gathered}G_R=G-G_L\\\\[6pt]H_R=H-H_L\\end{gathered}", run() {
        legG.classList.add('show'); colorBy(-1, 'R');
        for (let k = 0; k < NK; k++) T(() => { moveBd(k); colorBy(k, 'R'); showBar(bars[k].r, true);
          setNote(`切在 ${f2((XV[k] + XV[k + 1]) / 2)}：G_L = ${f2(DR[k].gl)}，G_R = ${f2(DR[k].gr)}，增益 ${f2(DR[k].g)}`); }, 200 + k * ms);
        return 200 + NK * ms + 400; }},
      {t:'4. 方向二：缺失全部放左边', d:'反向扫描累加右侧的有值样本，再用父节点总量减得到左侧。每个内部边界都可以比较两种缺失方向。', tex: "\\begin{gathered}G_L=G-G_R\\\\[6pt]H_L=H-H_R\\end{gathered}", run() {
        legG.classList.add('show'); bars.forEach(o => showBar(o.r, true)); colorBy(-1, 'L');
        for (let j = 0; j < NK; j++) { const k = NK - 1 - j; T(() => { moveBd(k); colorBy(k, 'L'); showBar(bars[k].l, true);
          setNote(`切在 ${f2((XV[k] + XV[k + 1]) / 2)}：G_R = ${f2(DL[k].gr)}，G_L = ${f2(DL[k].gl)}，增益 ${f2(DL[k].g)}`); }, 200 + j * ms); }
        return 200 + NK * ms + 400; }},
      {t:'5. 选增益最大的，记住缺失走哪边', d:'本例在内部候选中选取增益最大的阈值和缺失方向。节点保存两者，预测时遇到缺失就走该节点的默认分支。', tex: "\\mathrm{Gain}^{*}=\\max_{t,d}\\mathrm{Gain}(t,d)", run() {
        legG.classList.add('show'); bars.forEach((o, k) => { showBar(o.r, true, best.d === 'R' && best.k === k); showBar(o.l, true, best.d === 'L' && best.k === k); });
        moveBd(best.k); colorBy(best.k, best.d);
        gvs.forEach(t => t.classList.add('hide'));
        T(() => tree.classList.add('show'), 400);
        const side = best.d === 'L' ? '左' : '右';
        const result = `最佳切分为 x < ${f2(thr)}，增益 ${f2(best.g)}，缺失默认走${side}。`;
        setNote(result);
        T(() => {
          np.style.transform = best.d === 'L' ? 'translate(202px,73px)' : 'translate(412px,73px)';
          npT.classList.add('hide');
          setNote(result + '缺失的新样本进入' + side + '子节点。');
        }, 1600);
        return 2800; }}
    ];
    mount(root, STEPS, reset);
  }

  initQuantile();
  initSparsity();
})();
