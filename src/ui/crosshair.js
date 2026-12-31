// Draws the crosshair as SVG, for both the game and the settings preview.
const NS = 'http://www.w3.org/2000/svg';

function add(parent, tag, attributes) {
  const element = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  parent.append(element);
}

export function drawCrosshair(container, { style, color, size, thickness, gap, outline, opacity }) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '-50 -50 100 100');
  const paint = color ?? 'var(--text)';
  // The outline is the same shape drawn wider, underneath.
  const layers = outline ? [['#000', outline * 2], [paint, 0]] : [[paint, 0]];
  for (const [ink, extra] of layers) {
    if (style === 'dot') add(svg, 'circle', { r: (size + extra) / 2, fill: ink });
    if (style === 'circle') add(svg, 'circle', { r: size + gap, fill: 'none', stroke: ink, 'stroke-width': thickness + extra });
    if (style === 'cross') {
      for (const turn of [0, 90, 180, 270]) {
        add(svg, 'rect', {
          x: gap - extra / 2, y: -(thickness + extra) / 2, width: size + extra, height: thickness + extra,
          fill: ink, transform: `rotate(${turn})`,
        });
      }
    }
  }
  svg.style.opacity = opacity;
  container.replaceChildren(svg);
}
