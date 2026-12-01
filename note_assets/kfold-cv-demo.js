(() => {
  'use strict';

  const root = document.getElementById('cvdemo');
  if (!root) return;
  const $ = s => root.querySelector(s);
  const stage = $('.stage'), note = $('.note'), math = $('.equation');
  const formulas = [...math.querySelectorAll('[data-cv-formula]')];
  const setNote = text => { note.textContent = text; };
  function setInfo(text, key) {
    setNote(text);
    math.hidden = !key;
    formulas.forEach(formula => { formula.hidden = formula.dataset.cvFormula !== key; });
  }

  // 示例数据：5 折验证 AUC（假数据）
  const S = [.712,.698,.725,.705,.718], TEST = .709;
  const mean = S.reduce((a,b) => a + b, 0) / S.length;
  const sd = Math.sqrt(S.reduce((a,b) => a + (b - mean) ** 2, 0) / (S.length - 1));
  const f3 = v => v.toFixed(3);

  // 画布：表头 + 开发集/测试集一行 + 5 折各一行
  const div = (cls, txt, p = stage) => { const d = document.createElement('div'); d.className = cls; if (txt != null) d.textContent = txt; p.appendChild(d); return d; };
  const row = () => div('g');
  const hd = row(); div('hd', '', hd); for (let i = 1; i <= 5; i++) div('hd', `第 ${i} 份`, hd);
  div('hd', '', hd); div('hd', '测试集', hd); div('hd', '验证得分', hd);
  const top = row(); const topL = div('rl', '全部数据', top);
  const topC = [1,2,3,4,5].map(() => div('c', '', top)); div('', '', top);
  const topT = div('c te', '测试集', top); div('', '', top);
  const rows = [1,2,3,4,5].map(k => {
    const r = row(), lab = div('rl', `第 ${k} 折`, r);
    const cells = [1,2,3,4,5].map(() => div('c hide', '', r)); div('', '', r); div('', '', r);
    const res = div('res', '', r);
    res.innerHTML = `模型 ${k} → <b>s${k} = ${f3(S[k-1])}</b><div class="sb"></div>`;
    return {lab, cells, res, bar: res.querySelector('.sb')};
  });
  const mn = div('mean', '');

  let timers = [], playTimer, cur = 0, playing = false;
  const T = (fn, ms) => timers.push(setTimeout(fn, ms));
  function reset() {
    timers.forEach(clearTimeout); timers = [];
    topL.textContent = '全部数据';
    topC.forEach(c => { c.className = 'c'; c.textContent = ''; });
    topT.className = 'c te'; topT.textContent = '测试集';
    rows.forEach(o => { o.cells.forEach(c => { c.className = 'c hide'; c.textContent = ''; });
      o.res.classList.remove('show'); o.bar.style.width = 0; o.lab.style.opacity = ''; });
    mn.classList.remove('show');
  }
  const showFold = (o, k) => {
    o.cells.forEach((c, i) => { c.className = 'c ' + (i === k ? 'va' : 'tr'); c.textContent = i === k ? '验证' : '训练'; });
    o.res.classList.add('show'); o.bar.style.width = ((S[k] - .68) / .05 * 100) + '%';
  };
  const devTop = () => { topL.textContent = '开发集'; topC.forEach((c,i) => { c.className = 'c dev'; c.textContent = `F${i+1}`; }); };

  const STEPS = [
    {t:'1. 先留独立测试集', d:'先切出一块测试集，锁起来只做最终评估。剩下的叫开发集，交叉验证和选型都在里面做。', run() {
      setInfo('测试集留到选型、早停和阈值都确定之后再使用', 'holdout');
      T(() => { topL.textContent = '开发集'; topC.forEach(c => c.className = 'c dev'); }, 500);
      return 1200; }},
    {t:'2. 确定划分规则', d:'普通五折把开发集分成 5 份，互不重叠、大小接近。划分时按任务考虑类别比例或客户分组。时序任务的滚动验证见下方划分方式。', run() {
      topL.textContent = '开发集'; topC.forEach(c => c.className = 'c dev');
      topC.forEach((c,i) => T(() => c.textContent = `F${i+1}`, 300 + i * 250));
      setInfo('分层尽量保持各份坏率接近，分组把同一客户留在同一份。', 'split');
      return 1800; }},
    {t:'3. 逐折独立拟合', d:'每折用 4 份训练、1 份验证。预处理和模型都在各训练折内从头拟合。图中的 AUC 为演示值。', run() {
      devTop();
      setInfo('', 'fold');
      rows.forEach((o,k) => T(() => {
        rows.forEach((p,q) => p.lab.style.opacity = q === k ? 1 : '');
        showFold(o, k); setNote(`第 ${k+1} 折：用 ${[1,2,3,4,5].filter(x => x !== k+1).map(x => 'F' + x).join('、')} 从头训练，只在 F${k+1} 上打分`);
      }, k * 900));
      T(() => { rows.forEach(p => p.lab.style.opacity = ''); setNote('5 个模型，5 个验证得分'); }, 4500);
      return 4700; }},
    {t:'4. 汇总结果', d:'同一个样本：训练 4 次，验证 1 次。记下每折得分，再看均值和波动；也可以按样本原位置收集折外预测。', run() {
      devTop(); rows.forEach((o,k) => showFold(o, k));
      setInfo('看 F3 这一列，每条样本训练 4 次，验证 1 次');
      T(() => rows.forEach(o => o.cells.forEach((c,i) => { if (i !== 2) c.classList.add('dim'); else c.classList.add('hl'); })), 200);
      T(() => {
        rows.forEach(o => o.cells.forEach(c => c.classList.remove('dim','hl')));
        mn.textContent = `均值 ${f3(mean)}　折间标准差 ${f3(sd)}`; mn.classList.add('show');
        setInfo(`均值 ${f3(mean)}，折间样本标准差 ${f3(sd)}`, 'summary');
      }, 2200);
      return 2600; }},
    {t:'5. 选型与最终训练', d:'方案定下后，用整个开发集训练要部署的模型。最后才打开测试集，报告一次结果。', run() {
      devTop(); rows.forEach((o,k) => showFold(o, k)); mn.textContent = `均值 ${f3(mean)}　折间标准差 ${f3(sd)}`; mn.classList.add('show');
      T(() => rows.forEach(o => { o.cells.forEach(c => c.classList.add('dim')); o.res.classList.remove('show'); }), 200);
      T(() => { topL.textContent = '最终模型'; topC.forEach(c => { c.className = 'c tr'; c.textContent = '训练'; }); }, 700);
      setInfo('整个开发集一起训练', 'refit');
      T(() => { topT.className = 'c te on'; topT.textContent = f3(TEST);
        setInfo(`测试集得分 ${f3(TEST)}，只报告这一次`, 'test'); }, 1700);
      return 2200; }}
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
    $('.cv-title').textContent = STEPS[k].t;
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
