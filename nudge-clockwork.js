(() => {
  'use strict';

  const canvas = document.querySelector('[data-clockwork]');
  const ctx = canvas?.getContext('2d');
  if (!ctx) return;
  const stage = canvas.parentElement;
  const button = document.querySelector('[data-clockwork-turn]');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const turn = Math.PI * 2;
  const unit = 4.4;
  const size = { width: 460, height: 370 };
  const oak = { teeth: 15, material: 'oak', pattern: 'compass', x: 220, y: 180, r: 15 * unit, phase: .09, direction: 1 };
  const train = [oak];

  function mesh(parent, teeth, material, pattern, axis) {
    const r = teeth * unit;
    const span = parent.r + r;
    const next = {
      teeth, material, pattern, r,
      x: parent.x + Math.cos(axis) * span,
      y: parent.y + Math.sin(axis) * span,
      phase: axis + Math.PI - (.5 - (axis - parent.phase) * parent.teeth / turn) * turn / teeth,
      direction: -parent.direction,
    };
    train.push(next);
    return next;
  }

  const circuit = mesh(oak, 10, 'circuit', 'ring', -.58);
  const brass = mesh(circuit, 7, 'brass', 'ring', .85);
  const glass = mesh(brass, 6, 'glass', 'punch', -.45);
  mesh(glass, 5, 'printed', 'spokes', 1.45);
  const paper = mesh(circuit, 6, 'watercolor', 'ring', -1.05);
  const lavender = mesh(paper, 6, 'lavender', 'spokes', -2.9);
  mesh(lavender, 6, 'acrylic', 'ring', 3.12);

  const clay = mesh(oak, 11, 'glazed', 'punch', 2.04);
  const cloth = mesh(clay, 7, 'dyed', 'slots', -2.5);
  const terracotta = mesh(cloth, 7, 'clay', 'spokes', -2.4);
  mesh(terracotta, 6, 'walnut', 'spokes', -1.05);

  const linocut = mesh(oak, 8, 'linocut', 'ring', .75);
  const stoneware = mesh(linocut, 7, 'stoneware', 'ring', .04);
  mesh(stoneware, 7, 'apricot', 'spokes', 1.34);

  let angle = 0;
  let startAngle = 0;
  let targetAngle = 0;
  let startTime;
  let frame = 0;
  const drawCog = createGearMaterialRenderer(schedule);

  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function dial() {
    const center = { x: 229, y: 180 };
    ctx.strokeStyle = getComputedStyle(stage).color;
    ctx.lineWidth = 1;
    for (let i = 0; i < 48; i++) {
      const ray = i * turn / 48;
      const length = i % 4 === 0 ? 8 : 3;
      ctx.beginPath();
      ctx.moveTo(center.x + 160 * Math.cos(ray), center.y + 160 * Math.sin(ray));
      ctx.lineTo(center.x + (160 - length) * Math.cos(ray), center.y + (160 - length) * Math.sin(ray));
      ctx.stroke();
    }
  }

  function draw(time) {
    frame = 0;
    if (startTime !== undefined) {
      const fraction = Math.min(1, (time - startTime) / 1050);
      angle = startAngle + (targetAngle - startAngle) * (1 - (1 - fraction) ** 3);
      if (fraction < 1) schedule();
      else startTime = undefined;
    }
    ctx.setTransform(canvas.width / size.width, 0, 0, canvas.height / size.height, 0, 0);
    ctx.clearRect(0, 0, size.width, size.height);
    dial();
    const amount = Number(root.style.getPropertyValue('--scroll-intensity')) || .5;
    const progress = Number(stage.style.getPropertyValue('--scroll-progress')) || 0;
    const scrollAngle = root.dataset.scrollMode === 'clockwork' && !reducedMotion.matches ? progress * amount * .65 : 0;
    for (const wheel of train) {
      drawCog(ctx, wheel, (angle + scrollAngle) * wheel.direction * oak.teeth / wheel.teeth, false, false);
    }
  }

  function resize() {
    const scale = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * scale));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * scale));
    schedule();
  }

  button.addEventListener('click', () => {
    const step = 3 * turn / oak.teeth;
    if (reducedMotion.matches || root.dataset.scrollMode === 'simple') {
      startTime = undefined;
      angle += step;
    } else {
      startAngle = angle;
      targetAngle = angle + step;
      startTime = performance.now();
    }
    schedule();
  });

  function motionChanged() {
    if (root.dataset.scrollMode === 'simple' || reducedMotion.matches) startTime = undefined;
    schedule();
  }

  canvas.hidden = false;
  stage.querySelector('.clockwork-stand-in').hidden = true;
  button.hidden = false;
  new ResizeObserver(resize).observe(stage);
  window.addEventListener('frenzy:motionchange', motionChanged);
  window.addEventListener('scroll', () => {
    if (root.dataset.scrollMode === 'clockwork') schedule();
  }, { passive: true });
  document.querySelector('[data-scroll-intensity]')?.addEventListener('input', schedule);
  root.addEventListener('themechange', schedule);
  reducedMotion.addEventListener('change', motionChanged);
  resize();
})();
