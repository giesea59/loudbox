module.exports = [["vi = (out ? .28 * vt : .10 * vt * r / R) * ground", "vi = .28 * vt * (out ? 1 : r / R) * ground"], ["(out ? 0 : V * .22 * lo)", "(out ? 0 : V * .22 * lo * (1 - r / R))"]];
