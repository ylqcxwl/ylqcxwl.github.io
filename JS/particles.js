(() => {
  const canvas = document.getElementById("particle-bg");
  if (!canvas) return;

  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
  const pointer = { x: -9999, y: -9999, active: false };
  const trailLength = 26;

  let width = 0;
  let height = 0;
  let ratio = 1;
  let particles = [];
  let frame = 0;
  let lastTime = 0;

  function makeParticle() {
    return {
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.3,
      vy: (Math.random() - 0.5) * 0.3,
      r: Math.random() * 1.8 + 1,
      hue: Math.floor(Math.random() * 360),
      trail: [],
    };
  }

  function resize() {
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    const target = Math.min(180, Math.max(60, Math.round((width * height) / 5500)));
    if (particles.length > target) particles.length = target;
    while (particles.length < target) particles.push(makeParticle());
    particles.forEach((p) => { p.trail = []; });
    draw(darkQuery.matches);
  }

  function update(delta, dark) {
    const scale = Math.min(delta / 16.67, 2);
    const speed = dark ? 8 : 1;

    particles.forEach((p) => {
      p.x += p.vx * speed * scale;
      p.y += p.vy * speed * scale;

      if (p.x < 0 || p.x > width) {
        p.x = Math.min(width, Math.max(0, p.x));
        p.vx *= -1;
        p.trail = [];
      }
      if (p.y < 0 || p.y > height) {
        p.y = Math.min(height, Math.max(0, p.y));
        p.vy *= -1;
        p.trail = [];
      }

      if (pointer.active) {
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const distance = Math.hypot(dx, dy);
        if (distance > 0 && distance < 120) {
          const push = (1 - distance / 120) * 0.7 * scale;
          p.x += (dx / distance) * push;
          p.y += (dy / distance) * push;
        }
      }

      if (dark) {
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > trailLength) p.trail.shift();
      }
    });
  }

  function drawTrails() {
    ctx.lineWidth = 1;
    particles.forEach((p) => {
      for (let i = 1; i < p.trail.length; i += 1) {
        const alpha = 0.04 + 0.46 * (i / p.trail.length);
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(p.trail[i - 1].x, p.trail[i - 1].y);
        ctx.lineTo(p.trail[i].x, p.trail[i].y);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawLines() {
    const maxDistanceSq = 150 * 150;
    ctx.lineWidth = 0.6;

    for (let i = 0; i < particles.length; i += 1) {
      for (let j = i + 1; j < particles.length; j += 1) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const distanceSq = dx * dx + dy * dy;
        if (distanceSq >= maxDistanceSq) continue;

        const alpha = 0.16 * (1 - distanceSq / maxDistanceSq);
        ctx.strokeStyle = `rgba(90, 100, 110, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(particles[i].x, particles[i].y);
        ctx.lineTo(particles[j].x, particles[j].y);
        ctx.stroke();
      }
    }

    particles.forEach((p) => {
      ctx.fillStyle = `hsla(${p.hue}, 70%, 45%, 0.75)`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function draw(dark) {
    ctx.clearRect(0, 0, width, height);
    if (dark) drawTrails();
    else drawLines();
  }

  function loop(time) {
    const delta = lastTime ? time - lastTime : 16.67;
    lastTime = time;
    const dark = darkQuery.matches;
    update(delta, dark);
    draw(dark);
    frame = window.requestAnimationFrame(loop);
  }

  function start() {
    window.cancelAnimationFrame(frame);
    lastTime = 0;
    if (motionQuery.matches || document.hidden) {
      draw(darkQuery.matches);
      return;
    }
    frame = window.requestAnimationFrame(loop);
  }

  function listen(query, handler) {
    if (query.addEventListener) query.addEventListener("change", handler);
    else query.addListener(handler);
  }

  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("pointermove", (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.active = true;
  }, { passive: true });
  window.addEventListener("blur", () => { pointer.active = false; });
  document.addEventListener("visibilitychange", start);
  listen(motionQuery, start);
  listen(darkQuery, () => {
    particles.forEach((p) => { p.trail = []; });
    if (motionQuery.matches) draw(darkQuery.matches);
  });

  resize();
  start();
})();
