/* Shared engine. Each element folder has index.html + config.json.
   window.startExperience() is the single entry point: the MindAR scanner (phase 2) just calls it. */
(() => {
  const $ = s => document.querySelector(s);
  const el = { bg:$('#bg'), stage:$('#stage'), start:$('#start'), content:$('#content'), title:$('#title'), text:$('#text'),
    form:$('#answer-form'), input:$('#answer'), prev:$('#prev'), next:$('#next'), submit:$('#submit'),
    name:$('#element'), imgs:[...document.querySelectorAll('.float img')] };

  let cfg, step = 0, mouthTimer = null, audio = null, started = false;

  const norm = s => s.toLowerCase().replace(/[^a-z0-9 ]/g,'').trim();

  /* ---------- animal ---------- */
  const img = k => el.imgs.find(i => i.dataset.a === k);
  function showAnimal(kind){            // kind: 'pair' | 'la'
    img('pair').classList.toggle('show', kind === 'pair');
    const la = kind === 'la';
    if (!la) { img('closed').classList.remove('show'); img('open').classList.remove('show'); }
    else if (!img('open').classList.contains('show')) img('closed').classList.add('show');
  }
  function stopMouth(){
    clearTimeout(mouthTimer);
    img('open').classList.remove('show');
    if (img('pair').classList.contains('show') === false) img('closed').classList.add('show');
  }
  function talk(chars){
    stopMouth();
    const end = performance.now() + Math.min(Math.max(chars * 55, 1400), 6500);
    let open = false;
    (function tick(){
      if (performance.now() >= end) return stopMouth();
      open = !open;
      img('open').classList.toggle('show', open);
      img('closed').classList.toggle('show', !open);
      mouthTimer = setTimeout(tick, 120 + Math.random() * 140);
    })();
  }

  /* ---------- steps ---------- */
  const idx = id => cfg.steps.findIndex(s => s.id === id);
  const byType = t => cfg.steps.findIndex(s => s.type === t);
  const QUESTION = () => byType('question'), CORRECT = () => byType('correct'), WRONG = () => byType('wrong');

  function render(i, animate = true){
    step = i;
    const s = cfg.steps[i];
    const apply = () => {
      el.title.innerHTML = s.title;
      el.title.className = s.titleClass || '';
      el.text.innerHTML = s.text;
      const asking = s.type === 'question' || s.type === 'wrong';
      el.form.hidden = !asking;
      el.content.classList.toggle('asking', asking);
      if (s.type === 'question') el.input.value = '';
      // nav buttons
      const story = s.type === 'story';
      el.prev.hidden = !(story ? i > 0 : asking);
      el.next.hidden = !story;
      el.submit.hidden = !asking;
      if (s.type === 'question' || s.type === 'wrong') el.prev.hidden = false;
      if (s.type === 'correct') { el.prev.hidden = el.next.hidden = el.submit.hidden = true; }
      showAnimal(s.animal);
      if (s.animal === 'la') talk(s.text.replace(/<[^>]+>/g,'').length);
      el.content.classList.remove('out');
    };
    if (!animate) return apply();
    el.content.classList.add('out');
    setTimeout(apply, 300);
  }

  const lastStory = () => cfg.steps.map(s => s.type).lastIndexOf('story');
  el.next.onclick = () => { if (step < lastStory()) render(step + 1); else render(QUESTION()); };
  el.prev.onclick = () => {
    const t = cfg.steps[step].type;
    if (t === 'story') render(step - 1);
    else render(lastStory());               // from question/wrong back to the last clue
  };
  function submit(){
    const v = norm(el.input.value);
    if (!v) { el.input.classList.remove('shake'); void el.input.offsetWidth; el.input.classList.add('shake'); return; }
    el.input.blur();
    if (cfg.answer.includes(v)) render(CORRECT());
    else { render(WRONG()); setTimeout(() => { el.input.value = ''; }, 300); }
  }
  el.submit.onclick = submit;
  el.form.addEventListener('submit', e => { e.preventDefault(); submit(); });

  /* ---------- camera + audio ---------- */
  async function startCamera(){
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video:{ facingMode:{ ideal:'environment' }, width:{ ideal:1280 }, height:{ ideal:720 } }, audio:false });
      el.bg.srcObject = stream; await el.bg.play(); el.bg.classList.add('on');
      return true;
    } catch (e) { console.info('Camera unavailable.', e.name || e); return false; }
  }
  function startMusic(){
    if (!cfg.music) return;
    audio = new Audio(cfg.music); audio.loop = true; audio.volume = .5;
    audio.play().catch(() => {});
  }
  document.addEventListener('visibilitychange', () => {
    if (!audio) return; document.hidden ? audio.pause() : audio.play().catch(() => {});
  });

  /* ---------- scan ---------- */
  const scanEl = $('#scan'), scanText = $('#scan-text');
  let hintTimer = null;

  async function targetExists(url){
    try { const r = await fetch(url, { method:'HEAD' }); return r.ok; } catch (e) { return false; }
  }
  function revealExperience(){
    clearTimeout(hintTimer);
    $('#flash').classList.add('go');
    if (navigator.vibrate) navigator.vibrate(60);
    scanEl.classList.add('gone');
    setTimeout(() => { scanEl.hidden = true; document.body.classList.remove('scanning'); window.startExperience(); }, 450);
  }
  async function runScan(cameraOk){
    scanEl.hidden = false; document.body.classList.add('scanning');
    if (!cameraOk){
      scanText.textContent = 'Camera access is needed to find your ring. Allow it in your browser settings, then reload this page.';
      return;
    }
    const url = new URL(cfg.scan.target, location.href).href;
    if (!(await targetExists(url))){
      console.warn('Scan target not found (' + url + '). Skipping scan.');
      scanEl.hidden = true; document.body.classList.remove('scanning'); return window.startExperience();
    }
    try {
      let dbg = null;
      if (new URLSearchParams(location.search).has('debug')){
        const box = document.createElement('pre'); box.id = 'debug'; document.body.appendChild(box);
        dbg = d => { box.textContent = d.error ? d.error :
          'camera  ' + d.size + '\nframes/s  ' + d.fps + '\nbrightness  ' + d.brightness + '/255\nfeatures  ' + d.features; };
      }
      await RingScanner.start(el.bg, url, revealExperience, dbg);
      hintTimer = setTimeout(() => { scanText.textContent = 'Keep the ring flat and steady, in good light.'; }, 15000);
    } catch (e) {
      console.error('Scanner failed to start', e);
      scanText.textContent = 'Something went wrong starting the scanner. Please reload and try again.';
    }
  }

  /* ---------- boot ---------- */
  // Single entry point for the experience. The scanner calls it when the target is found.
  window.startExperience = function(){
    if (started) return; started = true;
    el.stage.hidden = false;
    render(0, false);
  };

  async function begin(){
    if (begin.done) return; begin.done = true;
    startMusic();                          // must happen inside the user gesture
    el.start.classList.add('gone');
    const cameraOk = await startCamera();
    const q = new URLSearchParams(location.search);
    const skip = q.has('noscan') || q.has('scanned');   // ?scanned = arrived from the hub; ?noscan = dev shortcut
    if (skip || !cfg.scan) return window.startExperience();
    runScan(cameraOk);
  }

  fetch('config.json?v=20261216i').then(r => r.json()).then(c => {
    cfg = c;
    el.name.textContent = c.element;
    document.querySelector('.scan-name').textContent = c.element;
    Object.entries(c.animals).forEach(([k, src]) => { img(k).src = src; });
    Object.entries(c.animalScale || {}).forEach(([k, v]) => { img(k).style.transform = 'scale(' + v + ')'; });
    // entry screen: element name + the four corner ornaments (no per-page markup needed)
    const entryName = document.querySelector('#start .name'); if (entryName) entryName.textContent = c.element;
    const src = document.querySelector('.corner').getAttribute('src');
    ['tl','tr','bl','br'].forEach(pos => { const i = document.createElement('img'); i.className = 'corner ' + pos; i.src = src; i.alt = ''; el.start.prepend(i); });
    el.start.addEventListener('click', begin);
  });
})();
