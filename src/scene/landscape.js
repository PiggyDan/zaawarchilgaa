/** Deterministic terrain, so the scenery is identical on every visit. */
function createRandom(seed) {
  let state = seed;
  return () => ((state = (state * 16807) % 2147483647) - 1) / 2147483646;
}

/**
 * Builds a mountain range as a faceted mesh lit from the left. Triangles are
 * grouped by brightness, so a whole range is only `shades.length` paths. The
 * right edge meets the left, so copies can be tiled side by side.
 */
export function buildRange({ seed, width, base, peaks, roughness, columns, rows, shades }) {
  const random = createRandom(seed);

  const ridge = (x) => {
    let height = 0;
    for (const [center, peak, spread] of peaks) {
      height = Math.max(height, peak * Math.max(0, 1 - Math.min(Math.abs(x - center), width - Math.abs(x - center)) / spread) ** 1.15);
    }
    return height;
  };

  const grid = [];
  for (let c = 0; c < columns; c++) {
    const column = [];
    const x = (c / columns) * width;
    const turn = (c / columns) * Math.PI * 2;
    const top = ridge(x) + random() * roughness;
    for (let r = 0; r <= rows; r++) {
      const inner = r > 0 && r < rows;
      column.push({
        x: x + (inner ? (random() - 0.5) * (width / columns) * 1.1 : 0),
        y: base - top * (1 - r / rows) ** 1.25 + (inner ? (random() - 0.5) * roughness * 0.45 : 0),
        // Relief towards the viewer: spurs and gullies running down the face.
        z: Math.sin(turn * 6 + r * 0.7) * 26 + Math.sin(turn * 16 + r) * 14 + (random() - 0.5) * 15 + r * 20
      });
    }
    grid.push(column);
  }
  grid.push(grid[0].map((point) => ({ ...point, x: point.x + width })));

  const paths = shades.map(() => "");
  const facet = (a, b, c) => {
    const u = [b.x - a.x, b.y - a.y, b.z - a.z];
    const v = [c.x - a.x, c.y - a.y, c.z - a.z];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const sign = n[2] < 0 ? -1 : 1;
    const length = Math.hypot(...n) || 1;
    const light = (sign * (n[0] * -0.72 + n[1] * -0.5 + n[2] * 0.48)) / length;
    const shade = Math.min(shades.length - 1, Math.max(0, Math.round((light * 0.62 + 0.38) * (shades.length - 1))));
    paths[shade] += `M${[a, b, c].map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L")}Z`;
  };

  for (let c = 0; c < columns; c++) {
    for (let r = 0; r < rows; r++) {
      facet(grid[c][r], grid[c + 1][r], grid[c + 1][r + 1]);
      facet(grid[c][r], grid[c + 1][r + 1], grid[c][r + 1]);
    }
  }

  return paths.map((d, i) => ({ d, fill: shades[i] }));
}
