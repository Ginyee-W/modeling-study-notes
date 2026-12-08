(() => {
  'use strict';

  const { mount, stepTimers } = window.NoteGuidedDemo;
  const majorityCount = 60;
  const minorityCount = 12;
  const changedCount = majorityCount - minorityCount;

  function sampleData() {
    let seed = 41;
    function random() {
      seed = seed * 16807 % 2147483647;
      return seed / 2147483647;
    }

    function jitter() {
      let sum = 0;
      for (let i = 0; i < 6; i++) sum += random();
      return (sum - 3) / 1.4;
    }

    const clip = value => Math.max(0.03, Math.min(0.97, value));
    const majority = Array.from({length: majorityCount}, () => ({
      x: clip(0.38 + jitter() * 0.17), y: clip(0.58 + jitter() * 0.17),
    }));
    const minority = Array.from({length: minorityCount - 1}, () => ({
      x: clip(0.76 + jitter() * 0.07), y: clip(0.28 + jitter() * 0.08),
    })).concat({x: 0.3, y: 0.62});
    return {majority, minority, random};
  }

  function convexHull(points) {
    const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
    function half(ordered) {
      const result = [];
      for (const point of ordered) {
        while (result.length > 1) {
          const [a, b] = result.slice(-2);
          const turn = (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x);
          if (turn > 0) break;
          result.pop();
        }
        result.push(point);
      }
      return result.slice(0, -1);
    }
    return half(sorted).concat(half(sorted.reverse()));
  }

  function mountDemo(id, build) {
    const root = document.getElementById(id);
    if (!root) return;

    const {majority, minority, random} = sampleData();
    const timers = stepTimers();
    const svg = root.querySelector('svg');
    const note = root.querySelector('.note');
    const [goodCount, badCount] = root.querySelectorAll('.sample-count');
    const [goodBar, badBar] = root.querySelectorAll('.sample-bar');
    const ratio = root.querySelector('.sample-ratio');

    function counts(good, bad) {
      goodCount.textContent = good;
      badCount.textContent = bad;
      goodBar.style.width = 100 * good / majorityCount + '%';
      badBar.style.width = 100 * bad / majorityCount + '%';
      ratio.textContent = (good / bad).toFixed(2).replace(/\.?0+$/, '') + ' : 1';
    }

    function add(tag, attrs, parent = svg) {
      const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
      for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
      parent.append(node);
      return node;
    }

    const x = point => 42 + 424 * point.x;
    const y = point => 240 - 222 * point.y;
    add('rect', {class:'plot-frame', x:37, y:15, width:434, height:230, rx:6});
    const axisX = add('text', {class:'plot-label', x:468, y:266, 'text-anchor':'end'});
    axisX.textContent = '特征 x₁';
    const axisY = add('text', {class:'plot-label', x:-130, y:19, 'text-anchor':'middle', transform:'rotate(-90)'});
    axisY.textContent = '特征 x₂';
    const outline = add('g', {});
    const links = add('g', {});
    const observations = add('g', {});
    const newPoints = add('g', {});
    const highlights = add('g', {});

    function circle(point, className, radius, parent) {
      return add('circle', {class:className, cx:x(point), cy:y(point), r:radius}, parent);
    }
    const goodDots = majority.map(point => circle(point, 'sample-major', 4.5, observations));
    minority.forEach(point => circle(point, 'sample-minor', 5.3, observations));

    function polygon(points, className) {
      return add('polygon', {
        class:'sample-hull ' + className, hidden:'',
        points:convexHull(points).map(point => [x(point), y(point)].join(',')).join(' '),
      }, outline);
    }

    function segment(from, to, className, node) {
      const attrs = {x1:x(from), y1:y(from), x2:x(to), y2:y(to)};
      if (!node) return add('line', {...attrs, class:className, hidden:''}, links);
      for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
      return node;
    }

    const show = (node, visible = true) => node.toggleAttribute('hidden', !visible);
    const message = text => { note.textContent = text; };
    const schedule = timers.run;
    const reveal = (points, count, interval, draw) => {
      points.slice(0, count).forEach((point, index) => schedule(() => draw(point, index), 200 + index * interval));
      return 200 + count * interval;
    };

    function ring(point, className = '') {
      const node = circle(point, 'sample-ring ' + className, 10, highlights);
      show(node, false);
      return node;
    }

    const demo = build({
      majority, minority, random, goodDots, circle, ring, polygon, segment,
      newPoints, counts, show, message, schedule, reveal,
    });
    mount(root, demo.steps, () => {
      timers.clear();
      counts(majorityCount, minorityCount);
      goodDots.forEach(dot => dot.classList.remove('sample-removed', 'sample-faint'));
      demo.reset();
    });
  }

  const initialStep = {
    t: '1. 观察原始类别比例',
    d: '蓝色是 60 个好样本，橙色是 12 个坏样本。全预测为好时，准确率约 83%，坏样本召回率为 0。',
    run: () => 1200,
  };

  mountDemo('usdemo', ({
    minority, random, circle, ring, polygon, newPoints, counts, show, message, schedule, reveal,
  }) => {
    const picks = Array.from({length: changedCount}, () => Math.floor(random() * minorityCount));
    const copies = Array(minorityCount).fill(0);
    for (const index of picks) copies[index]++;
    const mostCopied = copies.indexOf(Math.max(...copies));
    const dots = picks.map((index, copy) => {
      const point = minority[index];
      const angle = copy * 2.4;
      return circle({
        x: point.x + Math.cos(angle) * 0.009, y: point.y + Math.sin(angle) * 0.015,
      }, 'sample-copy', 4.1, newPoints);
    });
    const envelope = polygon(minority, 'minor-outline');
    const marked = ring(minority[mostCopied], 'risk');
    const copySome = (count, interval) => reveal(dots, count, interval, (dot, index) => {
      show(dot);
      counts(majorityCount, minorityCount + index + 1);
    });
    function copyAll() {
      dots.forEach(dot => show(dot));
      counts(majorityCount, majorityCount);
    }

    return {
      reset() { [...dots, envelope, marked].forEach(node => show(node, false)); },
      steps: [
        initialStep,
        {
          t: '2. 有放回地复制少数类',
          d: '每次从原有的 12 个坏样本里随机挑一个，复制它的整条记录。同一条可以被多次抽中。图上将副本略微错开以便辨认，实际特征值相同。',
          tex: '\\mathbf x_{\\mathrm{new}}=\\mathbf x_i',
          run: () => copySome(12, 240),
        },
        {
          t: '3. 将坏样本补到目标数量',
          d: '这个例子将好坏数量配到 1:1。动画里的计数包含副本，实际调参可以对照多个比例。',
          tex: '60-12=48',
          run: () => copySome(changedCount, 65),
        },
        {
          t: '4. 重复增加出现次数',
          d: '虚线圈出原有坏样本的特征范围。复制后，同样的坐标在训练中贡献更多次，错标和异常也可能被一起放大。',
          run() {
            copyAll();
            schedule(() => show(envelope), 250);
            schedule(() => {
              show(marked);
              message('红圈样本被复制 ' + copies[mostCopied] + ' 次，连同原样本共出现 ' + (copies[mostCopied] + 1) + ' 次。');
            }, 650);
            return 1500;
          },
        },
        {
          t: '5. 先切分，再过采样',
          d: '先划分开发验证集或交叉验证折，再对当前训练部分复制。如果顺序反过来，同一条记录的副本就可能出现在训练折和验证折。',
          run() {
            copyAll();
            schedule(() => {
              show(marked);
              message('如果红圈记录及其副本被拆到两边，验证分数可能偏乐观。');
            }, 350);
            return 1400;
          },
        },
      ],
    };
  });

  mountDemo('dsdemo', ({
    majority, random, goodDots, polygon, counts, show, message, schedule, reveal,
  }) => {
    const order = [...majority.keys()];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const dropped = order.slice(0, changedCount).map(i => goodDots[i]);
    const originalOutline = polygon(majority, 'original-outline');
    const keptOutline = polygon(order.slice(changedCount).map(i => majority[i]), 'major-outline');

    function removeAll(style = 'sample-removed') {
      dropped.forEach(dot => dot.classList.add(style));
      counts(minorityCount, minorityCount);
    }

    return {
      reset() { [originalOutline, keptOutline].forEach(node => show(node, false)); },
      steps: [
        initialStep,
        {
          t: '2. 从多数类随机移除样本',
          d: '从 60 个好样本里随机移除 48 个，12 个坏样本全部保留。',
          tex: '60-12=48',
          run: () => reveal(dropped, changedCount, 72, (dot, index) => {
            dot.classList.add('sample-removed');
            counts(majorityCount - index - 1, minorityCount);
          }),
        },
        {
          t: '3. 核对训练类别比例',
          d: '现在好坏各 12 个，训练记录从 72 条变成 24 条。用 β 表示好样本保留率。',
          tex: '\\beta=\\frac{12}{60}=0.2',
          run() {
            removeAll();
            return 1300;
          },
        },
        {
          t: '4. 看看哪些区域失去了样本',
          d: '淡蓝点是本次抽掉的好样本。灰虚线圈出原始好样本的覆盖范围，蓝虚线圈出留下的好样本。剩余样本可能无法充分覆盖某些客群。',
          run() {
            removeAll('sample-faint');
            schedule(() => show(originalOutline), 250);
            schedule(() => show(keptOutline), 650);
            return 1500;
          },
        },
        {
          t: '5. 理解概率为什么会变',
          d: '好样本按固定比例 β 随机保留、坏样本全保留时，若 q 是抽样分布上已校准的坏样本概率，可用公式恢复理想条件下的自然概率 p。',
          tex: 'p=\\frac{\\beta q}{1-q+\\beta q}',
          run() {
            removeAll();
            message('示例中 β = 0.2，q = 0.50 对应 p ≈ 0.17。实际模型在自然分布验证集上检查校准。');
            return 1400;
          },
        },
      ],
    };
  });

  mountDemo('smdemo', ({
    minority, random, circle, ring, segment, newPoints, counts, show, message, schedule, reveal,
  }) => {
    const k = 5;
    const anchor = 2;
    const isolated = minorityCount - 1;
    const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const neighbors = minority.map((point, index) => [...minority.keys()]
      .filter(i => i !== index)
      .sort((a, b) => distance(point, minority[a]) - distance(point, minority[b]))
      .slice(0, k));

    const generated = Array.from({length: changedCount}, (_, index) => {
      const start = index % minorityCount;
      const end = neighbors[start][Math.floor(random() * k)];
      const lambda = random();
      const [a, b] = [minority[start], minority[end]];
      return {start, end, lambda, x:a.x + lambda * (b.x - a.x), y:a.y + lambda * (b.y - a.y)};
    });
    const example = generated[anchor];
    const dots = generated.map(point => circle(point, 'sample-synthetic', 4.2, newPoints));
    const nearLines = neighbors[anchor].map(index => segment(minority[anchor], minority[index], 'neighbor-line'));
    const selection = segment(minority[example.start], minority[example.end], 'selected-line');
    const anchorRing = ring(minority[anchor]);
    const isolatedRing = ring(minority[isolated], 'risk');
    const riskRings = generated
      .filter(point => point.start === isolated || point.end === isolated)
      .map(point => ring(point, 'risk'));

    function showSegment(point) {
      segment(minority[point.start], minority[point.end], '', selection);
      show(selection);
    }

    return {
      reset() { [...dots, ...nearLines, selection, anchorRing, isolatedRing, ...riskRings].forEach(node => show(node, false)); },
      steps: [
        initialStep,
        {
          t: '2. 查找同类近邻',
          d: '圈出一个坏样本，在其余坏样本中找距离最近的 5 个。虚线连接的是可用于插值的邻居。',
          tex: 'k=5',
          run: () => {
            show(anchorRing);
            return reveal(nearLines, k, 230, line => show(line));
          },
        },
        {
          t: '3. 在连线上插值',
          d: '从这 5 个近邻中随机挑一个。沿两点之间的线段取一个位置，生成一个合成坏样本，图中画为空心圈。',
          tex: '\\mathbf x_{\\mathrm{new}}=\\mathbf x_i+\\lambda(\\mathbf x_j-\\mathbf x_i),\\quad\\lambda\\sim U(0,1)',
          narrowTex: '\\begin{gathered}\\mathbf x_{\\mathrm{new}}=\\mathbf x_i+\\lambda(\\mathbf x_j-\\mathbf x_i)\\\\\\lambda\\sim U(0,1)\\end{gathered}',
          run() {
            show(anchorRing);
            showSegment(example);
            schedule(() => {
              show(dots[anchor]);
              counts(majorityCount, minorityCount + 1);
              message('本次 λ = ' + example.lambda.toFixed(2) + '，表示从起点朝选中的邻居前进约 ' + Math.round(example.lambda * 100) + '%。');
            }, 550);
            return 1500;
          },
        },
        {
          t: '4. 重复生成直到目标数量',
          d: '示例让坏样本轮流成为起点，重复选邻居和插值，一共生成 48 个新点。',
          run() {
            const duration = reveal(generated, changedCount, 95, (point, index) => {
              showSegment(point);
              show(dots[index]);
              counts(majorityCount, minorityCount + index + 1);
            });
            schedule(() => show(selection, false), duration);
            return duration;
          },
        },
        {
          t: '5. 观察异常近邻的影响',
          d: '左侧有一个坏样本混在好样本堆里。若用它参与插值，线段可能穿过好样本区域，给模型引入更多类别重叠。',
          run() {
            dots.forEach(dot => show(dot));
            counts(majorityCount, majorityCount);
            schedule(() => show(isolatedRing), 250);
            schedule(() => {
              riskRings.forEach(mark => show(mark));
              message('红圈标出离群点及与它有关的 ' + riskRings.length + ' 个合成点。');
            }, 650);
            return 1500;
          },
        },
      ],
    };
  });
})();
