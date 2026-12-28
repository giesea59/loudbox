module.exports = [
// dust along the ground belongs to the ground: things that stand in it are not painted over
["if (go > .004 && p.z < 12.) {", "go *= smoothstep(1.3, .15, p.z); if (go > .004) {"],
];
