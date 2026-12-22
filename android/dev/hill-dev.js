'use strict';
/* for the test page only: loads the pieces of Bass Hills in order, as the app does (each is a plain script sharing one scope) */
for (const f of ['hill-kit', 'hill-road', 'hill-cars', 'hill-art', 'hill-garage', 'hill']) { const x = new XMLHttpRequest(); x.open('GET', 'games/' + f + '.js?' + Date.now(), false); x.send(); const s = document.createElement('script'); s.textContent = x.responseText + '\n//# sourceURL=' + f + '.js'; document.head.append(s); }
