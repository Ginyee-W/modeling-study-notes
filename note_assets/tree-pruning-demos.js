(() => {
  'use strict';

  // Both supplied demos use the same full tree, with illustrative gains.
  const samples = [0, 200, 116, 84, 58, 58, 62, 22, 29, 29, 27, 31, 40, 22, 12, 10];
  const gains = [0, 8, 0.2, 2.4, 3.5, 3, 0.4, 1.5];
  const ids = [...samples.keys()].slice(1);
  const splitIds = ids.slice(0, gains.length - 1);
  const children = id => [id * 2, id * 2 + 1];
  const canSplit = id => id < gains.length;
  const depth = id => Math.floor(Math.log2(id));
  const gainText = id => gains[id].toFixed(1);
  const full = Object.fromEntries(ids.map(id => [id, canSplit(id) ? 'split' : 'leaf']));

  function outcome(state) {
    const leafCount = ids.filter(id => state[id] === 'leaf').length;
    const gainTotal = splitIds.reduce((total, id) => total + (state[id] === 'split' ? gains[id] : 0), 0);
    return '保留 ' + leafCount + ' 个叶子，保留分裂的增益合计 ' + gainTotal.toFixed(1) + '。';
  }

  function grow(check) {
    const state = {1: 'leaf'};
    const frames = [{state: {...state}}];
    for (const id of splitIds) {
      if (!state[id]) continue;
      const reason = check(id);
      if (reason) {
        frames.push({state: {...state}, highlight: id, mark: 'cut', reason});
        continue;
      }
      state[id] = 'split';
      for (const child of children(id)) state[child] = 'leaf';
      frames.push({state: {...state}, highlight: id, mark: 'keep'});
    }
    return {state, frames};
  }

  function prune(threshold) {
    const state = {...full};
    const frames = [{state: {...state}}];
    for (const id of [...splitIds].reverse()) {
      const kids = children(id);
      if (!kids.every(child => state[child] === 'leaf')) continue;
      const keep = gains[id] >= threshold;
      const comparison = gainText(id) + (keep ? ' ≥ ' : ' < ') + threshold;
      frames.push({
        state: {...state}, highlight: id, mark: keep ? 'keep' : 'check',
        reason: '当前分裂增益 ' + comparison + (keep ? '，保留分裂。' : '，准备合并。'),
      });
      if (keep) continue;
      state[id] = 'leaf';
      frames.push({
        state: {...state, [kids[0]]: 'ghost', [kids[1]]: 'ghost'}, highlight: id, mark: 'cut',
        reason: '移除两个子叶，把原节点变为一个叶子。',
      });
      for (const child of kids) delete state[child];
      frames.push({state: {...state}, highlight: id, mark: 'cut'});
    }
    return {state, frames};
  }

  const unrestricted = grow(() => '');
  const byDepth = grow(id => depth(id) >= 2 ? '节点深度已到 2，保留为叶子。' : '');
  const bySamples = grow(id => {
    const counts = children(id).map(child => samples[child]);
    return Math.min(...counts) < 20 ? '分裂后的子节点分别有 ' + counts.join(' 和 ') + ' 个样本，低于下限 20。' : '';
  });
  const byGain = grow(id => gains[id] < 1 ? '候选增益 ' + gainText(id) + ' < 1，保留为叶子。' : '');
  const postAtOne = prune(1);
  const postAtFour = prune(4);

  function mountDemo(root, buildSteps) {
    if (!root) return;
    const { mount, stepTimers } = window.NoteGuidedDemo;
    const timers = stepTimers();
    const svg = root.querySelector('svg');
    const note = root.querySelector('.note');
    const rule = root.querySelector('.pruning-rule');
    const y = [30, 97, 164, 231];

    function x(id) {
      if (!canSplit(id)) return 53 + (id - 8) * 82;
      const [left, right] = children(id);
      return (x(left) + x(right)) / 2;
    }

    function add(tag, attributes, parent = svg) {
      const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
      for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
      parent.append(element);
      return element;
    }

    const edges = new Map(ids.slice(1).map(id => {
      const parent = Math.floor(id / 2);
      return [id, add('line', {
        class: 'pruning-edge',
        x1: x(parent), y1: y[depth(parent)] + 17,
        x2: x(id), y2: y[depth(id)] - 17,
      })];
    }));

    const nodes = new Map(ids.map(id => {
      const top = y[depth(id)];
      const center = x(id);
      const group = add('g', {class: 'pruning-node', 'data-node': id});
      add('rect', {x: center - 36, y: top - 17, width: 72, height: 34, rx: 7}, group);
      const title = add('text', {class: 'node-title', x: center, y: top - 2}, group);
      const detail = add('text', {x: center, y: top + 12}, group);
      return [id, {group, title, detail}];
    }));

    function render(state, highlight, mark) {
      for (const [id, {group, title, detail}] of nodes) {
        const kind = state[id];
        group.toggleAttribute('hidden', !kind);
        group.setAttribute('class', ['pruning-node', kind || '', id === highlight ? mark : ''].join(' '));
        const showsGain = canSplit(id) && (kind === 'split' || kind === 'ghost');
        title.textContent = showsGain ? '增益 ' + gainText(id) : '叶子';
        detail.textContent = '样本 ' + samples[id];
        const edge = edges.get(id);
        if (edge) {
          edge.toggleAttribute('hidden', !kind);
          edge.classList.toggle('ghost', kind === 'ghost');
        }
      }
    }

    function reset() {
      timers.clear();
      render({1: 'leaf'});
    }

    function animate(label, result, interval, summary = outcome(result.state)) {
      rule.textContent = label;
      render(result.frames[0].state);
      result.frames.forEach((frame, index) => timers.run(() => {
        render(frame.state, frame.highlight, frame.mark);
        if (frame.reason) note.textContent = frame.reason;
      }, 250 + index * interval));
      const duration = 250 + result.frames.length * interval;
      timers.run(() => { note.textContent = summary; }, duration);
      return duration;
    }

    function compare(label, initial, final, highlight, mark, summary) {
      rule.textContent = label;
      render(initial);
      timers.run(() => {
        render(final, highlight, mark);
        note.textContent = summary;
      }, 350);
      return 1400;
    }

    mount(root, buildSteps(animate, compare), reset);
  }

  mountDemo(document.getElementById('ppdemo'), (animate, compare) => [
    {
      t: '1. 先看未受限的分裂',
      d: '在示例允许的三层内继续分裂，最终得到 8 个叶子。最小叶子只剩 10 个样本。',
      run: () => animate('对照组 · 最大深度 3', unrestricted, 320, '保留 8 个叶子。最小的叶子有 10 个样本。'),
    },
    {
      t: '2. 限制深度',
      d: '根节点深度为 0。达到深度 2 的节点直接成为叶子，第三层不会生长。',
      tex: 'd_t\\ge d_{\\max}\\ \\Longrightarrow\\ \\text{停止分裂}',
      run: () => animate('最大深度 2', byDepth, 420, '深度 2 的 4 个节点成为叶子。'),
    },
    {
      t: '3. 限制叶子样本量',
      d: '每个新叶子至少需要 20 个样本。右下节点若继续分裂，两个孩子只剩 12 和 10 个样本，因此保留为一个叶子。',
      tex: '\\min(n_L,n_R)<n_{\\min}\\ \\Longrightarrow\\ \\text{拒绝切分}',
      narrowTex: '\\begin{gathered}\\min(n_L,n_R)<n_{\\min}\\\\\\Longrightarrow\\ \\text{拒绝切分}\\end{gathered}',
      run: () => animate('最少叶子样本数 20', bySamples, 430, '含 22 个样本的右下节点停止生长。最终保留 7 个叶子。'),
    },
    {
      t: '4. 检查分裂增益',
      d: '每次分裂前检查当前切分的增益。阈值设为 1，增益只有 0.2 和 0.4 的两个候选都被拒绝。',
      tex: '\\Delta_t<\\gamma\\ \\Longrightarrow\\ \\text{拒绝切分}',
      run: () => animate('最小分裂增益 γ = 1', byGain, 560),
    },
    {
      t: '5. 回看未生长的分支',
      d: '左侧深度 1 的节点当时只有 0.2 的增益。虚线显示如果允许它分裂，下面还有增益为 3.5 和 3.0 的两个候选。',
      run: () => compare('最小分裂增益 γ = 1', byGain.state, {
        ...byGain.state, 4: 'ghost', 5: 'ghost', 8: 'ghost', 9: 'ghost', 10: 'ghost', 11: 'ghost',
      }, 2, 'cut', '左侧节点在分裂前就停止，两个更有收益的后续切分没有机会被搜索。'),
    },
  ]);

  mountDemo(document.getElementById('podemo'), (animate, compare) => [
    {
      t: '1. 先长出初始树',
      d: '沿用上一段的三层示例树。这里暂时保留全部分裂，供后续自底向上检查。',
      run: () => animate('初始树 · 最大深度 3', unrestricted, 320),
    },
    {
      t: '2. 从末端检查分裂',
      d: '本例只检查两个孩子都已是叶子的节点。增益小于 1 时，把两个子叶合成一个。增益为 0.4 的分裂会被移除。',
      tex: '\\Delta_t<\\gamma\\ \\Longrightarrow\\ \\text{合并两个子叶}',
      narrowTex: '\\begin{gathered}\\Delta_t<\\gamma\\\\\\Longrightarrow\\ \\text{合并两个子叶}\\end{gathered}',
      run: () => animate('剪枝门槛 γ = 1', postAtOne, 620),
    },
    {
      t: '3. 保留有用的后续分裂',
      d: '左侧父节点的增益只有 0.2，但增益为 3.5 和 3.0 的两个子节点仍然有分支。按本例的规则，此时父节点尚不具备合并条件。',
      run: () => compare('剪枝门槛 γ = 1', postAtOne.state, postAtOne.state, 2, 'keep', outcome(postAtOne.state)),
    },
    {
      t: '4. 提高门槛',
      d: '门槛调到 4，最下面的分裂先被移除。子节点变为叶子后，它们的父节点也可以接受检查，最终保留根节点的分裂。',
      run: () => animate('剪枝门槛 γ = 4', postAtFour, 415, '保留增益 8.0 的根分裂，最终剩 2 个叶子。'),
    },
    {
      t: '5. 对照同一门槛的结果',
      d: '在这组假设增益下，预剪枝省下了左侧分支的搜索，后剪枝保留了左侧分支里有收益的后续切分。两种树的泛化表现需要看验证数据。',
      run: () => compare('剪枝门槛 γ = 1', byGain.state, postAtOne.state, 2, 'keep',
        '预剪枝：' + outcome(byGain.state) + '后剪枝：' + outcome(postAtOne.state)),
    },
  ]);
})();
