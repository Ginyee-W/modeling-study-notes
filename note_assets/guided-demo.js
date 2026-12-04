window.NoteGuidedDemo = (() => {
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
    return select;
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

  return { mount, stepTimers };
})();
