module.exports = async ({ r, m, W0, H0, wait, at, glide, click, drag, roll, S, aim }) => {
  const P = (x, y) => [W0 * x, H0 * y];
  await wait(.8); await glide(P(.86, .52), .7); await drag(-.74, 0, .55); await wait(1.0); await glide(() => at([0, -20, 1.3]), .6); await roll(8, 5);
  await aim('Line 9 to Harbour', [2.5, -13.4, 1.6], .5); await wait(2.6); await glide(P(.72, .5), .5); await drag(-.42, .02, 1.5, 1); await wait(1.6); await drag(.50, -.02, 1.7, 1); await wait(1.6);
  await aim('Night Oven', [6.6, -20.6, 1.7], .8); await wait(4.0);
  r.back(); await wait(1.0); await aim('Fern & Daughters', [-12.4, -20.6, 1.7], .9); await wait(4.0);
};
