(() => {
  'use strict';

  const root = document.getElementById('gddemo');
  if (!root) return;
  const $ = selector => root.querySelector(selector);
  const losses = {
    sq: {
      name: '平方损失', y: 0, x0: 2.5, eta: 0.3,
      f: x => x * x, g: x => 2 * x,
      description: '光滑，只有一个最低点。把步长拉到 1 以上，观察跨过最低点后的损失。',
    },
    abs: {
      name: '绝对损失', y: 0, x0: 2.5, eta: 0.5,
      f: Math.abs, g: Math.sign,
      description: '尖点之外斜率为 ±1，固定步长可能在尖点两侧来回跳。到达尖点时，演示取次梯度 0。',
    },
    hub: {
      name: 'Huber', y: 0, x0: 3, eta: 0.5,
      f: x => Math.abs(x) <= 1 ? x * x / 2 : Math.abs(x) - 0.5,
      g: x => Math.max(-1, Math.min(1, x)),
      description: '靠近最低点时像平方损失，离得较远时像绝对损失。这里取阈值 1。',
    },
    log: {
      name: 'Logloss', y: null, x0: -2.5, eta: 1,
      f: x => Math.log1p(Math.exp(-x)), g: x => 1 / (1 + Math.exp(-x)) - 1,
      description: '标签 y = 1，横轴是原始分数 F。分数越大，损失越接近 0。',
    },
    nc: {
      name: '非凸曲线', y: null, x0: 3.2, eta: 0.15,
      f: x => 0.2 * x * x + Math.sin(2 * x), g: x => 0.4 * x + 2 * Math.cos(2 * x),
      description: '曲线有多个低点。试着改变起点，观察连续下降会走到哪里。',
    },
  };

  const svg = $('svg');
  const slider = $('input');
  const autoButton = $('[data-k="auto"]');
  const range = 4;
  const chartInset = 40;
  let chartWidth = 680;
  let loss, lo, hi, x, eta;
  let trail = [];
  let timer = null;
  let animation = null;
  let dragPointer = null;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const toPx = value => chartInset + (value + range) / (2 * range) * (chartWidth - 2 * chartInset);
  const toPy = value => 240 - (value - lo) / (hi - lo) * 210;
  const clamp = value => Math.max(-range, Math.min(range, value));
  const format = value => (Math.abs(value) < 0.005 ? 0 : value).toFixed(2);

  function set(selector, attributes) {
    const element = $(selector);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  }

  function stopAuto() {
    clearInterval(timer);
    timer = null;
    autoButton.textContent = '▶ 连续下降';
    autoButton.setAttribute('aria-pressed', 'false');
  }

  function stopMotion() {
    stopAuto();
    if (animation !== null) cancelAnimationFrame(animation);
    animation = null;
  }

  function drawCurve() {
    const xs = Array.from({length: 241}, (_, i) => -range + i * 2 * range / 240);
    const ys = xs.map(loss.f);
    lo = Math.min(...ys);
    hi = Math.max(...ys);
    $('.curve').setAttribute('d', xs.map((value, i) =>
      (i ? 'L' : 'M') + toPx(value).toFixed(1) + ',' + toPy(ys[i]).toFixed(1)).join(''));
    const markerX = loss.y === null ? -99 : toPx(loss.y);
    set('.ymark', {cx: markerX, cy: 256});
    set('.ylab', {x: markerX, y: 272});
  }

  function pick(key) {
    stopMotion();
    loss = losses[key];
    root.querySelectorAll('.tabs button').forEach(button => {
      const selected = button.dataset.k === key;
      button.classList.toggle('on', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    root.querySelectorAll('[data-gd-formula]').forEach(block => {
      block.hidden = block.dataset.gdFormula !== key;
    });
    $('.gd-title').textContent = loss.name;
    $('.desc').textContent = loss.description;
    $('.xlab').textContent = key === 'log' ? '原始分数 F' : '预测值 ŷ';
    eta = loss.eta;
    slider.value = eta;
    x = loss.x0;
    trail = [];
    drawCurve();
    draw();
  }

  function draw() {
    const L = loss.f(x);
    const g = loss.g(x);
    const xp = clamp(x + eta * g);
    const xm = clamp(x - eta * g);
    const Lp = loss.f(xp);
    const Lm = loss.f(xm);
    const moving = Math.abs(g) > 1e-6;
    set('.pt', {cx: toPx(x), cy: toPy(L)});
    set('.guide', {x1: toPx(x), y1: toPy(L), x2: toPx(x), y2: 256});
    const d = Math.min(0.9, (hi - lo) * 0.25 / Math.max(Math.abs(g), 1e-9));
    const left = clamp(x - d);
    const right = clamp(x + d);
    set('.tan', {x1: toPx(left), y1: toPy(L + g * (left - x)),
      x2: toPx(right), y2: toPy(L + g * (right - x)), opacity: moving ? 0.45 : 0});
    set('.gp', {cx: moving ? toPx(xp) : -99, cy: toPy(Lp)});
    set('.gm', {cx: moving ? toPx(xm) : -99, cy: toPy(Lm)});

    function arrow(line, label, target) {
      const x0 = toPx(x);
      const x1 = toPx(target);
      const direction = Math.sign(x1 - x0) || 1;
      const visible = moving && Math.abs(x1 - x0) > 8;
      set(line, {x1: x0, y1: 286, x2: visible ? x1 - direction * 2 : x0, y2: 286, opacity: visible ? 1 : 0});
      set(label, {x: x1 + direction * 16, y: 290, opacity: visible ? 1 : 0});
    }
    arrow('.ap', '.tp', xp);
    arrow('.am', '.tm', xm);

    const variable = loss === losses.log ? 'F' : 'ŷ';
    const direction = g > 1e-6 ? '局部下降方向向左' : g < -1e-6 ? '局部下降方向向右' : '当前更新量为 0';
    $('.note').textContent = '当前 ' + variable + ' = ' + format(x) + '，L = ' + format(L)
      + '，g = ' + format(g) + '。' + direction + '。';
    const result = value => value > L + 1e-9 ? '损失变大 ↑' : value < L - 1e-9 ? '损失变小 ↓' : '损失不变';
    $('.box.p span').textContent = variable + ' → ' + format(xp) + '，L → ' + format(Lp) + '　' + result(Lp);
    $('.box.m span').textContent = variable + ' → ' + format(xm) + '，L → ' + format(Lm) + '　' + result(Lm)
      + (Lm > L + 1e-9 ? '（步长过大）' : '');
    $('.ev').textContent = eta.toFixed(2);
    $('.trails').innerHTML = trail.map(([at, value]) =>
      '<circle class="trail" r="4" cx="' + toPx(at) + '" cy="' + toPy(value) + '"/>').join('');
  }

  function step(sign) {
    const from = x;
    const to = clamp(x + sign * eta * loss.g(x));
    if (Math.abs(to - from) < 1e-9) return false;
    trail.push([from, loss.f(from)]);
    if (trail.length > 30) trail.shift();
    const start = performance.now();
    const duration = reduceMotion.matches ? 0 : 350;
    function tick(time) {
      const progress = duration ? Math.min(1, (time - start) / duration) : 1;
      x = from + (to - from) * (1 - (1 - progress) ** 2);
      draw();
      animation = progress < 1 ? requestAnimationFrame(tick) : null;
    }
    animation = requestAnimationFrame(tick);
    return true;
  }

  Object.entries(losses).forEach(([key, option]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.k = key;
    button.textContent = option.name;
    button.addEventListener('click', () => pick(key));
    $('.tabs').append(button);
  });
  $('[data-k="down"]').onclick = () => { stopMotion(); step(-1); };
  $('[data-k="up"]').onclick = () => { stopMotion(); step(1); };
  $('[data-k="reset"]').onclick = () => { stopMotion(); x = loss.x0; trail = []; draw(); };
  autoButton.onclick = () => {
    if (timer !== null) {
      stopMotion();
      return;
    }
    let runs = 0;
    autoButton.textContent = '❚❚ 暂停';
    autoButton.setAttribute('aria-pressed', 'true');
    timer = setInterval(() => {
      if (animation === null && (++runs > 20 || !step(-1))) stopAuto();
    }, 480);
  };
  slider.oninput = event => { eta = Number(event.target.value); draw(); };

  function drag(event) {
    const bounds = svg.getBoundingClientRect();
    const local = (event.clientX - bounds.left) / bounds.width * chartWidth;
    x = clamp((local - chartInset) / (chartWidth - 2 * chartInset) * 2 * range - range);
    draw();
  }
  svg.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    stopMotion();
    dragPointer = event.pointerId;
    svg.setPointerCapture(dragPointer);
    trail = [];
    drag(event);
  });
  svg.addEventListener('pointermove', event => {
    if (event.pointerId === dragPointer) drag(event);
  });
  svg.addEventListener('lostpointercapture', () => { dragPointer = null; });
  pick('sq');

  new ResizeObserver(([entry]) => {
    const width = entry.contentRect.width;
    if (width <= 2 * chartInset || width === chartWidth) return;
    chartWidth = width;
    svg.setAttribute('viewBox', '0 0 ' + chartWidth + ' 300');
    set('.axis', {x2: chartWidth - 20});
    set('.xlab', {x: chartWidth - 20});
    set('.plot-clip', {width: chartWidth - 2 * chartInset});
    drawCurve();
    draw();
  }).observe(svg);
})();
