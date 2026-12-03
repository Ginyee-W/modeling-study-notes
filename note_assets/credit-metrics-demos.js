(() => {
  'use strict';

  function mount(root, steps, reset) {
    const $ = selector => root.querySelector(selector);
    const prev = $('[data-k="prev"]');
    const next = $('[data-k="next"]');
    const play = $('[data-k="play"]');
    const progress = $('.dots');
    const equations = $('.equation');
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let current = 0;
    let playing = false;
    let playbackTimer;

    function setPlay(value) {
      playing = value;
      play.textContent = value ? '❚❚ 暂停' : '▶ 播放';
      play.setAttribute('aria-pressed', String(playing));
      if (!value) clearTimeout(playbackTimer);
    }

    const elements = steps.map((step, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'dot';
      button.setAttribute('aria-label', step.t);
      button.addEventListener('click', () => select(index));
      progress.append(button);
      const formula = document.createElement('div');
      formula.hidden = true;
      if (step.narrowTex) {
        for (const [layout, tex] of [['wide', step.tex], ['narrow', step.narrowTex]]) {
          const variant = document.createElement('div');
          variant.className = 'equation-' + layout;
          variant.textContent = '\\[' + tex + '\\]';
          formula.append(variant);
        }
      } else if (step.tex) {
        formula.textContent = '\\[' + step.tex + '\\]';
      }
      equations.append(formula);
      return { button, formula };
    });

    function go(index) {
      clearTimeout(playbackTimer);
      reset();
      current = index;
      const step = steps[index];
      $('.demo-title').textContent = step.t;
      $('.desc').textContent = step.d;
      $('.note').textContent = '';
      prev.disabled = index === 0;
      next.disabled = index === steps.length - 1;
      elements.forEach(({button, formula}, i) => {
        button.classList.toggle('on', i <= index);
        if (i === index) button.setAttribute('aria-current', 'step');
        else button.removeAttribute('aria-current');
        formula.hidden = i !== index;
      });
      equations.hidden = !step.tex;
      const duration = step.run();
      if (playing) {
        playbackTimer = setTimeout(() => {
          if (index < steps.length - 1) go(index + 1);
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

    function select(index) {
      cancelAutoplay();
      setPlay(false);
      go(index);
    }

    prev.addEventListener('click', () => select(current - 1));
    next.addEventListener('click', () => select(current + 1));
    play.addEventListener('click', () => {
      cancelAutoplay();
      if (playing) return setPlay(false);
      setPlay(true);
      go(current === steps.length - 1 ? 0 : current);
    });
    go(0);
    if (!reducedMotion.matches) autoplay.observe(progress);
  }

  function stepTimers() {
    const pending = [];
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    return {
      run(callback, delay) {
        if (reduce.matches) callback();
        else pending.push(setTimeout(callback, delay));
      },
      clear() {
        pending.splice(0).forEach(clearTimeout);
      }
    };
  }

  function initWoe() {
    const root = document.getElementById('wodemo');
    if (!root) return;
    const $ = selector => root.querySelector(selector);
    const stage = $('.stage'), note = $('.note');

    const setNote = text => { note.textContent = text; };

    // 示例数据（假）：特征 X 分 5 箱，每箱 [好样本数, 坏样本数]
    const BIN = ['≤ 20', '(20, 30]', '(30, 40]', '(40, 50]', '> 50'];
    const D = [[100,38],[200,36],[300,30],[250,17],[150,9]];
    const G = D.reduce((s,d) => s + d[0], 0), B = D.reduce((s,d) => s + d[1], 0), RATE = B / (G + B);
    const R = D.map(([g,b]) => { const pg = g / G, pb = b / B; return {g, b, pg, pb, w: Math.log(pb / pg), r: b / (g + b)}; });
    const pc = v => (v * 100).toFixed(1) + '%', f2 = v => v.toFixed(2), sg = v => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2);

    // 画布
    const CX = j => 96 + j * 122, Z = 100, WS = 60, H1 = 140;
    const mk = (cls, html) => { const d = document.createElement('div'); d.className = cls; if (html != null) d.innerHTML = html; stage.appendChild(d); return d; };
    const els = R.map((o, j) => {
      const x = CX(j);
      const bg = mk('bar g'), bb = mk('bar b'), wb = mk('wb ' + (o.w >= 0 ? 'p' : 'n'));
      bg.style.left = (x - 29) + 'px'; bb.style.left = (x + 3) + 'px'; wb.style.left = (x - 20) + 'px';
      const tg = mk('vt'), tb = mk('vt'), tw = mk('vt');
      tg.style.left = (x - 16) + 'px'; tb.style.left = (x + 16) + 'px'; tw.style.left = x + 'px';
      mk('bl', `箱 ${j+1}<small>x ${BIN[j]}</small>`).style.left = x + 'px';
      const br = mk('br ' + (o.r > RATE ? 'up' : 'dn'), `坏率 ${pc(o.r)}`); br.style.left = x + 'px';
      return {bg, bb, wb, tg, tb, tw, br};
    });
    $('.trend').setAttribute('points', R.map((o, j) => `${CX(j)},${Z - o.w * WS}`).join(' '));

    function paint(mode) {
      const cnt = mode === 'cnt', pct = mode === 'pct', woe = mode === 'woe';
      $('.lg').classList.toggle('hide', woe); $('.zero').classList.toggle('show', woe);
      R.forEach((o, j) => { const e = els[j];
        const hg = cnt ? o.g / 300 * H1 : pct ? o.pg / .32 * H1 : 0, hb = cnt ? o.b / 300 * H1 : pct ? o.pb / .32 * H1 : 0;
        e.bg.style.height = hg + 'px'; e.bb.style.height = hb + 'px';
        e.tg.style.bottom = (46 + hg) + 'px'; e.tb.style.bottom = (46 + hb) + 'px'; e.tg.style.top = e.tb.style.top = '';
        e.tg.textContent = cnt ? o.g : pc(o.pg); e.tb.textContent = cnt ? o.b : pc(o.pb);
        [e.tg, e.tb].forEach(t => t.classList.toggle('hide', woe));
        const h = Math.abs(o.w) * WS;
        e.wb.style.top = (woe ? (o.w >= 0 ? Z - h : Z) : Z) + 'px'; e.wb.style.height = (woe ? h : 0) + 'px'; e.wb.classList.toggle('show', woe);
        e.tw.style.top = (o.w >= 0 ? Z - h - 16 : Z + h + 2) + 'px'; e.tw.textContent = sg(o.w); e.tw.classList.toggle('hide', !woe);
      });
    }

    const timers = stepTimers();
    const T = timers.run;
    const reset = () => { timers.clear(); els.forEach(e => e.br.classList.remove('show')); $('.trend').classList.remove('show'); };

    const STEPS = [
      {t:'1. 先分箱，数每箱的好坏样本', d:'把特征 X 分成 5 箱，数出每箱有多少好样本、多少坏样本。坏样本一共只有 130 个，下一步用各类总数归一化。', tex: "G=1000,\\quad B=130", run() {
        paint('pct'); T(() => paint('cnt'), 60);
        setNote(`好样本 ${G} 个，坏样本 ${B} 个`);
        return 1200; }},
      {t:'2. 换成占比：这一箱占了全部好（坏）样本的多少', d:'好样本除以 1000，坏样本除以 130，两种颜色才能放在一起比。箱 1 装下了 29.2% 的坏样本，却只装了 10% 的好样本，坏样本明显扎堆。', tex: "p_{b,i}=\\frac{B_i}{B},\\quad p_{g,i}=\\frac{G_i}{G}", run() {
        paint('cnt'); T(() => paint('pct'), 300);
        return 1300; }},
      {t:'3. WOE = 两个占比之比，取对数', d:'坏占比比好占比大，WOE 就是正数；小，就是负数；一样大，就是 0。这里用 坏占比 / 好占比，也有人反过来写，那样正负号会对调。', tex: "\\mathrm{WOE}_i=\\ln\\frac{p_{b,i}}{p_{g,i}}", run() {
        paint('pct'); T(() => paint('woe'), 400);
        setNote(`箱 1：ln(${pc(R[0].pb)} / ${pc(R[0].pg)}) = ${f2(R[0].w)}`);
        return 1400; }},
      {t:'4. 怎么看：和整体坏率比', d:`整体坏率是 ${pc(RATE)}。哪一箱的坏率比它高，WOE 就是正的（橙）；比它低，WOE 就是负的（蓝）。绝对值越大，箱内与整体坏好几率在对数尺度上相差越大。`, tex: "\\mathrm{WOE}_i>0\\iff\\frac{B_i}{G_i}>\\frac BG", run() {
        paint('woe'); els.forEach((e, j) => T(() => e.br.classList.add('show'), 300 + j * 250));
        setNote(`整体坏率 ${pc(RATE)}：箱 1、箱 2 比它高，箱 3–5 比它低`);
        return 1800; }},
      {t:'5. 用途：把原始值换成 WOE', d:'建评分卡时，把每个样本的 x 换成它所在箱的 WOE，再放进逻辑回归。WOE 本身就是对数几率的差，和逻辑回归同一个尺度；虚线连接各箱 WOE，可用于检查业务上预期的单调趋势。', tex: "\\mathrm{WOE}_i=\\ln\\frac{B_i/G_i}{B/G}", run() {
        paint('woe'); els.forEach(e => e.br.classList.add('show'));
        T(() => $('.trend').classList.add('show'), 300);
        setNote(`x 在箱 1 → 用 ${f2(R[0].w)} 代替；x 在箱 5 → 用 ${sg(R[4].w)} 代替`);
        return 1200; }}
    ];
    mount(root, STEPS, reset);
  }

  function initIv() {
    const root = document.getElementById('ivdemo');
    if (!root) return;
    const $ = selector => root.querySelector(selector);
    const note = $('.note');

    const setNote = text => { note.textContent = text; };

    // 示例数据（假）：和 WOE 演示同一份分箱，[好样本数, 坏样本数]
    const D = [[100,38],[200,36],[300,30],[250,17],[150,9]];
    const G = D.reduce((s,d) => s + d[0], 0), B = D.reduce((s,d) => s + d[1], 0);
    const R = D.map(([g,b]) => { const pg = g / G, pb = b / B, w = Math.log(pb / pg); return {d: pb - pg, w, c: (pb - pg) * w}; });
    const IV = R.reduce((s,o) => s + o.c, 0);
    const f2 = v => v.toFixed(2), f3 = v => v.toFixed(3), sg = v => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(3);
    const mk = (cls, p, html) => { const d = document.createElement('div'); d.className = cls; if (html != null) d.innerHTML = html; p.appendChild(d); return d; };

    // 画面 1：每箱三根柱子
    const p1 = $('.p1'), CX = j => 96 + j * 122, Z = 96, SC = [300, 60, 300], KEY = ['d', 'w', 'c'], OFF = [-34, -10, 14];
    const cols = R.map((o, j) => {
      mk('bl', p1, '箱 ' + (j + 1)).style.left = CX(j) + 'px';
      return KEY.map((k, q) => { const v = o[k], bar = mk('k ' + k, p1), t = mk('vt', p1, k === 'w' ? (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2) : sg(v));
        bar.style.left = (CX(j) + OFF[q]) + 'px'; t.style.left = (CX(j) + OFF[q] + 10) + 'px';
        const h = Math.abs(v) * SC[q]; t.style.top = (v >= 0 ? Z - h - 15 : Z + h + 2) + 'px';
        return {bar, t, v, h}; }); });
    const showKind = (q, on) => { $('.lg .l' + q).classList.toggle('on', on);
      cols.forEach(c => { const e = c[q]; e.bar.style.top = (on && e.v >= 0 ? Z - e.h : Z) + 'px'; e.bar.style.height = (on ? e.h : 0) + 'px'; e.t.classList.toggle('show', on); }); };

    // 画面 2：分量叠起来 + 判读刻度
    const p2 = $('.p2'), X2 = v => 60 + v / .6 * 560;
    mk('gt', p2, 'IV 分量叠起来').style.cssText = 'left:60px;top:28px;transform:none;opacity:.6;font-size:12px';
    const segs = R.map((o, j) => { const s = mk('seg', p2, '箱' + (j + 1)); s.style.left = X2(0) + 'px'; s.style.opacity = 1 - j * .13; return s; });
    const tot = mk('tot', p2, `IV = ${f3(IV)}`);
    const TIER = [[0, .02, '很弱', .12], [.02, .1, '弱', .28], [.1, .3, '中', .45], [.3, .5, '强', .7], [.5, .6, '较高', 1]];
    TIER.forEach(([a, b, n, o]) => { const z = mk('gz', p2); z.style.left = X2(a) + 'px'; z.style.width = (X2(b) - X2(a) - 1) + 'px';
      z.style.background = n === '较高' ? 'var(--r)' : `color-mix(in srgb,var(--a) ${o * 100}%,transparent)`;
      mk('gl', p2, n).style.left = ((X2(a) + X2(b)) / 2) + 'px'; });
    [0, .02, .1, .3, .5].forEach(v => mk('gt', p2, v).style.left = X2(v) + 'px');
    const ptr = mk('ptr', p2); ptr.style.left = X2(IV) + 'px';

    // 画面 3：多个特征按 IV 排序（假数据）
    const p3 = $('.p3');
    const FS = [['特征 A', .62], ['特征 X', IV], ['特征 B', .24], ['特征 C', .15], ['特征 D', .06], ['特征 E', .01]];
    const tierOf = v => TIER.find(([a, b]) => v >= a && v < b) || TIER[4];
    const rks = FS.map(([n, v], k) => { const r = mk('rk', p3, `<b>${n}</b><i></i><span></span>`); r.style.top = (10 + k * 34) + 'px';
      const [, , tn, op] = tierOf(v), bar = r.querySelector('i'), lab = r.querySelector('span'), w = v / .7 * 420;
      bar.style.background = tn === '较高' ? 'var(--r)' : `color-mix(in srgb,var(--a) ${op * 100}%,transparent)`;
      lab.style.left = (128 + w) + 'px'; lab.textContent = `${f2(v)}　${tn}${tn === '较高' ? '，先查泄漏' : ''}`;
      if (n === '特征 X') r.querySelector('b').style.fontWeight = 600;
      return {r, bar, w}; });

    const panes = {p1, p2, p3};
    const show = k => Object.entries(panes).forEach(([n, e]) => e.hidden = n !== k);
    const timers = stepTimers();
    const T = timers.run;
    function reset() {
      timers.clear(); show('p1'); [0, 1, 2].forEach(q => showKind(q, false));
      segs.forEach(s => { s.style.width = 0; s.style.left = X2(0) + 'px'; }); tot.classList.remove('show'); ptr.classList.remove('show');
      rks.forEach(o => { o.r.classList.remove('show'); o.bar.style.width = 0; });
    }
    const stack = (anim) => { let at = 0; R.forEach((o, j) => { const f = () => { segs[j].style.left = X2(at) + 'px'; segs[j].style.width = (X2(at + o.c) - X2(at)) + 'px'; };
      anim ? T(() => { f(); at += o.c; }, 300 + j * 450) : (f(), at += o.c); });
      tot.style.left = (X2(IV) + 10) + 'px'; };

    const STEPS = [
      {t:'1. 每箱：坏占比 − 好占比', d:'先看每一箱的坏样本占比和好样本占比差多少。箱 1、箱 2 坏样本扎堆，差是正的；后面几箱好样本多，差是负的。', tex: "\\Delta_i=p_{b,i}-p_{g,i}", run() {
        T(() => showKind(0, true), 200);
        return 1000; }},
      {t:'2. 再拿出每箱的 WOE', d:'WOE = ln(坏占比 / 好占比)。坏占比大时差是正、WOE 也是正；坏占比小时两个都是负。所以它俩的正负号永远一样。', tex: "\\mathrm{WOE}_i=\\ln\\frac{p_{b,i}}{p_{g,i}}", run() {
        showKind(0, true); T(() => showKind(1, true), 200);
        setNote('每一箱，灰柱和蓝柱总是同一个方向');
        return 1000; }},
      {t:'3. 两个相乘，得到每箱的 IV 分量', d:'两者同号或同时为零，因此每箱 IV 分量都 ≥ 0。箱 1 的坏样本最扎堆，贡献最大。', tex: "\\mathrm{IV}_i=\\Delta_i\\,\\mathrm{WOE}_i\\ge0", run() {
        showKind(0, true); showKind(1, true); T(() => showKind(2, true), 200);
        setNote(`箱 1：${sg(R[0].d)} × ${f2(R[0].w)} = ${f3(R[0].c)}`);
        return 1000; }},
      {t:'4. 全部加起来就是 IV', d:'IV 衡量这个特征整体能把好坏样本分开多少。各箱分得越开，IV 越大。下方刻度是经验参考，适用范围取决于样本和分箱。', tex: "\\mathrm{IV}=\\sum_i\\mathrm{IV}_i\\approx0.389", run() {
        show('p2'); stack(true);
        T(() => { tot.classList.add('show'); ptr.classList.add('show'); setNote(`特征 X 的 IV = ${f3(IV)}，落在“强”这一档`); }, 300 + 5 * 450 + 200);
        return 300 + 5 * 450 + 1000; }},
      {t:'5. 用 IV 挑特征', d:'用相同口径计算各特征的 IV，作为单变量筛选参考。异常偏高时先检查观察时点、标签代理和小箱，再看时间外的区分度。', tex: "", run() {
        show('p3');
        rks.forEach((o, k) => T(() => { o.r.classList.add('show'); o.bar.style.width = o.w + 'px'; }, 200 + k * 250));
        return 200 + 6 * 250 + 800; }}
    ];
    mount(root, STEPS, reset);
  }

  function initKs() {
    const root = document.getElementById('ksdemo');
    if (!root) return;
    const $ = selector => root.querySelector(selector);
    const svg = $('svg'), note = $('.note'), NS = 'http://www.w3.org/2000/svg';

    const setNote = text => { note.textContent = text; };

    // 示例数据（假）：60 个样本，15 个坏、45 个好；分数 = 模型给出的坏概率，固定随机种子
    let seed = 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const gs = () => { let u = 0; for (let i = 0; i < 6; i++) u += rnd(); return (u - 3) / 1.4; };
    const N = 60, NB = 15, NG = 45;
    const S = Array.from({length: N}, (_, i) => ({bad: i < NB, s: Math.min(.98, Math.max(.02, (i < NB ? .56 : .42) + gs() * .3))}));
    const ORDER = [...S.keys()].sort((a, b) => S[b].s - S[a].s);
    ORDER.forEach((i, r) => S[i].r = r);
    const CB = [0], CG = [0]; ORDER.forEach(i => { CB.push(CB.at(-1) + (S[i].bad ? 1 / NB : 0)); CG.push(CG.at(-1) + (S[i].bad ? 0 : 1 / NG)); });
    const cuts = [0];
    ORDER.forEach((index, rank) => {
      if (rank === N - 1 || S[index].s !== S[ORDER[rank + 1]].s) cuts.push(rank + 1);
    });
    let KS = 0, KK = 0; cuts.forEach(k => { const v = CB[k]; if (v - CG[k] > KS) { KS = v - CG[k]; KK = k; } });
    const THR = S[ORDER[KK - 1]].s;
    const f2 = v => v.toFixed(2), pc = v => Math.round(v * 100) + '%';

    // 画布
    const el = (tag, a, txt, p = svg) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; p.appendChild(e); return e; };
    const X0 = 48, W = 432, YB = 250, HY = 174;
    const X = k => X0 + k / N * W, Y = v => YB - v * HY, DX = r => X0 + (r + .5) / N * W;
    [0, .5, 1].forEach(v => { el('line', {class:'gr', x1:X0, x2:X0 + W, y1:Y(v), y2:Y(v)}); el('text', {class:'tx', x:X0 - 8, y:Y(v) + 4, 'text-anchor':'end'}, v); });
    el('line', {class:'ax', x1:X0, x2:X0 + W, y1:YB, y2:YB});
    el('text', {class:'tx', x:X0 + W, y:YB + 18, 'text-anchor':'end'}, '按分数从高到低，取前 k 个样本 →');
    el('text', {class:'tx', x:X0, y:YB + 18}, '分数高');
    el('text', {class:'tx', x:X0 - 8, y:20, 'text-anchor':'end'}, '样本');
    const gap = el('polygon', {class:'gap'});
    const cb = el('polyline', {class:'cb'}), cg = el('polyline', {class:'cg'});
    const lb = el('text', {class:'lab', x:X0, y:50, fill:'var(--b)'}, '累计坏样本占比');
    const lg = el('text', {class:'lab', x:X0 + 112, y:50, fill:'var(--a)'}, '累计好样本占比');
    const cur = el('line', {class:'cur', y1:24, y2:YB});
    const ksl = el('line', {class:'ksl', x1:X(KK), x2:X(KK), y1:Y(CB[KK]), y2:Y(CG[KK])});
    const ksd = [el('circle', {class:'ksd', cx:X(KK), cy:Y(CB[KK]), r:3.5}), el('circle', {class:'ksd', cx:X(KK), cy:Y(CG[KK]), r:3.5})];
    const kst = el('text', {class:'kst', x:X(KK) + 10, y:(Y(CB[KK]) + Y(CG[KK])) / 2 + 4}, `KS = ${f2(KS)}`);
    const dots = S.map(o => { const g = el('g', {class:'sd'}); el('circle', {cx:0, cy:0, r:3.6, fill: o.bad ? 'var(--b)' : 'var(--a)'}, null, g); return g; });
    const pts = (arr, k) => cuts.filter(i => i <= k).map(i => `${X(i)},${Y(arr[i])}`).join(' ');
    const draw = k => { cb.setAttribute('points', pts(CB, k)); cg.setAttribute('points', pts(CG, k));
      cur.setAttribute('x1', X(k)); cur.setAttribute('x2', X(k)); };
    gap.setAttribute('points', pts(CB, N) + ' ' + cuts.map(i => `${X(i)},${Y(CG[i])}`).reverse().join(' '));
    const place = sorted => dots.forEach((g, i) => g.style.transform = `translate(${sorted ? DX(S[i].r) : DX(i)}px,14px)`);

    const timers = stepTimers();
    const T = timers.run;
    function reset() {
      timers.clear(); draw(0);
      [lb, lg, gap, ksl, kst, ...ksd].forEach(e => e.classList.remove('show')); cur.classList.remove('show');
    }
    const sweep = ms => { cuts.forEach((k, index) => T(() => { draw(k);
      setNote(`前 ${k} 个样本：坏 ${Math.round(CB[k] * NB)}/${NB} = ${pc(CB[k])}，好 ${Math.round(CG[k] * NG)}/${NG} = ${pc(CG[k])}`); }, index * ms)); };

    const STEPS = [
      {t:'1. 按模型分数从高到低排队', d:'每个点是一个样本：橙色是坏样本，蓝色是好样本。分数是模型算出的坏概率。好模型会把坏样本排到前面（左边）。', tex: "s=\\hat p(Y=1)", run() {
        place(false); T(() => place(true), 500);
        setNote(`${N} 个样本：坏 ${NB} 个，好 ${NG} 个`);
        return 1500; }},
      {t:'2. 从左往右累计：坏的抓到多少，好的误伤多少', d:'从最高分开始降低阈值，相同分数一起纳入。橙线是“已经走过的坏样本 / 全部坏样本”，蓝线是“已经走过的好样本 / 全部好样本”。两条线都从 0 走到 1。', tex: "\\mathrm{TPR}=\\frac{TP}{B},\\quad\\mathrm{FPR}=\\frac{FP}{G}", narrowTex: "\\begin{gathered}\\mathrm{TPR}=\\frac{TP}{B}\\\\[5pt]\\mathrm{FPR}=\\frac{FP}{G}\\end{gathered}", run() {
        place(true); [lb, lg, cur].forEach(e => e.classList.add('show')); sweep(55);
        return N * 55 + 400; }},
      {t:'3. 看两条线之间的距离', d:'橙线涨得比蓝线快，说明前面抓到的多是坏样本。两条线之间拉得越开，模型越能把坏和好分开。', tex: "D(t)=\\mathrm{TPR}(t)-\\mathrm{FPR}(t)", run() {
        place(true); draw(N); [lb, lg].forEach(e => e.classList.add('show')); T(() => gap.classList.add('show'), 300);
        return 1200; }},
      {t:'4. 最大的那段距离就是 KS', d:`走到第 ${KK} 个样本时，两条线拉得最开。在这里切一刀（分数阈值约为 ${f2(THR)} 判为坏），能抓到 ${pc(CB[KK])} 的坏样本，只误伤 ${pc(CG[KK])} 的好样本。`, tex: "\\mathrm{KS}=\\max_t D(t)", run() {
        place(true); draw(N); [lb, lg, gap].forEach(e => e.classList.add('show'));
        T(() => [ksl, kst, ...ksd].forEach(e => e.classList.add('show')), 300);
        setNote(`KS = ${pc(CB[KK])} − ${pc(CG[KK])} = ${f2(KS)}`);
        return 1200; }},
      {t:'5. 怎么看 KS', d:'此处使用方向性 KS。评估区分度时，可对验证集和 OOT 采用一致的阈值扫描口径。', tex: "\\mathrm{KS}=\\max_t D(t)", run() {
        place(true); draw(N); [lb, lg, gap, ksl, kst, ...ksd].forEach(e => e.classList.add('show'));
        setNote(`这个模型 KS = ${f2(KS)}`);
        return 1200; }}
    ];
    mount(root, STEPS, reset);
  }

  function initRocAuc() {
    const root = document.getElementById('rcdemo');
    if (!root) return;
    const $ = selector => root.querySelector(selector);
    const svg = $('svg'), note = $('.note'), NS = 'http://www.w3.org/2000/svg';

    const setNote = text => { note.textContent = text; };

    // 示例数据（假）：600 个样本，150 个坏、450 个好，固定随机种子
    let seed = 9; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const gs = () => { let u = 0; for (let i = 0; i < 6; i++) u += rnd(); return (u - 3) / 1.4; };
    const N = 600, NB = 150, NG = 450, FR = 90;   // FR：扫阈值时分多少帧画完
    const S = Array.from({length: N}, (_, i) => ({bad: i < NB, s: Math.min(.98, Math.max(.02, (i < NB ? .56 : .42) + gs() * .3))}));
    S.forEach(o => o.j = rnd() - .5);
    const ORDER = [...S.keys()].sort((a, b) => S[b].s - S[a].s);
    const TP = [0], FP = [0]; ORDER.forEach(i => { TP.push(TP.at(-1) + (S[i].bad ? 1 : 0)); FP.push(FP.at(-1) + (S[i].bad ? 0 : 1)); });
    const TPR = TP.map(v => v / NB), FPR = FP.map(v => v / NG);
    const thrAt = k => k === 0 ? 1 : S[ORDER[k - 1]].s;
    let wins = 0, ties = 0;
    const goodScores = S.filter(sample => !sample.bad);
    S.filter(sample => sample.bad).forEach(bad => {
      goodScores.forEach(good => {
        if (bad.s > good.s) wins++;
        else if (bad.s === good.s) ties++;
      });
    });
    const AUC = (wins + 0.5 * ties) / (NB * NG);
    const cuts = [0];
    ORDER.forEach((index, rank) => {
      if (rank === N - 1 || S[index].s !== S[ORDER[rank + 1]].s) cuts.push(rank + 1);
    });
    let KS = 0, KK = 0; cuts.forEach(k => { const v = TPR[k]; if (v - FPR[k] > KS) { KS = v - FPR[k]; KK = k; } });
    const f2 = v => v.toFixed(2), pc = v => Math.round(v * 100) + '%';

    // 画布：左边 ROC 图，右边分数轴和两个计数框
    let panel = svg;
    const el = (tag, a, txt, p = panel) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; p.appendChild(e); return e; };
    const RX = f => 60 + f * 190, RY = t => 240 - t * 190, SX = s => 330 + s * 320, BY = 42, GY = 94;
    [0, .5, 1].forEach(v => { el('line', {class:'gr', x1:RX(0), x2:RX(1), y1:RY(v), y2:RY(v)}); el('line', {class:'gr', x1:RX(v), x2:RX(v), y1:RY(0), y2:RY(1)});
      el('text', {class:'tx', x:RX(0) - 6, y:RY(v) + 4, 'text-anchor':'end'}, v); el('text', {class:'tx', x:RX(v), y:RY(0) + 15, 'text-anchor':'middle'}, v); });
    el('rect', {x:RX(0), y:RY(1), width:190, height:190, fill:'none', class:'ax'});
    el('text', {class:'tx', x:RX(.5), y:RY(0) + 30, 'text-anchor':'middle'}, '误杀率 FPR（好样本被判坏）');
    el('text', {class:'tx', x:RX(0) - 34, y:RY(.5), 'text-anchor':'middle', transform:`rotate(-90 ${RX(0) - 34} ${RY(.5)})`}, '抓坏率 TPR（坏样本被抓到）');
    const refG = el('g', {class:'ref'});
    el('line', {x1:RX(0), y1:RY(0), x2:RX(1), y2:RY(1), stroke:'currentColor', 'stroke-opacity':.45, 'stroke-dasharray':'4 4'}, null, refG);
    el('text', {class:'tx', x:RX(.68), y:RY(.44), style:'opacity:.7'}, '随机猜 0.5', refG);
    el('polyline', {points:`${RX(0)},${RY(0)} ${RX(0)},${RY(1)} ${RX(1)},${RY(1)}`, fill:'none', stroke:'currentColor', 'stroke-opacity':.3, 'stroke-width':3}, null, refG);
    el('text', {class:'tx', x:RX(0) + 6, y:RY(1) - 6, style:'opacity:.7'}, '完美 1.0', refG);
    const area = el('polygon', {class:'area'}), roc = el('polyline', {class:'roc'});
    const aucT = el('text', {class:'tb fade', x:RX(.55), y:RY(.18), 'font-weight':600, fill:'var(--a)'}, `AUC = ${f2(AUC)}`);
    const gH = el('line', {class:'guide fade'}), gV = el('line', {class:'guide fade'}), cp = el('circle', {class:'cp fade', r:5});
    const ksG = el('g', {class:'fade'});
    el('line', {class:'ksl', x1:RX(FPR[KK]), x2:RX(FPR[KK]), y1:RY(FPR[KK]), y2:RY(TPR[KK])}, null, ksG);
    el('text', {class:'tb', x:RX(FPR[KK]) + 8, y:RY((FPR[KK] + TPR[KK]) / 2) + 4, fill:'var(--b)', 'font-weight':600}, `KS = ${f2(KS)}`, ksG);

    panel = $('.score-view');
    el('line', {class:'ax', x1:SX(0), x2:SX(1), y1:120, y2:120});
    [0, .5, 1].forEach(v => el('text', {class:'tx', x:SX(v), y:134, 'text-anchor':'middle'}, v));
    el('text', {class:'tx', x:SX(1), y:148, 'text-anchor':'end'}, '模型分数（坏概率）');
    el('text', {class:'tb', x:SX(0) - 8, y:BY + 4, 'text-anchor':'end', fill:'var(--b)'}, '坏'); el('text', {class:'tb', x:SX(0) - 8, y:GY + 4, 'text-anchor':'end', fill:'var(--a)'}, '好');
    const pairG = el('g');
    const pts = S.map(o => el('circle', {class:'pt', cx:SX(o.s), cy:(o.bad ? BY : GY) + o.j * (o.bad ? 26 : 30), r:2, fill: o.bad ? 'var(--b)' : 'var(--a)'}));
    const thr = el('line', {class:'thr', y1:20, y2:120}), thrT = el('text', {class:'tb', y:14, 'text-anchor':'middle'});
    el('rect', {class:'box', x:330, y:160, width:152, height:76, rx:8}); el('rect', {class:'box', x:498, y:160, width:152, height:76, rx:8});
    const bt = [el('text', {class:'tb', x:342, y:184}), el('text', {class:'tb', x:342, y:206}), el('text', {class:'tb', x:342, y:226, 'font-weight':600, fill:'var(--b)'}),
                el('text', {class:'tb', x:510, y:184}), el('text', {class:'tb', x:510, y:206}), el('text', {class:'tb', x:510, y:226, 'font-weight':600, fill:'var(--a)'})];
    const pairT = el('text', {class:'tb fade', x:330, y:252});

    function state(k, keep, tv) {
      const t = tv ?? thrAt(k), x = SX(Math.min(t, .995));
      thr.setAttribute('x1', x); thr.setAttribute('x2', x); thrT.setAttribute('x', x); thrT.textContent = `t = ${f2(t)}`;
      pts.forEach((p, i) => p.classList.toggle('o', S[i].s < t || k === 0));
      bt[0].textContent = `坏样本 ${NB} 个`; bt[1].textContent = `分数 ≥ t，被抓到 ${TP[k]} 个`; bt[2].textContent = `TPR = ${TP[k]}/${NB} = ${pc(TPR[k])}`;
      bt[3].textContent = `好样本 ${NG} 个`; bt[4].textContent = `分数 ≥ t，被误杀 ${FP[k]} 个`; bt[5].textContent = `FPR = ${FP[k]}/${NG} = ${pc(FPR[k])}`;
      const px = RX(FPR[k]), py = RY(TPR[k]);
      cp.setAttribute('cx', px); cp.setAttribute('cy', py);
      gH.setAttribute('x1', RX(0)); gH.setAttribute('x2', px); gH.setAttribute('y1', py); gH.setAttribute('y2', py);
      gV.setAttribute('x1', px); gV.setAttribute('x2', px); gV.setAttribute('y1', py); gV.setAttribute('y2', RY(0));
      if (!keep) roc.setAttribute('points', cuts.filter(i => i <= k).map(i => `${RX(FPR[i])},${RY(TPR[i])}`).join(' '));
    }
    area.setAttribute('points', cuts.map(i => `${RX(FPR[i])},${RY(TPR[i])}`).join(' ') + ` ${RX(1)},${RY(0)} ${RX(0)},${RY(0)}`);
    const K06 = S.filter(sample => sample.s >= .6).length;   // 分数 ≥ 0.6 时对应的位置

    // 随机抽坏好对：坏的分数更高就算对
    let pseed = 21; const prnd = () => { pseed = (pseed * 16807) % 2147483647; return pseed / 2147483647; };
    const BI = S.map((o, i) => o.bad ? i : -1).filter(i => i >= 0), GI = S.map((o, i) => o.bad ? -1 : i).filter(i => i >= 0);
    const PAIRS = Array.from({length: 20}, () => [BI[Math.floor(prnd() * NB)], GI[Math.floor(prnd() * NG)]]);

    const timers = stepTimers();
    const T = timers.run;
    function reset() {
      timers.clear(); state(0);
      [area, aucT, gH, gV, cp, ksG, refG, pairT].forEach(e => e.classList.remove('show')); pairG.innerHTML = '';
      pts.forEach(p => p.style.strokeWidth = '');
    }

    const STEPS = [
      {t:'1. 先定一个阈值：分数 ≥ t 就判为坏', d:'阈值定在 0.6。右边实心的点是被判为坏的。坏样本里被抓到的比例叫 TPR，好样本里被误杀的比例叫 FPR。这一对数字就是 ROC 图上的一个点。', tex: "\\mathrm{TPR}=\\frac{TP}{B},\\quad\\mathrm{FPR}=\\frac{FP}{G}", narrowTex: "\\begin{gathered}\\mathrm{TPR}=\\frac{TP}{B}\\\\[5pt]\\mathrm{FPR}=\\frac{FP}{G}\\end{gathered}", run() {
        state(K06, true, .6); [gH, gV, cp].forEach(e => e.classList.add('show')); roc.setAttribute('points', '');
        setNote(`t = 0.6：抓到 ${pc(TPR[K06])} 的坏，误杀 ${pc(FPR[K06])} 的好`);
        return 1200; }},
      {t:'2. 阈值从高到低扫一遍，点连成 ROC 曲线', d:'阈值越低，判为坏的越多：抓到的坏变多，误杀的好也变多。点从左下角 (0, 0) 一路走到右上角 (1, 1)。', tex: "\\bigl(\\mathrm{FPR}(t),\\mathrm{TPR}(t)\\bigr)", run() {
        cp.classList.add('show');
        for (let f = 0; f <= FR; f++) T(() => state(cuts[Math.round(f / FR * (cuts.length - 1))]), 200 + f * 40);
        return 200 + FR * 40 + 400; }},
      {t:'3. 曲线下面的面积就是 AUC', d:'曲线越往左上角鼓，面积越大。AUC 在 0 到 1 之间。0.5 是随机排序的参照，1 表示每个坏样本都排在每个好样本前面。', tex: "\\mathrm{AUC}=\\int_0^1\\mathrm{TPR}\\,d\\mathrm{FPR}", run() {
        state(N); T(() => [area, aucT].forEach(e => e.classList.add('show')), 300);
        setNote(`这个模型 AUC = ${f2(AUC)}`);
        return 1200; }},
      {t:'4. AUC 的意思：随机挑一坏一好，坏的分数更高的概率', d:'随便抽一个坏样本和一个好样本，看模型是不是给坏的打了更高的分。橙线表示正确排序，灰线表示反向排序，蓝色虚线表示同分。', tex: "\\begin{aligned}\\mathrm{AUC}={}&P(s_b>s_g)\\\\&+\\tfrac12 P(s_b=s_g)\\end{aligned}", run() {
        state(N); area.classList.add('show'); aucT.classList.add('show'); pts.forEach(p => p.classList.remove('o')); pairT.classList.add('show');
        let ok = 0;
        PAIRS.forEach(([b, g], k) => T(() => {
          const good = S[b].s > S[g].s, tie = S[b].s === S[g].s; ok += good ? 1 : tie ? 0.5 : 0;
          el('line', {class:'pair', 'stroke-width':1.2, x1:SX(S[b].s), y1:+pts[b].getAttribute('cy'), x2:SX(S[g].s), y2:+pts[g].getAttribute('cy'),
            stroke: good ? 'var(--b)' : tie ? 'var(--a)' : 'currentColor', 'stroke-dasharray': tie ? '3 2' : 'none', 'stroke-opacity': good ? .9 : .35}, null, pairG);
          pairT.textContent = `抽了 ${k + 1} 对，累计排序得分：${ok} 分（${pc(ok / (k + 1))}）`;
        }, 300 + k * 260));
        T(() => setNote('全部 ' + (NB * NG) + ' 对中，正确排序 ' + wins + ' 对，同分 ' + ties + ' 对。按同分半分计算，AUC 为 ' + f2(AUC) + '。'), 300 + PAIRS.length * 260 + 300);
        return 300 + PAIRS.length * 260 + 1200; }},
      {t:'5. 两条参照线，以及和 KS 的关系', d:'虚线是乱猜（AUC 0.5），左上角折线是完美（AUC 1）。曲线高出随机对角线最多的地方，对应这里采用的方向性 KS。', tex: "\\mathrm{KS}=\\max_t D(t)", run() {
        state(KK); roc.setAttribute('points', cuts.map(i => `${RX(FPR[i])},${RY(TPR[i])}`).join(' '));
        [area, aucT, cp].forEach(e => e.classList.add('show'));
        T(() => refG.classList.add('show'), 200); T(() => ksG.classList.add('show'), 900);
        setNote(`AUC 衡量整条曲线的面积，KS 对应最大正向差处（t = ${f2(thrAt(KK))}）`);
        return 1600; }}
    ];
    mount(root, STEPS, reset);
  }

  initWoe();
  initIv();
  initKs();
  initRocAuc();
})();
