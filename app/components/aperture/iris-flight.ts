// Same three curved blades as mangekyo() in the portrait shader, drawn on
// the passage surface once the corneal reflection has caught the light.
const tau = Math.PI * 2;
const smooth = (a: number, b: number, p: number) => {
  const t = Math.max(0, Math.min(1, (p - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function blades() {
  const shape = new Path2D();
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j <= 96; j++) {
      const r = (1 - Math.abs(j / 48 - 1)) * 0.94;
      const width = 0.044 + 0.175 * Math.sin(r / 0.94 * Math.PI);
      const a = (i + 0.5 + 0.62 * r + (j < 48 ? width : -width)) * tau / 3;
      shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    shape.closePath();
  }
  return shape;
}

let pattern: Path2D | undefined;

export function irisFlight(
  ctx: CanvasRenderingContext2D | null,
  width: number,
  height: number,
  origin: { x: number; y: number; size: number },
  p: number
) {
  const travel = smooth(0.23, 0.74, p);
  const x = origin.x + (width / 2 - origin.x) * travel;
  const y = origin.y + (height / 2 - origin.y) * travel;
  const far = Math.hypot(width, height) / 2;
  const r = origin.size / 2 + far * 1.6 * Math.pow(Math.max(0, (p - 0.1) / 0.9), 2.65);
  const pupil = r * (0.26 + 0.54 * smooth(0.48, 0.98, p));
  const opening = pupil * smooth(0.36, 0.68, p);
  if (ctx) {
    ctx.save();
    ctx.resetTransform();
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.restore();
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r, r);
    const spin = 0.92 + 1.36 * smooth(0, 0.85, p);
    ctx.rotate(spin);

    // The outer edge falls into shadow before it leaves the photograph.
    const iris = ctx.createRadialGradient(0, 0, 0, 0, 0, 1.2);
    iris.addColorStop(0, "#080206");
    iris.addColorStop(0.22, "#24030b");
    iris.addColorStop(0.31, "#ea2437");
    iris.addColorStop(0.46, "#8c071b");
    iris.addColorStop(0.65, "#ae1021");
    iris.addColorStop(0.82, "#540411");
    iris.addColorStop(0.92, "#110207");
    iris.addColorStop(1, "#06040600");
    ctx.fillStyle = iris;
    ctx.fillRect(-1.2, -1.2, 2.4, 2.4);

    // Fixed angular samples hold their positions through reversals.
    for (let layer = 0; layer < 3; layer++) {
      ctx.strokeStyle = ["#30000c88", "#ff64733b", "#ff96962b"][layer];
      ctx.lineWidth = [0.009, 0.004, 0.002][layer];
      ctx.beginPath();
      for (let i = 0; i < 240; i++) {
        const seed = (i * 0.618034 + layer * 0.31) % 1;
        const a = tau * (i + seed) / 240;
        const end = 0.56 + seed * 0.34;
        const bend = 0.07 * Math.sin(a * 33 + layer);
        ctx.moveTo(Math.cos(a) * 0.25, Math.sin(a) * 0.25);
        ctx.quadraticCurveTo(Math.cos(a + bend) * 0.46, Math.sin(a + bend) * 0.46,
          Math.cos(a) * end, Math.sin(a) * end);
      }
      ctx.stroke();
    }
    ctx.fillStyle = "#070306";
    ctx.fill(pattern ??= blades());
    // Let the highlight on the glasses travel over the cornea. The
    // reflection stays in world space as the pigment turns beneath it.
    ctx.rotate(-spin);
    ctx.globalAlpha = smooth(0.17, 0.33, p) * (1 - smooth(0.38, 0.62, p));
    const shine = ctx.createRadialGradient(-0.23, -0.46, 0, -0.23, -0.46, 0.5);
    shine.addColorStop(0, "#fff4fa52");
    shine.addColorStop(0.7, "#f8d5e216");
    shine.addColorStop(1, "#cabacf00");
    ctx.fillStyle = shine;
    ctx.fillRect(-0.75, -1, 1.1, 1.1);
    ctx.beginPath();
    ctx.arc(-0.09, -0.1, 0.47, 3.84, 4.52);
    ctx.strokeStyle = "#ffeef35c";
    ctx.lineWidth = 0.018;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#070306";
    ctx.beginPath();
    ctx.arc(0, 0, pupil / r + 0.012, 0, tau);
    ctx.fill();
    if (opening > 0) {
      const rim = ctx.createRadialGradient(0, 0, opening / r, 0, 0, opening / r + 0.055);
      rim.addColorStop(0, "#f7334c88");
      rim.addColorStop(1, "#a5001100");
      ctx.fillStyle = rim;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.fillStyle = "#000";
      ctx.globalCompositeOperation = "destination-out";
      ctx.beginPath();
      ctx.arc(0, 0, opening / r, 0, tau);
      ctx.fill();
    }
    ctx.restore();
  }
  return { x, y, opening };
}
