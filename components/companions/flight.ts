import { Bodies, Body, Composite, Engine, Events } from "matter-js";
import type { Point, Companion } from "./positions";

const feel = {
  Gemini: { bounce: 0.75, gravity: 1.35, tilt: 23 },
  Claude: { bounce: 0.52, gravity: 1.68, tilt: 11 },
  DeepSeek: { bounce: 0.63, gravity: 1.51, tilt: 17 },
  GPT: { bounce: 0.68, gravity: 1.18, tilt: 14 },
};

// Measure layout only at launch and when the page moves, never in the physics loop.
function geometry(r: number, header: number) {
  const w = innerWidth,
    h = innerHeight;
  const wall = (x: number, y: number, width: number, height: number) =>
    Bodies.rectangle(x, y, width, height, { isStatic: true, friction: 0.26 });
  const bodies = [
    wall(-40, h / 2, 80, h + 160),
    wall(w + 40, h / 2, 80, h + 160),
    wall(w / 2, header - 40, w, 80),
    wall(w / 2, h + 40, w, 80),
  ];
  const covers = document.querySelectorAll<HTMLElement>(
    ".gallery-cover-button, .paper-main, .row-artwork, .about-facts, .doc-prose :is(pre,figure,video), [data-perch]:not(.gallery-item *)",
  );
  for (const node of covers) {
    const rect = node.getBoundingClientRect();
    const rail = node.closest(".gallery-viewport")?.getBoundingClientRect();
    const left = Math.max(0, rect.left, rail?.left ?? 0);
    const right = Math.min(w, rect.right, rail?.right ?? w);
    const shelf = node.hasAttribute("data-perch");
    const y = shelf ? rect.bottom : rect.top;
    const depth = shelf ? 14 : rect.height;
    if (right - left < 24 || y + depth < header || y > h || depth < 1) continue;
    // Leave a corridor along the sticky header even on short screens.
    if (y < header + 2 * r && y + depth >= header) continue;
    bodies.push(wall((left + right) / 2, y + depth / 2, right - left, depth));
  }
  return bodies;
}

export function throwCompanion(
  node: HTMLElement,
  name: Companion,
  from: Point,
  velocity: Point,
  size: number,
  header: number,
  finish: (p: Point) => void,
) {
  const engine = Engine.create();
  const style = feel[name];
  engine.gravity.y = style.gravity;
  const r = size * 0.39;
  const ball = Bodies.circle(from.x, from.y, r, {
    restitution: style.bounce,
    friction: 0.12,
    frictionAir: 0.014,
    inertia: Infinity,
  });
  Body.setVelocity(ball, { x: velocity.x / 60, y: velocity.y / 60 });
  Composite.add(engine.world, ball);
  let obstacles: Body[] = [];
  let pending: Body[] = [];
  let dirty = true,
    stopped = false,
    frame = 0,
    compression = 0;
  const invalidate = () => {
    dirty = true;
  };
  const within = (block: Body) => {
    const { min, max } = block.bounds;
    const { x, y } = ball.position;
    return x > min.x - r && x < max.x + r && y > min.y - r && y < max.y + r;
  };
  function refresh() {
    for (const body of obstacles) Composite.remove(engine.world, body);
    obstacles = geometry(r, header);
    pending = [];
    obstacles.forEach((block, i) => {
      // A drag can end inside a cover. Let it exit before enabling collisions.
      if (i >= 4 && within(block)) pending.push(block);
      else Composite.add(engine.world, block);
    });
    dirty = false;
  }
  Events.on(engine, "collisionStart", () => {
    compression = Math.min(0.16, ball.speed * 0.008);
  });
  function stop() {
    stopped = true;
    cancelAnimationFrame(frame);
    document.removeEventListener("scroll", invalidate, true);
    Events.off(engine, "collisionStart");
    Composite.clear(engine.world, false);
    Engine.clear(engine);
    node.style.removeProperty("--pitch");
    node.style.removeProperty("--squash");
    delete node.dataset.flying;
  }
  const dt = 1000 / 120;
  let last = performance.now(),
    elapsed = 0,
    rest = 0,
    carry = 0;
  function advance(time: number) {
    if (stopped) return;
    if (dirty) refresh();
    carry += Math.max(0, Math.min(time - last, 50));
    last = time;
    while (carry >= dt) {
      carry -= dt;
      elapsed += dt;
      if (pending.length) {
        pending = pending.filter((block) => {
          if (within(block)) return true;
          Composite.add(engine.world, block);
          return false;
        });
      }
      Engine.update(engine, dt);
      compression *= 0.86;
      rest = ball.speed < 0.85 ? rest + dt : 0;
    }
    const { x, y } = ball.position;
    node.style.transform =
      "translate3d(" + (x - size / 2) + "px," + (y - size / 2) + "px,0)";
    node.style.setProperty(
      "--pitch",
      Math.tanh(ball.velocity.x / 16) * style.tilt + "deg",
    );
    node.style.setProperty("--squash", String(compression));
    if (rest >= 90 || elapsed > 3600) {
      stop();
      finish({ x, y });
    } else frame = requestAnimationFrame(advance);
  }
  node.dataset.flying = "true";
  document.addEventListener("scroll", invalidate, true);
  frame = requestAnimationFrame(advance);
  return stop;
}
