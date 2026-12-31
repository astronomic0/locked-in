/** Hidden overlay, toggled with the backtick key. Frame times go into a fixed buffer. */
export function createDebug(element) {
  const frames = new Float64Array(120);
  let index = 0;
  let filled = 0;
  let last = 0;
  let nextText = 0;
  return {
    toggle: () => void (element.hidden = !element.hidden),
    frame(now, info) {
      if (last) {
        frames[index] = now - last;
        index = (index + 1) % frames.length;
        filled = Math.min(filled + 1, frames.length);
      }
      last = now;
      if (element.hidden || now < nextText || !filled) return;
      nextText = now + 250;
      let sum = 0;
      let worst = 0;
      for (let i = 0; i < filled; i++) {
        sum += frames[i];
        worst = Math.max(worst, frames[i]);
      }
      const mean = sum / filled;
      element.textContent = [
        `fps        ${(1000 / mean).toFixed(0)}`,
        `frame      ${mean.toFixed(2)} ms (worst ${worst.toFixed(2)})`,
        `raw input  ${info.raw === null ? 'not locked yet' : info.raw ? 'on' : 'OFF'}`,
        `counts     x ${info.totalX}  y ${info.totalY}`,
        `deg/count  ${info.degPerCount.toFixed(5)}`,
        `yaw/pitch  ${info.yaw.toFixed(2)} / ${info.pitch.toFixed(2)}`,
      ].join('\n');
    },
  };
}
