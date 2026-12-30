// h8.js: the harbor alone, for looking at it quickly:  ONLY=345 LOOK='[…]' node build.js h8
'use strict';
const { zones, lamps } = require('./lib.js'), { info } = require('./plan.js'); module.exports = { zones, lamps, info, rounds: require('./d8.js')({ R: [] }) };
