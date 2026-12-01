const start = [-40, 140];
const curves = [
  [100, 140, 202, 110, 275, 144],
  [300, 158, 330, 190, 400, 238],
  [400, 238, 515, 168, 516, 112],
  [518, 60, 452, 40, 400, 100],
  [348, 40, 282, 60, 284, 112],
  [286, 168, 400, 238, 400, 238],
  [478, 180, 558, 128, 840, 140],
];

export const heartThreadViewBox = '-40 40 880 220';

export function placeHeartThread(left, top, width, fromRight = false) {
  const scale = width / 880;
  const map = coordinates => coordinates.map((value, index) => index % 2
    ? top + (value - 40) * scale
    : left + (fromRight ? 840 - value : value + 40) * scale);
  return {
    start: map(start),
    curves: curves.map(curve => ` C ${map(curve).join(' ')}`).join(''),
  };
}

const openingHeart = placeHeartThread(-40, 40, 880);
export const heartThreadPath = `M ${openingHeart.start.join(' ')}${openingHeart.curves}`;
