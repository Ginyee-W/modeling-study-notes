(() => {
  'use strict';

  const { mount, stepTimers } = window.NoteGuidedDemo;

  function initBF() {
    const root = document.getElementById('bfdemo');
    if (!root) return;
    const $ = selector => root.querySelector(selector);
    const stage = $('.stage'), note = $('.note');

    const setNote = text => { note.textContent = text; };

    // 参数与示例数据（假）：100 个样本，约 15% 是坏样本；10 棵树，每棵抽 80%
    const N = 100, FRAC = .8, NT = 10;
    let seed = 3; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const BAD = Array.from({length: N}, () => rnd() < .15);
    const draw = (idx, k) => { const a = idx.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return new Set(a.slice(0, k)); };
    const ALL = [...Array(N).keys()], SUBS = Array.from({length: NT}, () => draw(ALL, Math.floor(FRAC * N)));
    const BI = ALL.filter(i => BAD[i]), GI = ALL.filter(i => !BAD[i]);
    const BAL = new Set([...BI, ...draw(GI, Math.floor(GI.length * .5))]);
    const pc = v => Math.round(v * 100) + '%';

    // 画布：10 × 10 的样本点 + 树的标签
    const dots = ALL.map(i => { const d = document.createElement('div'); d.className = 'sd ' + (BAD[i] ? 'b' : 'g');
      d.style.setProperty('--column', i % 10);
      d.style.top = (28 + Math.floor(i / 10) * 21) + 'px';
      stage.appendChild(d); return d; });
    const tcs = Array.from({length: NT}, (_, t) => { const c = document.createElement('div'); c.className = 'tc'; c.textContent = 'T' + (t + 1); $('.trees').appendChild(c); return c; });
    function use(set, t) {
      dots.forEach((d, i) => { d.classList.toggle('off', !set.has(i)); d.style.opacity = ''; d.textContent = ''; });
      const nb = [...set].filter(i => BAD[i]).length;
      $('.nu').textContent = set.size; $('.nn').textContent = N - set.size; $('.br').textContent = pc(nb / set.size);
      tcs.forEach((c, k) => { c.classList.toggle('on', k === t); c.classList.toggle('done', t >= 0 && k < t); });
    }
    const pv = t => $('.pv').textContent = t;

    const timers = stepTimers();
    const T = timers.run;
    const reset = () => { timers.clear(); use(new Set(ALL), -1); };

    const STEPS = [
      {t:'1. 默认：每棵树都用全部样本', d:'bagging_fraction 默认是 1.0，也就是不抽样。GBDT 每一轮新加一棵树，每棵树都看全部 100 个样本。', tex: "", run() {
        pv('bagging_fraction = 1.0');
        tcs.forEach((c, t) => T(() => use(new Set(ALL), t), 200 + t * 120));
        setNote('10 棵树，每棵都用 100 个样本');
        return 200 + NT * 120 + 400; }},
      {t:'2. 设成 0.8：每棵树只随机抽 80%', d:'演示固定每轮刷新样本并从 100 行中不放回抽取 80 行。实际训练的入样数可随轮次波动。', tex: "0.8\\times100=80", run() {
        pv('0.8 · 每轮刷新'); use(new Set(ALL), 0);
        T(() => use(SUBS[0], 0), 500);
        setNote('T1 用 80 个，没用 20 个');
        return 1300; }},
      {t:'3. 下一棵树，换一批', d:'本演示每轮重新抽 80 行。相邻两轮的样本可以重叠，灰点表示该轮未入样的行。', tex: "", run() {
        pv('0.8 · 每轮刷新');
        [0, 1, 2, 3].forEach(t => T(() => { use(SUBS[t], t);
          const same = t ? [...SUBS[t]].filter(i => SUBS[t - 1].has(i)).length : 0;
          setNote(t ? `T${t + 1}：和 T${t} 重合 ${same} 个，有 ${80 - same} 个是新换进来的` : 'T1：随机抽了 80 个'); }, 200 + t * 1200));
        return 200 + 4 * 1200 + 300; }},
      {t:'4. 为什么有用：每棵树看到的数据不一样', d:'每轮部分样本参与建树，可能减少模型对固定训练样本的依赖。点越深，表示该行被 10 棵树使用的次数越多。', tex: "\\mathbb E[C]=10\\times0.8=8", run() {
        pv('0.8 · 每轮刷新'); use(SUBS[0], 0);
        $('.br').textContent = '随轮次变化';
        const cnt = ALL.map(i => SUBS.filter(s => s.has(i)).length), mn = Math.min(...cnt), mx = Math.max(...cnt);
        tcs.forEach((c, t) => T(() => c.classList.add('done'), 150 + t * 80));
        T(() => dots.forEach((d, i) => { d.style.opacity = .15 + .85 * cnt[i] / NT; d.classList.remove('off'); }), 1000);
        setNote(`10 棵树中，样本平均入选 8 次。入选最少的样本被用 ${mn} 次，最多的被用 ${mx} 次。`);
        return 1800; }},
      {t:'5. 两个要注意的地方', d:'普通行采样要求采样率小于 1 且频率大于 0。二分类也可以按类别分别采样。这里坏样本全留，好样本抽一半，采样后的坏样本占比随之上升。', tex: "", run() {
        pv('pos = 1.0，neg = 0.5'); use(new Set(ALL), -1);
        T(() => use(BAL, -1), 500);
        setNote(`坏样本全留，好样本抽一半：坏样本占比 ${pc(BI.length / N)} → ${pc(BI.length / BAL.size)}`);
        return 1400; }}
    ];
    mount(root, STEPS, reset);
  }

  function initBQ() {
    const root = document.getElementById('bqdemo');
    if (!root) return;
    const $ = selector => root.querySelector(selector);
    const stage = $('.stage'), note = $('.note');

    const setNote = text => { note.textContent = text; };

    // 参数与示例数据（假）：40 个样本，bagging_fraction = 0.8，共 12 轮
    const N = 40, KEEP = 32, NT = 12;
    let seed = 17; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const SUBS = Array.from({length: NT}, () => { const a = [...Array(N).keys()]; for (let i = N - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return new Set(a.slice(0, KEEP)); });
    const ALL = new Set([...Array(N).keys()]);

    // 画布：样本条 + 12 棵树 + “重新抽样”标记
    const mk = (cls, html) => { const d = document.createElement('div'); d.className = cls; if (html != null) d.innerHTML = html; stage.appendChild(d); return d; };
    const sds = [...Array(N).keys()].map(i => { const d = mk('sd'); d.style.left = (30 + (i % 20) * 31) + 'px'; d.style.top = (44 + Math.floor(i / 20) * 26) + 'px'; return d; });
    const TX = t => 20 + t * 54;
    const trs = Array.from({length: NT}, (_, t) => { const d = mk('tr', `<b>T${t + 1}</b><span></span>`); d.style.left = TX(t) + 'px'; return d; });
    const rss = trs.map((_, t) => { const a = mk('rs'), b = mk('rst', '重新抽'); a.style.left = (TX(t) + 16) + 'px'; b.style.left = (TX(t) + 22) + 'px'; return [a, b]; });
    const fqb = [...root.querySelectorAll('.fq button')];

    const grp = (t, k) => k ? Math.floor(t / k) : -1;
    const setOf = (t, k) => k ? SUBS[grp(t, k)] : ALL;
    const strip = set => sds.forEach((d, i) => d.classList.toggle('off', !set.has(i)));
    function paintTree(t, k, on) {
      const d = trs[t], g = grp(t, k);
      d.className = 'tr' + (on ? ' show' : '') + (k ? ' s' + (g % 2) : ' all');
      d.lastChild.textContent = k ? '第 ' + (g + 1) + ' 批' : '全部';
      const r = k && t % k === 0; rss[t].forEach(e => e.classList.toggle('show', on && !!r));
    }
    const timers = stepTimers();
    const T = timers.run;
    function reset() { timers.clear(); strip(ALL); trs.forEach((_, t) => paintTree(t, 0, false)); fqb.forEach(b => { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); }); }
    function runFreq(k, ms = 420) {
      fqb.forEach(b => {
        const selected = Number(b.dataset.f) === k;
        b.classList.toggle('on', selected);
        b.setAttribute('aria-pressed', String(selected));
      });
      trs.forEach((_, t) => paintTree(t, k, false));
      for (let t = 0; t < NT; t++) T(() => { trs.forEach(d => d.classList.remove('cur')); paintTree(t, k, true); trs[t].classList.add('cur'); strip(setOf(t, k));
        setNote(k ? `T${t + 1}：用第 ${grp(t, k) + 1} 批样本${t % k === 0 ? '（这一轮重新抽样）' : '（沿用上一批）'}` : `T${t + 1}：用全部 40 个样本`); }, 200 + t * ms);
      T(() => { trs.forEach(d => d.classList.remove('cur')); setNote(k ? `12 棵树一共抽了 ${Math.ceil(NT / k)} 次样本` : '12 棵树都用全部样本，一次也没抽'); }, 200 + NT * ms + 200);
      return 200 + NT * ms + 400;
    }

    let trialFrequency = 1;
    const STEPS = [
      {t:'1. bagging_freq = 0：不抽样', d:'bagging_freq 是“隔几轮重新抽一次样本”。默认是 0，普通 bagging 关闭。即使行采样率设为 0.8，这 12 轮也都使用全部 40 个样本。', tex: "", run() {
        const d = runFreq(0, 260);  return d; }},
      {t:'2. bagging_freq = 1：每轮都重新抽', d:'每训练一棵树之前，都重新随机抽 80% 的样本。12 棵树会触发 12 次抽样，抽到的记录可以重叠。', tex: "k=1,\\quad g(t)=\\left\\lfloor\\frac{t-1}{k}\\right\\rfloor+1", run() {
        const d = runFreq(1);  return d; }},
      {t:'3. bagging_freq = 3：每 3 轮才重新抽一次', d:'第 1 轮抽一批，第 2、3 轮接着用这一批；第 4 轮再重新抽。相邻 3 棵树用的是同一批样本。', tex: "k=3,\\quad g(t)=\\left\\lfloor\\frac{t-1}{k}\\right\\rfloor+1", run() {
        const d = runFreq(3);  return d; }},
      {t:'4. bagging_freq = 6：12 轮只抽两次', d:'第 1 和第 7 轮重新抽样，每批连续使用 6 轮。', tex: "k=6,\\quad g(t)=\\left\\lfloor\\frac{t-1}{k}\\right\\rfloor+1", run() {
        const d = runFreq(6);  return d; }},
      {t:'5. 试选刷新频率', d:'点击图上方的数字，观察批次标签和刷新标记。采样开启时，例子里的每批样本都是 32 行。', tex: '', run() {
        return runFreq(trialFrequency, 300);
      }}
    ];
    const selectStep = mount(root, STEPS, reset);
    fqb.forEach(button => button.addEventListener('click', () => {
      trialFrequency = Number(button.dataset.f);
      selectStep(4);
    }));
  }

  function initFF() {
    const root = document.getElementById('ffdemo');
    if (!root) return;
    const $ = selector => root.querySelector(selector);
    const note = $('.note');

    const setNote = text => { note.textContent = text; };

    // 示例数据（假）：10 个特征，F1 最强；每棵树去掉 3 个（feature_fraction = 0.7）
    const NF = 10, NR = 10, STR = [.95, .6, .55, .45, .4, .32, .26, .2, .14, .08];
    const DROP = [[3, 6, 9], [0, 4, 7], [1, 5, 8], [0, 1, 5], [2, 6, 9]];
    const ROWDROP = [2, 7];
    const best = drop => [...Array(NF).keys()].find(j => !drop.includes(j));

    // 画面 1：数据表（10 行 × 10 列）
    const p1 = $('.p1'), CX = j => 30 + j * 50, RY = r => 36 + r * 17;
    const mk = (cls, p, html) => { const d = document.createElement('div'); d.className = cls; if (html != null) d.innerHTML = html; p.appendChild(d); return d; };
    const hds = STR.map((s, j) => { const h = mk('hd', p1, `F${j + 1}<i><b style="width:${s * 100}%"></b></i>`); h.style.left = CX(j) + 'px'; return h; });
    const cells = Array.from({length: NR}, (_, r) => Array.from({length: NF}, (_, j) => { const c = mk('cl', p1); c.style.left = (CX(j) + 1) + 'px'; c.style.top = RY(r) + 'px'; return c; }));
    const tcs = DROP.map((_, t) => mk('tc', $('.trees'), 'T' + (t + 1)));
    function view(drop, rows = [], t = -1, mark = true) {
      const b = best(drop);
      hds.forEach((h, j) => { h.classList.toggle('off', drop.includes(j)); h.classList.toggle('best', mark && j === b && drop.length > 0); });
      cells.forEach((row, r) => row.forEach((c, j) => { c.classList.toggle('off', drop.includes(j) || rows.includes(r)); c.classList.toggle('bc', mark && j === b && drop.length > 0 && !rows.includes(r)); }));
      tcs.forEach((c, k) => c.classList.toggle('on', k === t));
      $('.nf').textContent = `${NF - drop.length} / ${NF}`;
    }

    // 画面 2：按节点抽（feature_fraction_bynode）
    const p2 = $('.p2');
    const NODES = [[340, 10, [2, 5, 8], '根节点'], [160, 120, [0, 3, 6], '左子节点'], [520, 120, [1, 4, 9], '右子节点']];
    const nds = NODES.map(([x, y, dr, n]) => { const b = best(dr), d = mk('nd', p2, `<b>${n}</b>　可选 7 个，选中 F${b + 1}<div class="chips">${STR.map((_, j) => `<span class="${dr.includes(j) ? 'off' : j === b ? 'best' : ''}">F${j + 1}</span>`).join('')}</div>`);
      d.style.left = (x - 125) + 'px'; d.style.top = y + 'px'; return d; });
    $('.e1').setAttribute('d', 'M340,66 C340,96 160,90 160,120'); $('.e2').setAttribute('d', 'M340,66 C340,96 520,90 520,120');

    const panes = {p1, p2};
    const show = k => Object.entries(panes).forEach(([n, e]) => e.hidden = n !== k);
    const timers = stepTimers();
    const T = timers.run;
    const reset = () => { timers.clear(); show('p1'); view([], [], -1); nds.forEach(n => n.classList.remove('show')); root.querySelectorAll('svg path').forEach(p => p.classList.remove('show')); };

    const STEPS = [
      {t:'1. 默认：每棵树都能用全部特征', d:'feature_fraction 默认是 1.0。每一列是一个特征。列名下的小条是演示用的候选增益，实际增益会随节点和训练轮次变化。', tex: "", run() {
        view([], [], -1);
        setNote('10 个特征，每棵树都能用 10 个');
        return 1000; }},
      {t:'2. 设成 0.7：每棵树只随机拿 70% 的列', d:'训练一棵树之前，随机挑 7 个特征给它，另外 3 个这棵树完全看不到。橙色标出示例候选集合里演示增益最高的特征。', tex: "0.7\\times10=7", run() {
        view([], [], 0); T(() => view(DROP[0], [], 0), 500);
        setNote('T1 去掉了 F4、F7、F10');
        return 1300; }},
      {t:'3. 每棵树换一批：强特征不一定总在', d:'每棵树都重新抽。F1 缺席时，建树会在抽中的其他特征里寻找分裂。', tex: "", run() {
        DROP.forEach((dr, t) => T(() => { view(dr, [], t); const b = best(dr);
          setNote(`T${t + 1}：去掉 ${dr.map(j => 'F' + (j + 1)).join('、')}，示例中候选增益最高的是 F${b + 1}${b ? '（F1 不在）' : ''}`); }, 200 + t * 1100));
        return 200 + DROP.length * 1100 + 300; }},
      {t:'4. 还可以每个节点抽一次', d:'feature_fraction 是一棵树抽一次。feature_fraction_bynode 是树里每个分裂节点都重新抽一次，更随机。两个都设时，节点是在这棵树已经选中的特征里再挑。', tex: "0.7\\times10=7", run() {
        show('p2');
        nds.forEach((n, k) => T(() => { n.classList.add('show'); if (k) root.querySelector('.e' + k).classList.add('show'); }, 300 + k * 700));
        setNote('同一棵树：根节点、左子节点、右子节点能用的特征都不一样');
        return 300 + 3 * 700 + 400; }},
      {t:'5. 和样本采样一起用', d:'每棵树的候选列和参与建树的样本行可以同时采样。图中用格子数量示意两者作用的范围。', tex: "8\\times7=56", run() {
        view([], [], -1, false); T(() => view(DROP[0], [], -1, false), 400); T(() => view(DROP[0], ROWDROP, -1, false), 1200);
        setNote('去掉 2 行、3 列：图中剩下 8 × 7 = 56 个格子');
        return 1800; }}
    ];
    mount(root, STEPS, reset);
  }

  initBF();
  initBQ();
  initFF();
})();
