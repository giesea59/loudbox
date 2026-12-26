/* Where things are in the bows' pictures (archery-<bow>-0..11.webp), for games/archery.js, in shares of the whole range picture (0, 0 = top left): one place for each of the twelve steps of the draw.
   sight: where the eye looks through the bow's own sight (null: it has none), glass.r: the radius of its lens or scope, tip: the point of the arrow. */
window.ArcheryBows = {
  walnut: { sight: null, glass: null, tip: [[.4933, .6569], [.4946, .6644], [.4956, .6713], [.4965, .6781], [.4969, .6844], [.4973, .6913], [.4979, .6987], [.4981, .7056], [.4983, .7138], [.4985, .7219], [.499, .7306], [.499, .7394]] },
  horse: { sight: null, glass: null, tip: [[.4858, .6231], [.4889, .6396], [.491, .6528], [.4926, .6642], [.4938, .6746], [.4948, .6844], [.4956, .694], [.4963, .7035], [.4969, .7131], [.4975, .723], [.4979, .7332], [.4984, .7439]] },
  wheel: { sight: [[.5, .5], [.5, .5], [.5, .5], [.5, .5], [.5, .5], [.5, .5], [.5, .5], [.5, .5], [.5, .5], [.5, .5], [.5, .5], [.5, .5]], glass: { r: 0.0283 }, tip: [[.4986, .6809], [.4989, .6864], [.4992, .6919], [.4993, .6977], [.4995, .7037], [.4996, .7099], [.4997, .7165], [.4998, .7235], [.4998, .7309], [.4999, .7387], [.5, .7471], [.5, .7561]] }
};
