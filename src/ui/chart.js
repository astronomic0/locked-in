// Score per run with its moving average, drawn as plain SVG.
const NS = 'http://www.w3.org/2000/svg';
const WIDTH = 600;
const HEIGHT = 260;
const PAD = { left: 56, right: 12, top: 12, bottom: 28 };

function add(parent, tag, attributes, text) {
  const element = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (text !== undefined) element.textContent = text;
  parent.append(element);
  return element;
}

export function drawChart(svg, runs, averages) {
  svg.replaceChildren();
  svg.setAttribute('viewBox', `0 0 ${WIDTH} ${HEIGHT}`);
  const scores = runs.map((run) => run.score);
  const low = Math.min(...scores);
  const high = Math.max(...scores, low + 1);
  const x = (i) => PAD.left + (runs.length === 1 ? 0.5 : i / (runs.length - 1)) * (WIDTH - PAD.left - PAD.right);
  const y = (value) => HEIGHT - PAD.bottom - ((value - low) / (high - low)) * (HEIGHT - PAD.top - PAD.bottom);
  const day = (run) => new Date(run.date).toLocaleDateString();

  for (const value of [low, high]) {
    add(svg, 'line', { class: 'grid', x1: PAD.left, x2: WIDTH - PAD.right, y1: y(value), y2: y(value) });
    add(svg, 'text', { x: PAD.left - 8, y: y(value) + 4, 'text-anchor': 'end' }, Math.round(value).toLocaleString());
  }
  add(svg, 'text', { x: PAD.left, y: HEIGHT - 8 }, day(runs[0]));
  if (runs.length > 1) add(svg, 'text', { x: WIDTH - PAD.right, y: HEIGHT - 8, 'text-anchor': 'end' }, day(runs.at(-1)));

  const points = (values) => values.map((value, i) => `${x(i)},${y(value)}`).join(' ');
  add(svg, 'polyline', { class: 'scores', points: points(scores) });
  add(svg, 'polyline', { class: 'average', points: points(averages) });
  runs.forEach((run, i) => {
    const dot = add(svg, 'circle', { cx: x(i), cy: y(run.score), r: runs.length > 60 ? 1.5 : 3 });
    add(dot, 'title', {}, `${day(run)}: ${run.score.toLocaleString()}`);
  });
}
