const panel = document.querySelector('[data-learning]');
if (panel) {
  const { learning } = panel.dataset;
  const range = panel.querySelector('input');
  const output = panel.querySelector('output');
  const canvas = panel.querySelector('canvas');
  const ctx = canvas?.getContext('2d');
  const ink = '#1f373b', accent = '#276c70', grid = '#dae6e3';

  const text = (label, x, y, colour = ink) => {
    ctx.fillStyle = colour;
    ctx.fillText(label, x, y);
  };
  function graph(series, limits, labels, points = false) {
    const [xmin, xmax, ymin, ymax] = limits;
    const edges = { left: 80, right: 650, top: 30, bottom: 250 };
    const x = n => edges.left + (n - xmin) / (xmax - xmin) * (edges.right - edges.left);
    const y = n => edges.bottom - (n - ymin) / (ymax - ymin) * (edges.bottom - edges.top);
    ctx.font = '16px system-ui';
    for (let j = 0; j <= 4; j++) {
      const q = j / 4;
      const yy = y(ymin + q * (ymax - ymin));
      ctx.strokeStyle = grid;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(edges.left, yy); ctx.lineTo(edges.right, yy); ctx.stroke();
      text(Number((ymin + q * (ymax - ymin)).toPrecision(2)).toString(), 27, yy + 5);
      text(Number((xmin + q * (xmax - xmin)).toPrecision(2)).toString(), x(xmin + q * (xmax - xmin)) - 8, 274);
    }
    text(labels[0], edges.left, 18);
    text(labels[1], edges.left + 190, 303);
    ctx.lineWidth = 2.5;
    for (const [i, values] of series.entries()) {
      ctx.strokeStyle = i === 0 ? accent : '#a06534';
      ctx.fillStyle = ctx.strokeStyle;
      ctx.beginPath();
      values.forEach(([a, b], j) => j ? ctx.lineTo(x(a), y(b)) : ctx.moveTo(x(a), y(b)));
      ctx.stroke();
      if (points) for (const [a, b] of values) {
        ctx.beginPath(); ctx.arc(x(a), y(b), 4, 0, 2 * Math.PI); ctx.fill();
      }
    }
  }
  function absorption(capacity) {
    const q = 3, K = 3, memo = new Map();
    function next(counts) {
      const key = counts.join('');
      if (memo.has(key)) return memo.get(key);
      const remaining = counts.reduce((sum, n) => sum + q - n, 0);
      if (remaining === 0) return 1;
      const occupied = counts.reduce((sum, n) => sum + (n === q ? 0 : n), 0);
      if (occupied >= capacity) return 0;
      const value = counts.reduce((sum, n, i) => {
        if (n === q) return sum;
        const updated = counts.slice(); updated[i]++;
        return sum + (q - n) / remaining * next(updated);
      }, 0);
      memo.set(key, value);
      return value;
    }
    return next(Array(K).fill(0));
  }
  const model = {
    mass(length) {
      const curve = Array.from({length: 51}, (_, i) => [0.5 + 0.025 * i, (0.5 + 0.025 * i) ** 3]);
      graph([curve, [[length, 0], [length, length ** 3]]], [0.5, 1.75, 0, 5.5], ['Relative mass', 'Length ratio L/L₀']);
      return `L/L₀ = ${length.toFixed(2)}. At constant shape and density, M/M₀ = ${(length ** 3).toFixed(3)}.`;
    },
    acoustic(radius) {
      const curve = Array.from({length: 46}, (_, i) => [1 + i / 5, -20 * Math.log10(1 + i / 5)]);
      graph([curve, [[radius, -20], [radius, -20 * Math.log10(radius)]]], [1, 10, -20, 0], ['Relative level (dB)', 'Distance ratio r/r₀']);
      return `At ${radius.toFixed(1)}× the distance, spherical spreading changes the level by ${(-20 * Math.log10(radius)).toFixed(2)} dB.`;
    },
    brownian(n) {
      let seed = 67315, w = 0;
      const walk = [[0, 0]];
      for (let j = 1; j <= n; j++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        w += (seed < 2 ** 31 ? -1 : 1) / Math.sqrt(n);
        walk.push([j / n, w]);
      }
      const scale = Math.max(2, Math.ceil(Math.max(...walk.map(([, v]) => Math.abs(v)))));
      graph([walk], [0, 1, -scale, scale], ['Scaled displacement', 'Scaled time t']);
      return `${n} increments on [0, 1]. Each increment has variance 1/${n}. The fixed seed makes the example repeatable.`;
    },
    probability(p) {
      const n = 12, pmf = [[0, (1 - p) ** n]];
      for (let k = 0; k < n; k++) pmf.push([k + 1, pmf[k][1] * (n - k) / (k + 1) * p / (1 - p)]);
      graph([pmf], [0, n, 0, 1], ['Probability mass', 'Success count k'], true);
      return `p = ${p.toFixed(2)}. The mean count is ${(n * p).toFixed(2)} and the variance is ${(n * p * (1 - p)).toFixed(2)}.`;
    },
    statistics(n) {
      const guide = Array.from({length: 32}, (_, i) => {
        const size = 4 + 4 * i;
        return [size, 1.96 / Math.sqrt(size)];
      });
      graph([guide, [[n, 0], [n, 1.96 / Math.sqrt(n)]]], [4, 128, 0, 1], ['95% half-width', 'Sample size n']);
      return `For n = ${n}, the half-width with known σ = 1 is ${(1.96 / Math.sqrt(n)).toFixed(3)}.`;
    },
    markov(capacity) {
      const points = Array.from({length: 6}, (_, i) => [2 + i, absorption(2 + i)]);
      graph([points, [[capacity, 0], [capacity, absorption(capacity)]]], [2, 7, 0, 1], ['Completion probability', 'Slot capacity m'], true);
      return `With K = q = 3 and m = ${capacity}, exact completion probability = ${(100 * absorption(capacity)).toFixed(3)}%.`;
    },
    kakeya(width) {
      ctx.lineCap = 'round';
      const origin = [360, 145];
      for (let j = 0; j < 8; j++) {
        const angle = j * Math.PI / 8;
        const dx = 100 * Math.cos(angle), dy = 100 * Math.sin(angle);
        ctx.lineWidth = width;
        ctx.strokeStyle = '#7aadad77';
        ctx.beginPath(); ctx.moveTo(origin[0] - dx, origin[1] - dy); ctx.lineTo(origin[0] + dx, origin[1] + dy); ctx.stroke();
        ctx.lineWidth = 1.4; ctx.strokeStyle = accent; ctx.stroke();
      }
      ctx.font = '16px system-ui'; text('Eight segment directions with a shared centre', 155, 294);
      return `Tube width = ${width} display pixels. This finite example shows how the neighborhoods shrink around each carrier.`;
    },
    greek(layer) {
      ctx.font = '20px system-ui';
      const x = [145, 325, 505];
      const layers = [['ὁ', 'παῖς', 'γράφει'], ['article', 'noun · NOM', 'verb · 3SG'], ['determiner', 'subject', 'predicate']];
      for (let i = 0; i <= layer; i++) {
        const y = 55 + i * 82;
        layers[i].forEach((label, j) => {
          ctx.fillStyle = i === layer ? '#e1eeeb' : '#f1f6f4';
          ctx.fillRect(x[j] - 70, y - 28, 140, 46);
          text(label, x[j] - ctx.measureText(label).width / 2, y);
        });
        if (i) {
          ctx.strokeStyle = accent;
          for (const left of x) {
            ctx.beginPath(); ctx.moveTo(left, y - 63); ctx.lineTo(left, y - 30); ctx.stroke();
          }
        }
      }
      if (layer === 2) {
        ctx.strokeStyle = accent;
        ctx.beginPath(); ctx.moveTo(x[2], 246); ctx.lineTo(x[2], 257); ctx.lineTo(x[1], 257); ctx.lineTo(x[1], 246); ctx.stroke();
        text('nsubj', 390, 287);
      }
      return ['Source words: ὁ παῖς γράφει · the child writes.', 'Morphosyntactic features attached to the tokens.', 'A sample dependency graph with subject and predicate.'][layer];
    }
  };
  if (ctx && range && model[learning]) {
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      output.textContent = model[learning](Number(range.value));
    };
    range.addEventListener('input', draw);
    draw();
  }
}
