/* studio/fx.js: the effects and the transitions, as entries of two lists. Nothing else has to be changed for a new one: the panel builds its knobs from
   the entry, the compositor (draw.js) its shader, and the preview and the finished file both use it.

   An effect: name, words (what quick search finds it by), knobs { id: { name, min, max, def, step, unit } } and glsl with
       vec4 fx(vec2 uv)            uv 0 to 1 over the clip's picture, 0 0 is its top left corner
   In it: src(uv) is the picture so far, in linear light and premultiplied with its opacity; every knob is a float of its id; size is the picture's size in
   pixels; px is one pixel of a picture 1080 high, as part of uv (so that a blur is as wide in the small preview as in the finished file); time is the clip's
   time in seconds; seed another number for every picture (the same one every time that picture is drawn); kick, snare, bass, loud and drop what the song does
   right now, 0 to 1. A knob that follows the music gets it added by itself (follow in the clip, see knobsAt in draw.js).

   A transition: name, words, knobs, len (seconds at first) and glsl with
       vec4 join(vec2 uv, float k) k goes from 0 to 1; a(uv) and b(uv) are the two whole pictures (0 to 1 over the frame), linear and premultiplied */
export const FX = {
  exposure: { name: 'Exposure', say: 'Lighter or darker', words: 'light brightness darker brighter stops', knobs: { ev: { name: 'Light', min: -3, max: 3, def: 0, step: .05, unit: 'stops' } }, glsl: 'vec4 fx(vec2 uv) { vec4 c = src(uv); c.rgb *= exp2(ev); return c; }' },
};
export const JOINS = {
  dissolve: { name: 'Dissolve', say: 'One picture melts into the next', words: 'fade blend cross soft', len: .5, knobs: {}, glsl: 'vec4 join(vec2 uv, float k) { return mix(a(uv), b(uv), k); }' },
};
