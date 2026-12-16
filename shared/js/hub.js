/* Hub page: one page for all rings. A single targets.mind holds one image per element,
   in the order below. The index of the detected target decides which page opens.
   The camera permission is requested as soon as the page opens. */
(() => {
  const ELEMENTS = ['water', 'fire', 'earth', 'air'];   // must match the compile order
  const $ = s => document.querySelector(s);
  const bg = $('#bg'), scan = $('#scan'), text = $('#scan-text'), allow = $('#allow');
  let scanning = false;

  async function getCamera(){
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return 'insecure';
      const stream = await navigator.mediaDevices.getUserMedia({
        video:{ facingMode:{ ideal:'environment' }, width:{ ideal:1280 }, height:{ ideal:720 } }, audio:false });
      bg.srcObject = stream; await bg.play(); bg.classList.add('on'); return 'ok';
    } catch (e) {
      return (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) ? 'denied' : 'error';
    }
  }

  function debugOut(){
    if (!new URLSearchParams(location.search).has('debug')) return null;
    const box = document.createElement('pre'); box.id = 'debug'; document.body.appendChild(box);
    return d => { box.textContent = d.error ? d.error :
      'camera  ' + d.size + '\nframes/s  ' + d.fps + '\nbrightness  ' + d.brightness + '/255\nfeatures  ' + d.features; };
  }

  function found(index){
    const el = ELEMENTS[index];
    if (!el) return;
    $('#flash').classList.add('go');
    if (navigator.vibrate) navigator.vibrate(60);
    scan.classList.add('gone');
    setTimeout(() => { location.href = el + '/?scanned'; }, 600);
  }

  async function startScan(){
    allow.hidden = true; text.textContent = 'Point your camera at the ring';
    const url = new URL('targets.mind', location.href).href;
    try {
      const head = await fetch(url, { method:'HEAD' });
      if (!head.ok){ text.textContent = 'targets.mind is missing. Compile it with tools/compile.html and put it next to index.html.'; return; }
      await RingScanner.start(bg, url, found, debugOut());
      setTimeout(() => { text.textContent = 'Keep the ring flat and steady, in good light.'; }, 15000);
    } catch (e) {
      console.error(e); text.textContent = 'Something went wrong starting the scanner. Please reload and try again.';
    }
  }

  async function requestCamera(){
    allow.hidden = true; text.textContent = 'Allow camera access to find your ring';
    const r = await getCamera();
    if (r === 'ok'){ document.body.classList.add('scanning'); if (!scanning){ scanning = true; startScan(); } return; }
    allow.hidden = false;
    if (r === 'denied') text.textContent = 'The camera is blocked. Tap the button to try again, or allow it in your browser settings and reload.';
    else if (r === 'insecure') text.textContent = 'The camera needs a secure (https) connection.';
    else text.textContent = 'We could not start the camera. Tap the button to try again.';
  }

  scan.hidden = false;
  allow.addEventListener('click', requestCamera);
  requestCamera();
})();
