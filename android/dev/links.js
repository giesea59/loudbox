// links.js: the From links section of "Your music", at a phone's size (build/links)
const { open } = require('./cdp.js'), fs = require('fs'), D = __dirname + '/../build/links/'; fs.mkdirSync(D, { recursive: true });
(async () => { const b = await open('http://127.0.0.1:43170/', 412, 915); try {
  await b.send('Emulation.setDeviceMetricsOverride', { width: 412, height: 915, deviceScaleFactor: 1.75, mobile: true }); await b.sleep(1500);
  await b.js(`document.getElementById('toPc').click()`); await b.sleep(600); await b.js(`document.getElementById('linkBox').scrollIntoView()`); await b.sleep(300); await b.shot(D + '1.jpg');
  await b.js(`document.getElementById('linkAdd').open=true;document.getElementById('linkUrl').value='not a link';document.getElementById('linkForm').requestSubmit()`); await b.sleep(400); await b.js(`document.getElementById('linkAdd').scrollIntoView()`); await b.shot(D + '2.jpg'); console.log('error', await b.js(`return document.getElementById('linkErr').textContent`));
  await b.js(`document.getElementById('linkAll').click()`); await b.sleep(400); await b.js(`document.getElementById('linkBox').scrollIntoView()`); await b.shot(D + '3.jpg'); console.log('running', await b.js(`return [document.getElementById('linkT').textContent,document.getElementById('linkS').textContent]`), b.errs);
} finally { await b.close(); } })().catch(e => { console.error('STOPPED', e.message); process.exit(1); });
