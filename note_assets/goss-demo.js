(() => {
  'use strict';

  const root = document.getElementById('gsdemo');
  if (!root) return;
  const $ = s => root.querySelector(s);
  const stage = $('.stage'), thr = $('.thr'), grp = $('.grp'), note = $('.note'), math = $('.equation');

  // 示例数据：100 个样本的梯度（固定随机种子，假数据）
  const N = 100, NA = 20, NB = 10, W = (1 - NA/N) / (NB/N);
  let seed = 110; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const g = Array.from({length: N}, () => (rnd() < .5 ? -1 : 1) * -Math.log(1 - rnd()) * .3);
  const mag = g.map(Math.abs), mx = Math.max(...mag);
  const order = [...Array(N).keys()].sort((a,b) => mag[b] - mag[a]);
  const rank = []; order.forEach((i,r) => rank[i] = r);
  const topSet = new Set(order.slice(0, NA)), rest = order.slice(NA).slice();
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const sampled = rest.slice(0, NB), sSet = new Set(sampled);
  const sum = a => a.reduce((s,i) => s + g[i], 0), f2 = v => v.toFixed(2);
  const sumA = sum(order.slice(0, NA)), sumB = sum(sampled), sumR = sum(order.slice(NA));
  const total = sumA + sumR, est = sumA + W * sumB;

  const formulas = {
    gradient: 'g_i=\\frac{\\partial L(y_i,F_i)}{\\partial F_i}',
    retain: 'aN=0.2\\times 100=20',
    sample: '\\begin{gathered}bN=0.1\\times 100=10\\\\[6pt]p_{\\mathrm{sample}}=\\frac{10}{80}\\end{gathered}',
    weight: '\\frac{1-a}{b}=\\frac{1-0.2}{0.1}=8',
    estimate: '\\begin{aligned}' +
      '\\widetilde G&=\\sum_{i\\in A}g_i+\\frac{1-a}{b}\\sum_{i\\in B}g_i\\\\[6pt]' +
      '&\\approx ' + sumA.toFixed(3) + '+8\\times(' + sumB.toFixed(3) + ')\\\\[3pt]' +
      '&\\approx ' + f2(est) + '\\\\[6pt]' +
      'G&\\approx ' + f2(total) +
      '\\end{aligned}',
  };
  const formulaBlocks = Object.entries(formulas).map(([key, tex]) => {
    const element = document.createElement('div');
    element.hidden = true;
    element.textContent = '\\[' + tex + '\\]';
    math.append(element);
    return [key, element];
  });
  function setInfo(text, key) {
    note.textContent = text;
    for (const [id, block] of formulaBlocks) block.hidden = id !== key;
  }

  // 画布
  const position = index => (3 + index * 94 / N) + "%";
  const bars = g.map((_, i) => { const b = document.createElement('div'); b.className = 'bar';
    b.style.height = (mag[i] / mx * 160) + 'px'; stage.appendChild(b); return b; });
  thr.style.left = position(NA);
  const tag = text => {
    const badge = document.createElement('span');
    badge.className = 'tag';
    badge.textContent = text;
    $('.tags').append(badge);
    return badge;
  };
  const tA = tag('保留绝对梯度最大的 20 个'), tR = tag('其余 80 个随机抽 10 个');

  // 状态：0 原序 / 1 排序并保留 / 2 抽样完成
  function paint(lv) {
    bars.forEach((b,i) => {
      b.style.left = position(lv >= 1 ? rank[i] : i);
      let c = 'bar';
      if (lv >= 1 && topSet.has(i)) c += ' A';
      if (lv >= 2 && !topSet.has(i)) c += sSet.has(i) ? ' B' : ' x';
      b.className = c;
    });
    [thr, tA, tR].forEach(e => e.classList.toggle('show', lv >= 1));
    $('.axl').textContent = lv >= 1 ? '按 |g| 从大到小' : '样本原始顺序';
  }

  let timers = [], playTimer, cur = 0, playing = false;
  const T = (fn, ms) => timers.push(setTimeout(fn, ms));
  const reset = () => { timers.forEach(clearTimeout); timers = []; grp.classList.remove('show'); };

  const STEPS = [
    {t:'1. 由当前模型算导数', d:'用本轮开始时的模型原始分数 F 计算每条样本的梯度。柱高表示绝对梯度，这里按论文的采样思路演示。', run() {
      paint(0); setInfo(`${N} 个样本，每个一根柱子`, 'gradient');
      return 1000; }},
    {t:'2. 按 |g| 排序，保留大梯度', d:'按绝对梯度从大到小排，前 aN 个全部保留，权重不变。a 在 LightGBM 里叫 top_rate。', run() {
      paint(0); T(() => paint(1), 400);
      setInfo('a = top_rate = 0.2，保留前 20 个', 'retain');
      return 1400; }},
    {t:'3. 从剩下的里随机抽', d:'从剩下的 80 个小梯度样本里随机抽 bN 条。这里 b 是 other_rate，抽取数量按全体样本数 N 计算。', run() {
      paint(1);
      sampled.forEach((i,k) => T(() => { bars[i].classList.add('B'); }, 400 + k * 160));
      T(() => paint(2), 400 + NB * 160 + 200);
      setInfo('b = other_rate = 0.1，抽 10 个；没抽中的 70 个这一轮不用', 'sample');
      return 400 + NB * 160 + 600; }},
    {t:'4. 给抽中的小梯度补权重', d:'每条小梯度样本被抽中的概率是 1/8。将抽中的梯度和 Hessian 乘以 8，补偿抽样带来的统计量减少。', run() {
      paint(2); T(() => grp.classList.add('show'), 200);
      setInfo('补偿系数 = 80 / 10 = 8', 'weight');
      return 1000; }},
    {t:'5. 构建直方图、比较分裂', d:'用保留的 30 条样本汇总加权梯度和 Hessian，再计算分裂增益。这里用 A 表示大梯度组，B 表示抽中的小梯度组。单次抽样的估计会有波动。', run() {
      paint(2); grp.classList.add('show');
      setInfo(`用 30 个样本估计全部 100 个的梯度和：估计 ${f2(est)}，全量 ${f2(total)}`, 'estimate');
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
    $('.gs-title').textContent = STEPS[k].t;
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
