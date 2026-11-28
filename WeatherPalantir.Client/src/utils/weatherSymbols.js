// Egyszerű, 24×24-es (a középpont körül rajzolt) időjárás-szimbólumok a WMO kódcsoportokhoz.
const CLOUD = 'M -7 6 H 6 A 4 4 0 0 0 6.5 -2 A 5.5 5.5 0 0 0 -3.8 -3.2 A 4.6 4.6 0 0 0 -7 6 Z';
const BOLT = 'M 1 2 L -3 9 L 0 9 L -2 14 L 4 6 L 1 6 L 3 2 Z';

/** A WMO kód szimbólumcsoportja. */
export function symbolKind(code) {
  if (code == null) return null;
  if (code === 0) return 'clear';
  if (code === 1) return 'mostlyClear';
  if (code === 2) return 'partlyCloudy';
  if (code === 3) return 'overcast';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 51 && code <= 55) return 'drizzle';
  if (code === 56 || code === 57 || code === 66 || code === 67) return 'freezing';
  if (code >= 61 && code <= 65) return 'rain';
  if (code >= 71 && code <= 77) return 'snow';
  if (code >= 80 && code <= 82) return 'showers';
  if (code === 85 || code === 86) return 'snowShowers';
  if (code >= 95) return 'thunder';
  return 'overcast';
}

function sun(g, x, y, r) {
  const s = g.append('g').attr('class', 'wx-sun').attr('transform', `translate(${x},${y})`);
  s.append('circle').attr('r', r);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    s.append('line')
      .attr('x1', Math.cos(a) * (r + 1.8))
      .attr('y1', Math.sin(a) * (r + 1.8))
      .attr('x2', Math.cos(a) * (r + 4))
      .attr('y2', Math.sin(a) * (r + 4));
  }
}

const cloud = (g, dx = 0, dy = 0, scale = 1, cls = 'wx-cloud') =>
  g.append('path').attr('class', cls).attr('d', CLOUD).attr('transform', `translate(${dx},${dy}) scale(${scale})`);

function drops(g, cls, n = 3) {
  const xs = n === 2 ? [-3, 2] : [-5, -0.5, 4];
  for (const x of xs) g.append('line').attr('class', cls).attr('x1', x + 1.5).attr('y1', 8).attr('x2', x).attr('y2', 12);
}

function flakes(g, n = 3) {
  const xs = n === 2 ? [-3, 3] : [-5, 0, 5];
  for (const x of xs) {
    const f = g.append('g').attr('class', 'wx-snow').attr('transform', `translate(${x},10.5)`);
    for (let i = 0; i < 3; i++) f.append('line').attr('x1', -2).attr('x2', 2).attr('transform', `rotate(${i * 60})`);
  }
}

/** A WMO kódhoz tartozó szimbólum kirajzolása a megadott (középpontba eltolt) csoportba. */
export function drawWeatherSymbol(g, code) {
  const kind = symbolKind(code);
  g.append('rect').attr('class', 'wx-bg').attr('x', -10).attr('y', -10).attr('width', 20).attr('height', 20).attr('rx', 5);
  const s = g.append('g').attr('transform', kind === 'clear' ? 'scale(0.8)' : 'translate(0,-1.2) scale(0.76)');
  switch (kind) {
    case 'clear':
      sun(s, 0, 0, 4.5);
      break;
    case 'mostlyClear':
      sun(s, -2, -2, 4.5);
      cloud(s, 4, 6, 0.55);
      break;
    case 'partlyCloudy':
      sun(s, -3.5, -4, 4);
      cloud(s, 1.5, 2, 0.85);
      break;
    case 'overcast':
      cloud(s, -3, -4, 0.7, 'wx-cloud back');
      cloud(s, 1, 1.5, 0.95);
      break;
    case 'fog':
      for (const [y, w] of [[-5, 14], [0, 18], [5, 14]]) s.append('line').attr('class', 'wx-fog').attr('x1', -w / 2).attr('x2', w / 2).attr('y1', y).attr('y2', y);
      break;
    case 'drizzle':
      cloud(s, 0, -3);
      for (const x of [-4, 0, 4]) s.append('circle').attr('class', 'wx-drop').attr('cx', x).attr('cy', 9).attr('r', 1.1);
      break;
    case 'rain':
      cloud(s, 0, -3);
      drops(s, 'wx-rain');
      break;
    case 'freezing':
      cloud(s, 0, -3);
      drops(s, 'wx-rain freezing', 2);
      break;
    case 'snow':
      cloud(s, 0, -3);
      flakes(s);
      break;
    case 'showers':
      sun(s, -5, -6, 3.2);
      cloud(s, 1, -2, 0.9);
      drops(s, 'wx-rain', 2);
      break;
    case 'snowShowers':
      sun(s, -5, -6, 3.2);
      cloud(s, 1, -2, 0.9);
      flakes(s, 2);
      break;
    case 'thunder':
      cloud(s, 0, -4);
      s.append('path').attr('class', 'wx-bolt').attr('d', BOLT).attr('transform', 'translate(0,-1) scale(0.85)');
      break;
    default:
      break;
  }
  return g;
}

