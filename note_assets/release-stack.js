(() => {
  'use strict';

  const stack = document.querySelector('#changelog .release-stack');
  if (!stack) return;

  const stage = stack.querySelector('.release-stage');
  const cards = [...stack.querySelectorAll('.release-card')];
  if (cards.length < 2) return;

  const headings = cards.map(card => card.querySelector('h3'));
  const rail = stack.querySelector('.release-rail');
  const announcement = stack.querySelector('.release-announcement');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const wrap = index => (index + cards.length) % cards.length;
  let current = 0;
  let motion;

  function render() {
    cards.forEach((card, index) => {
      const depth = wrap(index - current);
      const front = depth === 0;
      card.style.setProperty('--depth', Math.min(depth, 3));
      card.style.zIndex = 100 - Math.min(depth, 4);
      card.style.opacity = depth > 3 ? 0 : 1 - depth * 0.1;
      card.style.pointerEvents = depth > 3 ? 'none' : '';
      card.querySelector('.release-content').inert = !front;
      if (front) card.removeAttribute('aria-hidden');
      else card.setAttribute('aria-hidden', 'true');
    });
    announcement.textContent = '版本 ' + headings[current].textContent.trim();
  }

  function select(index, direction) {
    if (index === current) return;
    const outgoing = cards[current];
    const incoming = cards[index];
    const forward = direction === undefined ? wrap(index - current) <= cards.length / 2 : direction > 0;
    motion?.cancel();
    const frontFrame = { transform: 'translateY(0)', opacity: 1, zIndex: 200 };
    const awayFrame = { transform: 'translateY(-85%) rotate(-6deg)', opacity: 0, zIndex: 200 };
    current = index;
    render();
    if (!reduceMotion.matches) {
      const card = forward ? outgoing : incoming;
      motion = card.animate(forward ? [frontFrame, awayFrame] : [awayFrame, frontFrame], {
        duration: 320,
        easing: 'cubic-bezier(.3,.7,.3,1)'
      });
    }
  }

  function flip(direction) {
    select(wrap(current + direction), direction);
  }

  rail.querySelectorAll('[data-release-direction]').forEach(button => {
    button.addEventListener('click', () => flip(Number(button.dataset.releaseDirection)));
  });
  stage.addEventListener('keydown', event => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    flip(event.key === 'ArrowDown' ? 1 : -1);
  });

  // Keep the notebook scrollable when the pointer is over an unfocused stack.
  let wheelDistance = 0;
  let wheelReset;
  stage.addEventListener('wheel', event => {
    if (document.activeElement !== stage || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    event.preventDefault();
    const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.clientHeight : 1;
    wheelDistance += event.deltaY * scale;
    clearTimeout(wheelReset);
    wheelReset = setTimeout(() => { wheelDistance = 0; }, 180);
    if (Math.abs(wheelDistance) >= 50) {
      flip(wheelDistance > 0 ? 1 : -1);
      wheelDistance = 0;
    }
  }, { passive: false });

  let drag = null;
  stage.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary || !event.target.closest('.release-card') ||
        event.target.closest('a, button, input')) return;
    drag = { pointerId: event.pointerId, startY: event.clientY, flipped: false };
    stage.focus({ preventScroll: true });
    stage.setPointerCapture(event.pointerId);
  });

  stage.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const distance = event.clientY - drag.startY;
    if (Math.abs(distance) > 6) stage.classList.add('is-dragging');
    if (!drag.flipped && Math.abs(distance) >= 36) {
      drag.flipped = true;
      flip(distance < 0 ? 1 : -1);
    }
  });

  function endDrag(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    drag = null;
    stage.classList.remove('is-dragging');
  }
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  stage.addEventListener('lostpointercapture', endDrag);

  function versionAtHash() {
    return headings.findIndex(heading => '#' + heading.id === location.hash);
  }
  window.addEventListener('hashchange', () => {
    const index = versionAtHash();
    if (index >= 0) select(index);
  });

  current = Math.max(0, versionAtHash());
  stage.tabIndex = 0;
  stage.setAttribute('role', 'group');
  stage.setAttribute('aria-label', '更新版本卡片');
  render();
  stack.classList.add('is-ready');
  rail.hidden = false;
})();
