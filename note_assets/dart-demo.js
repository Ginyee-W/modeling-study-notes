(() => {
  'use strict';

  const demo = document.getElementById('dtdemo');
  if (!demo) return;

  const stage = demo.querySelector('.stage');
  const summary = demo.querySelector('.grp');
  const cards = [...summary.querySelectorAll('.box')];
  const note = demo.querySelector('.note');
  const equation = demo.querySelector('.equation');
  const title = demo.querySelector('.dt-title');
  const description = demo.querySelector('.desc');
  const progress = demo.querySelector('.dots');
  const previous = demo.querySelector('[data-k="prev"]');
  const play = demo.querySelector('[data-k="play"]');
  const next = demo.querySelector('[data-k="next"]');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const oldWeights = [0.045, 0.05, 0.055, 0.06, 0.065, 0.07, 0.075, 0.08, 0.09, 0.10];
  const dropped = new Set([0, 5]);
  const learningRate = 0.1;
  const dropCount = dropped.size;
  const newWeight = learningRate / (dropCount + 1);
  const oldScale = dropCount / (dropCount + 1);
  const formatWeight = weight => weight.toFixed(3);

  const trees = [...oldWeights, newWeight].map((weight, index) => {
    const isNew = index === oldWeights.length;
    const tree = document.createElement('div');
    tree.className = isNew ? 'tree new' : 'tree';
    const bar = document.createElement('div');
    bar.className = 'tree-bar';
    const value = document.createElement('span');
    value.className = 'tree-weight';
    const name = document.createElement('span');
    name.className = 'tree-name';
    name.textContent = isNew ? '新树' : 'T' + (index + 1);
    bar.append(value);
    tree.append(bar, name);
    stage.append(tree);
    return { tree, bar, value, weight };
  });
  const newTree = trees.at(-1);
  const oldTrees = trees.slice(0, -1);

  function paint(tree, weight = tree.weight) {
    tree.bar.style.height = (weight * 1050) + 'px';
    tree.value.textContent = formatWeight(weight);
  }

  const stepTimers = [];
  let playbackTimer;
  let current = 0;
  let playing = false;

  function animate(action, delay) {
    if (reducedMotion.matches) action();
    else stepTimers.push(setTimeout(action, delay));
  }

  function showDrop() {
    oldTrees.forEach(tree => tree.tree.classList.add('show'));
    dropped.forEach(index => oldTrees[index].tree.classList.add('dropped'));
    cards[0].classList.add('show');
  }

  const steps = [
    {
      title: '1. 已有树的权重',
      description: '假设当前已有 10 棵树。柱高是树的权重，实际打分还要乘上样本落入的叶子输出。',
      note: '这里 F₀ 是初始分数，fₜ 是未乘权重的树输出。',
      tex: 'F(x_i)=F_0+\\sum_{t=1}^{10}w_t f_t(x_i)',
      duration: 2200,
      run() {
        oldTrees.forEach((tree, index) => animate(() => tree.tree.classList.add('show'), 200 + index * 150));
      }
    },
    {
      title: '2. 暂时移出旧树',
      description: '本轮随机抽中 T1 和 T6。虚线标出暂时退出梯度计算的两棵树。',
      note: 'k 是本轮实际被移出的树数。',
      tex: '\\mathcal D=\\{1,6\\},\\qquad k=2',
      duration: 1800,
      run() {
        oldTrees.forEach(tree => tree.tree.classList.add('show'));
        [...dropped].forEach((index, order) => {
          animate(() => oldTrees[index].tree.classList.add('dropped'), 400 + order * 500);
        });
        animate(() => cards[0].classList.add('show'), 1000);
      }
    },
    {
      title: '3. 用剩余树计算导数',
      description: '先用剩下 8 棵树得到原始分数，再在这个分数上计算损失对原始分数的导数。每条样本的变化由被移出树的贡献和损失函数决定。',
      tex: '\\begin{gathered}F_{-\\mathcal D}(x_i)=F_0+\\sum_{t\\notin\\mathcal D}w_t f_t(x_i)\\\\[6pt]' +
        'g_i=\\left.\\frac{\\partial L(y_i,F)}{\\partial F}\\right|_{F=F_{-\\mathcal D}(x_i)}\\end{gathered}',
      narrowTex: '\\begin{gathered}\\begin{aligned}F_{-\\mathcal D}(x_i)&=F_0\\\\[4pt]' +
        '&\\quad+\\sum_{t\\notin\\mathcal D}w_t f_t(x_i)\\end{aligned}\\\\[8pt]' +
        'g_i=\\left.\\frac{\\partial L(y_i,F)}{\\partial F}\\right|_{F=F_{-\\mathcal D}(x_i)}\\end{gathered}',
      duration: 1400,
      run: showDrop
    },
    {
      title: '4. 拟合并缩放新树',
      description: '用本轮的导数建新树。LightGBM 默认 DART 将新树的未缩放输出乘以学习率除以 (1 + k)。',
      tex: 'w_{11}=\\frac{\\eta}{1+k}=\\frac{0.1}{3}\\approx0.033',
      narrowTex: '\\begin{aligned}w_{11}&=\\frac{\\eta}{1+k}\\\\[6pt]&=\\frac{0.1}{3}\\approx0.033\\end{aligned}',
      duration: 1600,
      run() {
        showDrop();
        animate(() => {
          newTree.tree.classList.add('show');
          cards[1].classList.add('show');
        }, 400);
      }
    },
    {
      title: '5. 放回并缩放旧树',
      description: '把 T1 和 T6 放回模型，同时缩小它们的权重。其余旧树保持原权重，本轮模型现在包含 11 棵树。',
      tex: 'w_t^{\\mathrm{new}}=\\frac{k}{k+1}w_t=\\frac{2}{3}w_t\\quad(t\\in\\mathcal D)',
      narrowTex: '\\begin{gathered}w_t^{\\mathrm{new}}=\\frac{k}{k+1}w_t=\\frac{2}{3}w_t\\\\[6pt](t\\in\\mathcal D)\\end{gathered}',
      duration: 1800,
      run() {
        showDrop();
        newTree.tree.classList.add('show');
        cards[1].classList.add('show');
        animate(() => {
          const changes = [];
          dropped.forEach(index => {
            const tree = oldTrees[index];
            const scaled = tree.weight * oldScale;
            paint(tree, scaled);
            tree.tree.classList.remove('dropped');
            tree.tree.classList.add('rescaled');
            changes.push('T' + (index + 1) + ' ' + formatWeight(tree.weight) + ' → ' + formatWeight(scaled));
          });
          cards[2].classList.add('show');
          note.textContent = changes.join('，');
        }, 500);
      }
    }
  ];

  // Prepare display math before the page's initial MathJax typesetting.
  const formulas = steps.map(step => {
    const block = document.createElement('div');
    if (step.narrowTex) {
      for (const [layout, tex] of [['wide', step.tex], ['narrow', step.narrowTex]]) {
        const variant = document.createElement('div');
        variant.className = 'equation-' + layout;
        variant.textContent = '\\[' + tex + '\\]';
        block.append(variant);
      }
    } else {
      block.textContent = '\\[' + step.tex + '\\]';
    }
    block.hidden = true;
    equation.append(block);
    return block;
  });

  const buttons = steps.map((step, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'dot';
    button.setAttribute('aria-label', step.title);
    button.addEventListener('click', () => selectStep(index));
    progress.append(button);
    return button;
  });

  function setPlaying(value) {
    playing = value;
    play.textContent = playing ? '❚❚ 暂停' : '▶ 播放';
    if (!playing) clearTimeout(playbackTimer);
  }

  function go(index) {
    clearTimeout(playbackTimer);
    stepTimers.splice(0).forEach(clearTimeout);
    current = index;
    const step = steps[index];
    title.textContent = step.title;
    description.textContent = step.description;
    note.textContent = step.note || '';
    previous.disabled = index === 0;
    next.disabled = index === steps.length - 1;
    buttons.forEach((button, i) => {
      button.classList.toggle('on', i <= index);
      if (i === index) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
      formulas[i].hidden = i !== index;
    });
    trees.forEach(tree => {
      tree.tree.classList.remove('show', 'dropped', 'rescaled');
      paint(tree);
    });
    summary.hidden = index === 0;
    cards.forEach(card => card.classList.remove('show'));
    step.run();

    if (playing) {
      playbackTimer = setTimeout(() => {
        if (index < steps.length - 1) go(index + 1);
        else setPlaying(false);
      }, step.duration + 1800);
    }
  }

  const autoplay = new IntersectionObserver(([entry]) => {
    if (!entry?.isIntersecting) return;
    autoplay.disconnect();
    setPlaying(true);
    go(0);
  });

  function cancelAutoplay() {
    autoplay.takeRecords();
    autoplay.disconnect();
  }

  function selectStep(index) {
    cancelAutoplay();
    setPlaying(false);
    go(index);
  }

  previous.addEventListener('click', () => selectStep(current - 1));
  next.addEventListener('click', () => selectStep(current + 1));
  play.addEventListener('click', () => {
    cancelAutoplay();
    if (playing) return setPlaying(false);
    setPlaying(true);
    go(current === steps.length - 1 ? 0 : current);
  });
  go(0);
  if (!reducedMotion.matches) autoplay.observe(progress);
})();
