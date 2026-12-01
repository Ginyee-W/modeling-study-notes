(() => {
  'use strict';

  const root = document.getElementById('skdemo');
  if (!root) return;
  const $ = s => root.querySelector(s);
  const dg = $('.dg'), svg = dg.querySelector('svg'), table = $('table'), note = $('.note');

  const formulas = [...root.querySelectorAll('[data-sk-formula]')];
  const setNote = text => { note.textContent = text; };
  function showFormula(key) {
    formulas.forEach(formula => { formula.hidden = formula.dataset.skFormula !== key; });
  }

  // 示例数据：9 个样本、3 折、4 个基模型的折外概率（假数据）
  const M = ['LR','RF','XGB','LGBM'], MN = ['逻辑回归','随机森林','XGBoost','LightGBM'];
  const Y = [1,0,0,1,0,1,0,0,1], F = [1,1,1,2,2,2,3,3,3];
  const P = [[.71,.64,.78,.75],[.22,.30,.18,.20],[.35,.41,.29,.33],[.58,.66,.72,.69],[.27,.19,.24,.22],
             [.49,.57,.63,.66],[.31,.38,.26,.28],[.44,.36,.40,.35],[.66,.59,.81,.77]];
  const W0 = -3.2, W = [1.0,1.2,2.0,2.2], NEW = [.62,.55,.71,.68];
  const pf = 1 / (1 + Math.exp(-(W0 + W.reduce((s,w,k) => s + w*NEW[k], 0))));

  // 两层结构图
  const metaY = 96;
  const layer = (text, y) => {
    const label = document.createElement('div');
    label.className = 'ly';
    label.textContent = text;
    label.style.top = y + 'px';
    dg.append(label);
    return label;
  };
  const firstLayer = layer('第一层', 20);
  layer('第二层', 108);
  const pill = (title, detail, className) => {
    const node = document.createElement('div');
    node.className = className;
    node.innerHTML = `<b>${title}</b><span>${detail}</span>`;
    dg.append(node);
    return node;
  };
  const base = MN.map(name => pill(name, '基模型', 'pl base'));
  const meta = pill('逻辑回归', '元模型', 'pl');
  meta.style.top = metaY + 'px';
  const edges = base.map(() => {
    const background = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const foreground = background.cloneNode();
    foreground.setAttribute('class', 'g');
    foreground.setAttribute('pathLength', '1');
    svg.append(background, foreground);
    return {background, foreground};
  });
  new ResizeObserver(([entry]) => {
    const width = entry.contentRect.width;
    const compact = width <= 532;
    const baseY = compact ? 22 : 8;
    const metaX = width * 0.5;
    firstLayer.style.top = compact ? '0px' : '20px';
    meta.style.left = metaX + 'px';
    const fractions = compact ? [0.125, 0.375, 0.625, 0.875] : [0.22, 0.41, 0.60, 0.79];
    base.forEach((node, index) => {
      const x = width * fractions[index];
      node.style.left = x + 'px';
      node.style.top = baseY + 'px';
      const start = baseY + 44;
      const path = `M${x},${start} C${x},${start + 20} ${metaX},${metaY - 22} ${metaX},${metaY}`;
      edges[index].background.setAttribute('d', path);
      edges[index].foreground.setAttribute('d', path);
    });
  }).observe(dg);

  // 表格
  $('thead').innerHTML = '<tr><th>样本</th><th>折</th>' + M.map(m => `<th>${m}</th>`).join('') + '<th>y</th></tr>';
  const rows = [], cells = [];
  Y.forEach((y,i) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>S${i+1}</td><td class="fd">${F[i]}</td>` + M.map(() => '<td></td>').join('') + `<td>${y}</td>`;
    $('tbody').appendChild(tr); rows.push(tr); cells.push([...tr.children].slice(2, 6));
  });
  const nw = document.createElement('tr'); nw.className = 'nw';
  nw.innerHTML = '<td>新样本</td><td class="fd">—</td>' + M.map(() => '<td></td>').join('') + '<td class="fin"></td>';
  $('tfoot').appendChild(nw);
  const nc = [...nw.children].slice(2, 6), fin = nw.children[6];
  const pending = document.createElement('span');
  pending.textContent = '?';
  const prediction = document.createElement('span');
  prediction.textContent = '\\(\\hat{p}\\) = ' + pf.toFixed(2);
  fin.append(pending, prediction);
  const ths = [...$('thead').querySelectorAll('th')];

  let timers = [], playTimer, cur = 0, playing = false;
  const T = (fn, ms) => timers.push(setTimeout(fn, ms));
  const put = (td, v, flash = true) => { td.textContent = v.toFixed(2); td.classList.remove('e');
    if (flash) { td.classList.add('new'); T(() => td.classList.remove('new'), 500); } };
  const allCells = () => cells.forEach((r,i) => r.forEach((td,k) => put(td, P[i][k], false)));
  const rowCls = fn => rows.forEach((r,i) => { r.classList.remove('tr','pr'); const c = fn(i); if (c) r.classList.add(c); });
  function reset() {
    timers.forEach(clearTimeout); timers = [];
    table.classList.remove('dim'); rowCls(() => '');
    cells.flat().concat(nc).forEach(td => { td.textContent = '·'; td.classList.add('e'); td.classList.remove('new'); });
    ths.forEach(t => t.classList.remove('ft','tg'));
    base.forEach(b => { b.classList.remove('on'); b.querySelector('span').textContent = '基模型'; });
    meta.classList.remove('mo'); edges.forEach(({foreground}) => foreground.classList.remove('on'));
    nw.classList.add('hide');
    pending.hidden = false;
    prediction.hidden = true;
  }

  const STEPS = [
    {t:'1. 两层结构', d:'第一层几个基模型各自给出坏样本概率；第二层用一个逻辑回归（元模型）把这些概率组合成最终预测。回归任务流程一样，换成预测值。', run() {
      table.classList.add('dim');
      base.forEach((b,k) => T(() => b.classList.add('on'), k * 200));
      T(() => edges.forEach(({foreground}) => foreground.classList.add('on')), 900);
      T(() => meta.classList.add('mo'), 1500);
      setNote('最终预测 = 元模型（各基模型的预测）');
      return 1800; }},
    {t:'2. 同一套分折', d:'样本分成 3 折。所有基模型都用这同一套分折，二层特征才能一一对上。', run() {
      [1,2,3].forEach((f,j) => T(() => rowCls(i => F[i] === f ? 'pr' : ''), j * 600));
      T(() => rowCls(() => ''), 1800);
      setNote('示例共有 9 个样本，每折 3 个。');
      return 2000; }},
    {t:'3. 折外训练与预测', d:'每个基模型逐折训练：蓝色行用来训练，橙色行只做预测。预测值放回原样本的位置。', run() {
      setNote('');
      let t = 0;
      M.forEach((m,k) => [1,2,3].forEach(f => {
        T(() => {
          base.forEach((b,q) => b.classList.toggle('on', q === k));
          rowCls(i => F[i] === f ? 'pr' : 'tr');
          rows.forEach((_,i) => { if (F[i] === f) put(cells[i][k], P[i][k]); });
          const tr = [1,2,3].filter(x => x !== f);
          setNote(`${m}：用第 ${tr[0]}、${tr[1]} 折训练，只预测第 ${f} 折`);
        }, t); t += 650;
      }));
      T(() => { rowCls(() => ''); base.forEach(b => b.classList.remove('on')); setNote('4 列折外预测都填满了'); }, t);
      return t + 300; }},
    {t:'4. 拼成二层训练表', d:'每个样本一行，每个基模型的折外预测一列。预测当特征，原标签 y 当目标，拟合元模型。二分类只用正类概率，因为两类概率加起来是 1。', run() {
      allCells();
      ths.slice(2, 6).forEach(t => t.classList.add('ft')); ths[6].classList.add('tg');
      T(() => edges.forEach(({foreground}) => foreground.classList.add('on')), 300);
      T(() => meta.classList.add('mo'), 900);
      setNote(`蓝色列是特征，橙色列是标签。下面用演示系数 w₀ = ${W0}，w = (${W.join(', ')}) 计算。`);
      return 1200; }},
    {t:'5. 重训第一层并推理', d:'在完整开发集上重训每个基模型。新样本先过各基模型，特征顺序和尺度保持不变，再送入已拟合的元模型。', run() {
      allCells(); rowCls(() => 'tr');
      base.forEach(b => { b.classList.add('on'); b.querySelector('span').textContent = '全量重训'; });
      setNote('全部 9 个样本一起重训基模型');
      T(() => { nw.classList.remove('hide'); setNote('新样本 → 4 个基模型'); }, 900);
      NEW.forEach((v,k) => T(() => put(nc[k], v), 1300 + k * 450));
      T(() => {
        edges.forEach(({foreground}) => foreground.classList.add('on')); meta.classList.add('mo');
        pending.hidden = true;
        prediction.hidden = false;
        setNote('4 个预测 → 元模型 → 最终概率');
        showFormula('prediction');
      }, 1300 + 4 * 450 + 200);
      return 3500; }}
  ];

  const dots = $('.dots');
  STEPS.forEach((step, k) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'dot';
    button.setAttribute('aria-label', step.t);
    button.onclick = () => selectStep(k);
    dots.append(button);
  });
  const playBtn = $('[data-k=play]');
  const setPlay = p => { playing = p; playBtn.textContent = p ? '❚❚ 暂停' : '▶ 播放'; if (!p) clearTimeout(playTimer); };
  function go(k) {
    clearTimeout(playTimer); reset(); cur = k;
    [...dots.children].forEach((button, i) => {
      button.classList.toggle('on', i <= k);
      if (i === k) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    $('.sk-title').textContent = STEPS[k].t; $('.desc').textContent = STEPS[k].d;
    showFormula(['layers', 'folds', 'oof', 'meta', 'refit'][k]);
    const dur = STEPS[k].run();
    if (playing) playTimer = setTimeout(() => k < STEPS.length - 1 ? go(k + 1) : setPlay(false), dur + 1800);
  }
  function selectStep(k) {
    setPlay(false);
    go(k);
  }

  $('[data-k=prev]').onclick = () => selectStep(Math.max(0, cur - 1));
  $('[data-k=next]').onclick = () => selectStep(Math.min(STEPS.length - 1, cur + 1));
  playBtn.onclick = () => {
    if (playing) return setPlay(false);
    setPlay(true); go(cur === STEPS.length - 1 ? 0 : cur);
  };
  setPlay(playing); go(0);
})();
