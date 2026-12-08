(() => {
  'use strict';

  const root = document.getElementById('bodemo');
  if (!root) return;

  const { mount, stepTimers } = window.NoteGuidedDemo;
  const timers = stepTimers();
  const svg = root.querySelector('svg');
  const note = root.querySelector('.note');
  const svgNamespace = 'http://www.w3.org/2000/svg';
  const trialBudget = 8;
  const margin = 0.002;
  const grid = Array.from({length: 201}, (_, i) => -3 + i * 2.5 / 200);

  // The supplied demo uses a simulated objective and an RBF kernel.
  const objective = x => 0.70 + 0.08 * Math.exp(-(((x + 1.3) / 0.35) ** 2))
    + 0.045 * Math.exp(-(((x + 2.4) / 0.3) ** 2)) - 0.015 * (x + 1.5) ** 2;
  const kernel = (a, b) => 0.0016 * Math.exp(-0.5 * (((a - b) / 0.35) ** 2));

  function cholesky(matrix) {
    const lower = matrix.map(row => row.map(() => 0));
    for (let i = 0; i < matrix.length; i++) {
      for (let j = 0; j <= i; j++) {
        let value = matrix[i][j];
        for (let k = 0; k < j; k++) value -= lower[i][k] * lower[j][k];
        lower[i][j] = i === j ? Math.sqrt(value) : value / lower[j][j];
      }
    }
    return lower;
  }

  function solve(lower, values) {
    const forward = [];
    const solution = [];
    for (let i = 0; i < lower.length; i++) {
      let value = values[i];
      for (let k = 0; k < i; k++) value -= lower[i][k] * forward[k];
      forward[i] = value / lower[i][i];
    }
    for (let i = lower.length - 1; i >= 0; i--) {
      let value = forward[i];
      for (let k = i + 1; k < lower.length; k++) value -= lower[k][i] * solution[k];
      solution[i] = value / lower[i][i];
    }
    return solution;
  }

  const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);

  function posterior(inputs, scores) {
    const center = scores.reduce((sum, score) => sum + score, 0) / scores.length;
    const lower = cholesky(inputs.map((a, i) => inputs.map((b, j) => kernel(a, b) + (i === j ? 1e-7 : 0))));
    const weights = solve(lower, scores.map(score => score - center));
    return grid.map(input => {
      const covariance = inputs.map(sample => kernel(input, sample));
      const mean = center + dot(covariance, weights);
      const variance = Math.max(1e-10, kernel(input, input) - dot(covariance, solve(lower, covariance)));
      return [mean, Math.sqrt(variance)];
    });
  }

  function normalCdf(z) {
    const x = z / Math.SQRT2;
    const t = 1 / (1 + 0.3275911 * Math.abs(x));
    const polynomial = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
    return 0.5 * (1 + Math.sign(x) * (1 - polynomial * Math.exp(-x * x)));
  }

  const normalPdf = z => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);

  function buildRounds() {
    const inputs = [16, 88, 176].map(index => grid[index]);
    const scores = inputs.map(objective);
    const rounds = [];
    while (inputs.length <= trialBudget) {
      const prediction = posterior(inputs, scores);
      const best = Math.max(...scores);
      const improvement = prediction.map(([mean, std], i) => {
        if (inputs.includes(grid[i])) return 0;
        const delta = mean - best - margin;
        const z = delta / std;
        return Math.max(0, delta * normalCdf(z) + std * normalPdf(z));
      });
      const nextIndex = improvement.indexOf(Math.max(...improvement));
      rounds.push({inputs: [...inputs], scores: [...scores], prediction, best, improvement, nextIndex});
      if (inputs.length === trialBudget) break;
      inputs.push(grid[nextIndex]);
      scores.push(objective(grid[nextIndex]));
    }
    return rounds;
  }

  const rounds = buildRounds();
  const first = rounds[0];
  const last = rounds.at(-1);
  const scoreText = value => value.toFixed(3);
  const rate = input => (10 ** input).toFixed(4).replace(/0+$/, '');

  function add(tag, attributes, label, parent = svg) {
    const element = document.createElementNS(svgNamespace, tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    if (label) element.textContent = label;
    parent.append(element);
    return element;
  }

  const left = 60;
  const right = 620;
  const aucBaseline = 180;
  const eiBaseline = 268;
  const eiHeight = 48;
  const plotX = x => left + (x + 3) / 2.5 * (right - left);
  const plotY = value => aucBaseline - (value - 0.62) / 0.2 * 145;

  add('line', {class:'ax', x1:left, x2:right, y1:aucBaseline, y2:aucBaseline});
  add('line', {class:'ax', x1:left, x2:right, y1:eiBaseline, y2:eiBaseline});
  for (const input of [-3, -2.5, -2, -1.5, -1, -0.5]) {
    add('text', {class:'tx', x:plotX(input), y:eiBaseline + 15, 'text-anchor':'middle'}, rate(input));
  }
  add('text', {class:'tx', x:right, y:eiBaseline + 31, 'text-anchor':'end'}, '学习率（对数刻度）');
  for (const value of [0.65, 0.70, 0.75, 0.80]) {
    add('text', {class:'tx', x:left - 8, y:plotY(value) + 4, 'text-anchor':'end'}, value.toFixed(2));
  }
  add('text', {class:'tx', x:left, y:21}, '验证集 AUC');

  const clipped = add('g', {'clip-path':'url(#bo-chart-clip)'});
  const band = add('polygon', {class:'band fade'}, null, clipped);
  const mean = add('polyline', {class:'mean fade'}, null, clipped);
  const truth = add('polyline', {class:'truth fade', points:grid.map(x => [plotX(x), plotY(objective(x))].join(',')).join(' ')}, null, clipped);
  const acquisition = add('g', {class:'fade'});
  add('text', {class:'tx', x:left, y:205}, '期望提升 EI（本轮峰值归一化）', acquisition);
  const eiCurve = add('polygon', {class:'ei'}, null, acquisition);
  const nextLine = add('line', {class:'nx', y1:212, y2:eiBaseline}, null, acquisition);
  const nextPoint = add('circle', {class:'nxd', r:4.5, cy:eiBaseline - eiHeight}, null, acquisition);
  const points = add('g', {class:'trial-points'});

  add('circle', {class:'pt', cx:181, cy:17, r:5});
  add('text', {class:'lg', x:192, y:21}, '已试参数');
  const gpLegend = add('g', {class:'fade'});
  add('line', {class:'mean', x1:266, x2:280, y1:17, y2:17}, null, gpLegend);
  add('text', {class:'lg', x:288, y:21}, '代理均值', gpLegend);
  add('rect', {class:'band', x:368, y:11, width:14, height:12}, null, gpLegend);
  add('text', {class:'lg', x:390, y:21}, '均值 ± 2σ', gpLegend);
  const truthLegend = add('g', {class:'fade'});
  add('line', {class:'truth', x1:491, x2:505, y1:17, y2:17}, null, truthLegend);
  add('text', {class:'lg', x:513, y:21}, '模拟目标', truthLegend);

  function addTrial(round, index, isNew) {
    add('circle', {
      class: isNew ? 'pt new' : 'pt',
      cx: plotX(round.inputs[index]),
      cy: plotY(round.scores[index]),
      r: 6,
    }, null, points);
  }

  function draw(round, {gp = false, ei = false, revealTruth = false, newLast = false} = {}) {
    if (gp) {
      const upper = round.prediction.map(([m, s], i) => [plotX(grid[i]), plotY(m + 2 * s)].join(','));
      const lower = round.prediction.map(([m, s], i) => [plotX(grid[i]), plotY(m - 2 * s)].join(','));
      band.setAttribute('points', upper.concat(lower.reverse()).join(' '));
      mean.setAttribute('points', round.prediction.map(([m], i) => [plotX(grid[i]), plotY(m)].join(',')).join(' '));
    }
    if (ei) {
      const peak = round.improvement[round.nextIndex] || 1;
      const curve = round.improvement.map((value, i) => [plotX(grid[i]), eiBaseline - value / peak * eiHeight].join(','));
      eiCurve.setAttribute('points', [[left, eiBaseline].join(','), ...curve, [right, eiBaseline].join(',')].join(' '));
      const selected = plotX(grid[round.nextIndex]);
      nextLine.setAttribute('x1', selected);
      nextLine.setAttribute('x2', selected);
      nextPoint.setAttribute('cx', selected);
    }
    for (const element of [band, mean, gpLegend]) element.classList.toggle('show', gp);
    for (const element of [truth, truthLegend]) element.classList.toggle('show', revealTruth);
    acquisition.classList.toggle('show', ei);
    points.replaceChildren();
    round.inputs.forEach((_, i) => addTrial(round, i, newLast && i === round.inputs.length - 1));
  }

  const steps = [
    {
      t: '1. 初始试验',
      d: '只搜索学习率，先评估 3 个预设值。橙点代表已经拿到的模拟验证 AUC。',
      run() {
        points.replaceChildren();
        first.inputs.forEach((_, i) => timers.run(() => addTrial(first, i, false), 300 + i * 400));
        timers.run(() => { note.textContent = '初始 3 次试验的最佳 AUC 为 ' + scoreText(first.best) + '。'; }, 1100);
        return 1600;
      },
    },
    {
      t: '2. 拟合高斯过程',
      d: '蓝线是给定已有试验后的预测均值。蓝色带表示均值上下各两个标准差，带越宽，代理模型在该处越不确定。',
      tex: 'f(x)\\mid\\mathcal D_t\\sim\\mathcal N(\\mu_t(x),\\sigma_t^2(x))',
      run() {
        draw(first);
        timers.run(() => draw(first, {gp: true}), 300);
        return 1200;
      },
    },
    {
      t: '3. 计算期望提升',
      d: '用 EI 给候选打分。均值较高或仍有较大不确定性的候选可能得到更高 EI，绿色标记指向本轮建议验证的学习率。',
      tex: '\\mathrm{EI}_t(x)=\\mathbb E[(f(x)-f_t^\\star-\\xi)_+\\mid\\mathcal D_t]',
      narrowTex: '\\begin{aligned}\\mathrm{EI}_t(x)&=\\mathbb E[\\,I_t(x)\\mid\\mathcal D_t\\,]\\\\I_t(x)&=(f(x)-f_t^\\star-\\xi)_+\\end{aligned}',
      run() {
        draw(first, {gp: true});
        timers.run(() => {
          draw(first, {gp: true, ei: true});
          note.textContent = '下一次试验的学习率为 ' + rate(grid[first.nextIndex]) + '。';
        }, 300);
        return 1200;
      },
    },
    {
      t: '4. 评估并更新',
      d: '评估选中的学习率，把实际观测加入试验记录，再更新预测和 EI。初始 3 次之后再做 5 次，达到预算即停止。',
      tex: 'x_{t+1}=\\arg\\max_{x\\in\\mathcal C_t}\\mathrm{EI}_t(x)',
      run() {
        draw(first, {gp: true, ei: true});
        rounds.slice(1).forEach((round, i) => timers.run(() => {
          draw(round, {gp: true, ei: round !== last, newLast: true});
          note.textContent = '第 ' + round.inputs.length + ' 次试验，学习率 ' + rate(round.inputs.at(-1))
            + '，AUC ' + scoreText(round.scores.at(-1)) + '，当前最佳 ' + scoreText(round.best) + '。';
        }, 400 + i * 1500));
        return 400 + (rounds.length - 1) * 1500;
      },
    },
    {
      t: '5. 汇总最佳试验',
      d: '对照 8 次试验中最好的 AUC 与模拟目标曲线。真实调参只能看到已评估的结果。',
      run() {
        draw(last, {gp: true});
        timers.run(() => {
          draw(last, {gp: true, revealTruth: true});
          const bestInput = last.inputs[last.scores.indexOf(last.best)];
          note.textContent = '最佳试验的学习率为 ' + rate(bestInput) + '，AUC 为 ' + scoreText(last.best)
            + '，模拟目标在候选网格上的最高值为 ' + scoreText(Math.max(...grid.map(objective))) + '。';
        }, 400);
        return 1400;
      },
    },
  ];

  mount(root, steps, () => {
    timers.clear();
    draw(first);
  });
})();
