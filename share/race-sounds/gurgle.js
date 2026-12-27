'use strict';
/** the little late fires on the overrun: how often a cylinder's leftover burns in the pipe, and how hard */
module.exports = (often, hard) => (t, i, rnd) => rnd() < often ? hard * (.15 + .85 * rnd() ** 2.2) : 0;
