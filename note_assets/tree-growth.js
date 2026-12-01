"use strict";

(() => {
  const gains = {
    R: 1.60, A: 0.80, B: 0.20, A1: 0.10, A2: 0.60,
    A11: 0.04, A12: 0.03, B1: 0.15, B2: 0.12,
    A21: 0.05, A22: 0.30, A221: 0.04, A222: 0.03,
  };
  const children = {
    R: ["A", "B"], A: ["A1", "A2"], B: ["B1", "B2"],
    A1: ["A11", "A12"], A2: ["A21", "A22"], A22: ["A221", "A222"],
  };
  // Horizontal position (%), depth from the root.
  const examples = {
    depthwise: {
      order: ["R", "A", "B", "A1"],
      positions: {
        R: [50, 0], A: [25, 1], B: [75, 1],
        A1: [13, 2], A2: [37, 2], B1: [63, 2], B2: [87, 2],
        A11: [11, 3], A12: [34, 3],
      },
    },
    leafwise: {
      order: ["R", "A", "A2", "A22"],
      positions: {
        R: [49, 0], A: [29, 1], B: [79, 1],
        A1: [13, 2], A2: [45, 2], A21: [29, 3], A22: [60, 3],
        A221: [49, 4], A222: [73, 4],
      },
    },
  };
  const rowY = depth => 30 + 64 * depth;
  const gainText = id => gains[id].toFixed(2);
  const svgNamespace = "http://www.w3.org/2000/svg";

  function mount(demo) {
    const policy = demo.dataset.treeGrowth;
    const { order, positions } = examples[policy];
    const notes = demo.querySelector(".growth-notes");
    const captions = [...notes.children];

    demo.insertAdjacentHTML("afterbegin", '<div class="growth-progress" role="group" aria-label="跳转到步骤"></div>'
      + '<div class="growth-heading"><strong data-growth-title></strong><span data-growth-status aria-live="polite"></span></div>'
      + '<div class="growth-tree" aria-hidden="true"><div class="growth-layer" hidden></div></div>'
      + '<div class="growth-summary"><span data-growth-rule></span><strong data-growth-count></strong></div>'
      + '<div class="growth-candidates" aria-label="当前候选叶子及增益"></div>');
    demo.insertAdjacentHTML("beforeend", '<div class="growth-controls" role="group" aria-label="动画播放控制">'
      + '<button type="button" data-growth-prev>◀ 上一步</button>'
      + '<button type="button" data-growth-play>▶ 播放</button>'
      + '<button type="button" data-growth-next>下一步 ▶</button></div>');

    const stage = demo.querySelector(".growth-tree");
    const layer = demo.querySelector(".growth-layer");
    const title = demo.querySelector("[data-growth-title]");
    const status = demo.querySelector("[data-growth-status]");
    const rule = demo.querySelector("[data-growth-rule]");
    const count = demo.querySelector("[data-growth-count]");
    const candidates = demo.querySelector(".growth-candidates");
    const progress = demo.querySelector(".growth-progress");
    const previous = demo.querySelector("[data-growth-prev]");
    const play = demo.querySelector("[data-growth-play]");
    const next = demo.querySelector("[data-growth-next]");

    const activeLeaves = new Set(["R"]);
    const steps = [...order, null].map(selected => {
      const leaves = [...activeLeaves].sort((a, b) => positions[a][1] - positions[b][1] || positions[a][0] - positions[b][0]);
      if (selected) {
        activeLeaves.delete(selected);
        children[selected].forEach(child => activeLeaves.add(child));
      }
      return { selected, leaves };
    });

    const height = rowY(Math.max(...Object.values(positions).map(([, depth]) => depth))) + 30;
    stage.style.height = height + "px";
    const branches = document.createElementNS(svgNamespace, "svg");
    stage.append(branches);

    const paths = new Map();
    for (const parent of order) {
      const [start, depth] = positions[parent];
      const y0 = rowY(depth) + 20;
      const y1 = rowY(depth + 1) - 20;
      for (const child of children[parent]) {
        const path = document.createElementNS(svgNamespace, "path");
        path.setAttribute("pathLength", "1");
        path.setAttribute("hidden", "");
        branches.append(path);
        paths.set(child, { path, start, end: positions[child][0], y0, y1 });
      }
    }
    const resize = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      for (const { path, start, end, y0, y1 } of paths.values()) {
        const x0 = width * start / 100;
        const x1 = width * end / 100;
        const middle = (y0 + y1) / 2;
        path.setAttribute("d", "M " + x0 + " " + y0 + " C " + x0 + " " + middle
          + ", " + x1 + " " + middle + ", " + x1 + " " + y1);
      }
    });
    resize.observe(stage);
    const nodes = new Map(Object.entries(positions).map(([id, [x, depth]]) => {
      const node = document.createElement("div");
      node.className = "growth-node";
      node.style.left = x + "%";
      node.style.top = rowY(depth) + "px";
      node.hidden = true;
      const label = document.createElement("strong");
      label.textContent = id === "R" ? "根 R" : id;
      const detail = document.createElement("span");
      node.append(label, detail);
      stage.append(node);
      return [id, { node, detail }];
    }));

    const buttons = captions.map((caption, step) => {
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-label", "第 " + (step + 1) + " 步 " + caption.dataset.title);
      button.addEventListener("click", () => selectStep(step));
      progress.append(button);
      return button;
    });
    let index = 0;
    let timer;

    function showStep(step) {
      index = step;
      const { selected, leaves } = steps[index];
      const internal = order.slice(0, index);
      for (const [id, { node, detail }] of nodes) {
        const isInternal = internal.includes(id);
        const visible = isInternal || leaves.includes(id);
        const kind = isInternal ? "internal" : id === selected ? "selected" : "leaf";
        node.dataset.kind = kind;
        detail.textContent = isInternal ? "已分裂" : "增益 " + gainText(id);
        node.hidden = !visible;
        paths.get(id)?.path.toggleAttribute("hidden", !visible);
      }
      const depth = selected && positions[selected][1];
      layer.hidden = policy !== "depthwise" || selected === null;
      if (!layer.hidden) layer.style.top = rowY(depth) + "px";
      rule.textContent = selected === null ? "叶子数达到上限"
        : policy === "depthwise" ? "优先处理深度 " + depth + " · 同层按节点编号排序" : "比较所有当前叶子";
      count.textContent = "叶子 " + leaves.length + " / " + steps.length;
      candidates.replaceChildren(...leaves.map(id => {
        const chip = document.createElement("span");
        chip.textContent = id + " · " + gainText(id) + (id === selected ? "　分裂" : "");
        chip.classList.toggle("is-selected", id === selected);
        return chip;
      }));
      title.textContent = captions[index].dataset.title;
      status.textContent = "第 " + (index + 1) + " / " + steps.length + " 步";
      captions.forEach((caption, position) => { caption.hidden = position !== index; });
      buttons.forEach((button, position) => {
        button.classList.toggle("is-reached", position <= index);
        if (position === index) button.setAttribute("aria-current", "step");
        else button.removeAttribute("aria-current");
      });
      previous.disabled = index === 0;
      next.disabled = index === steps.length - 1;
    }

    function pause() {
      window.clearInterval(timer);
      timer = undefined;
      play.textContent = index === steps.length - 1 ? "↻ 重播" : "▶ 播放";
    }

    function selectStep(step) {
      showStep(step);
      pause();
    }

    previous.addEventListener("click", () => selectStep(index - 1));
    next.addEventListener("click", () => selectStep(index + 1));
    play.addEventListener("click", () => {
      if (timer !== undefined) {
        pause();
        return;
      }
      if (index === steps.length - 1) showStep(0);
      play.textContent = "❚❚ 暂停";
      timer = window.setInterval(() => {
        showStep(index + 1);
        if (index === steps.length - 1) pause();
      }, 3000);
    });

    demo.classList.add("is-interactive");
    showStep(0);
  }

  document.querySelectorAll("[data-tree-growth]").forEach(mount);
})();
