/* ================================================================
    FRACTION KITCHEN — game logic
    Sections:
    1. Level configuration
    2. State
    3. Audio (synthesized, no external asset files)
    4. Pie rendering (SVG slice generation)
    5. Game actions: addPiece / removePiece / evaluate
    6. Level lifecycle
   ================================================================ */

/* ---------- 1. LEVEL CONFIGURATION ----------
    Denominators ramp up in difficulty. Repeats at a given denominator
    let a student practice that concept before moving on. */
const LEVELS = [2, 2, 3, 3, 4, 4, 5, 6, 6, 8, 8, 10];

/* ---------- 2. STATE ---------- */
const state = {
    levelIndex: 0,
    denominator: 2,
    targetNumerator: 1,
    shadedCount: 0,     // number of currently filled slices
    score: 0,
    locked: false,      // true while a "correct" transition animation plays
    soundOn: true,
};

/* ---------- DOM refs ---------- */
const pieSvg      = document.getElementById('pieSvg');
const pieLabel     = document.getElementById('pieLabel');
const targetEl     = document.getElementById('targetFraction');
const feedbackEl   = document.getElementById('feedback');
const addBtn       = document.getElementById('addBtn');
const removeBtn    = document.getElementById('removeBtn');
const levelNumEl   = document.getElementById('levelNum');
const scoreNumEl   = document.getElementById('scoreNum');
const soundToggle  = document.getElementById('soundToggle');
const hintText     = document.getElementById('hintText');

/* ---------- 3. AUDIO ----------
    Sounds are synthesized with the Web Audio API instead of shipping
    mp3/wav assets. This keeps the game a single dependency-free file
    and avoids any audio-licensing or asset-loading concerns. */
let audioCtx = null;
function getCtx(){
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    return audioCtx;
}

function playTone(freq, duration, type = 'sine', gain = 0.15, delay = 0){
    if (!state.soundOn) return;
    const ctx = getCtx();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.value = gain;
    osc.connect(g).connect(ctx.destination);
    const startAt = ctx.currentTime + delay;
    osc.start(startAt);
    g.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    osc.stop(startAt + duration + 0.02);
}

const sound = {
    click:   () => playTone(420, 0.08, 'triangle', 0.12),
    remove:  () => playTone(260, 0.09, 'triangle', 0.12),
    correct: () => { playTone(523, 0.12, 'sine', 0.18, 0); playTone(659, 0.12, 'sine', 0.18, 0.1); playTone(784, 0.2, 'sine', 0.2, 0.2); },
    wrong:   () => playTone(140, 0.25, 'sawtooth', 0.12),
    levelUp: () => { playTone(392, 0.1, 'square', 0.1, 0); playTone(523, 0.1, 'square', 0.1, 0.1); playTone(659, 0.16, 'square', 0.12, 0.2); },
};

soundToggle.addEventListener('click', () => {
    state.soundOn = !state.soundOn;
    soundToggle.textContent = state.soundOn ? '🔊' : '🔇';
    soundToggle.setAttribute('aria-pressed', String(state.soundOn));
});

/* ---------- 4. PIE RENDERING ----------
    Builds `denominator` equal SVG wedge <path> elements around a
    circle centered at (100,100) with radius 90. Slice 0 starts at
    the top (12 o'clock) and they proceed clockwise, matching the
    "first unshaded" / "last shaded" ordering used by the buttons. */
function polarPoint(cx, cy, r, angleDeg){
  const rad = (angleDeg - 90) * Math.PI / 180; // -90 so 0deg = top
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function buildSlicePath(cx, cy, r, startAngle, endAngle){
    const start = polarPoint(cx, cy, r, startAngle);
    const end   = polarPoint(cx, cy, r, endAngle);
    const largeArc = (endAngle - startAngle) > 180 ? 1 : 0;
    return `M ${cx},${cy} L ${start.x.toFixed(2)},${start.y.toFixed(2)} ` +
            `A ${r},${r} 0 ${largeArc} 1 ${end.x.toFixed(2)},${end.y.toFixed(2)} Z`;
}

function renderPie(denominator){
    pieSvg.innerHTML = '';
    const cx = 100, cy = 100, r = 90;
    const step = 360 / denominator;
    for (let i = 0; i < denominator; i++){
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        const d = buildSlicePath(cx, cy, r, i * step, (i + 1) * step);
        path.setAttribute('d', d);
        path.setAttribute('class', 'slice');
        path.setAttribute('data-index', i);
        path.setAttribute('tabindex', '0');
        path.setAttribute('role', 'button');
        path.setAttribute('aria-label', `Slice ${i + 1} of ${denominator}`);
        path.addEventListener('click', () => toggleSliceDirect(i));
        path.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); toggleSliceDirect(i); }
        });
        pieSvg.appendChild(path);
    }
}

function getSlices(){
    return Array.from(pieSvg.querySelectorAll('.slice'));
}

function refreshPieLabel(){
    pieLabel.textContent = `${state.shadedCount}/${state.denominator}`;
}

/* ---------- 5. GAME ACTIONS ----------
    Per the spec: Add Piece finds the FIRST unshaded slice (in index
    order) and shades it. Remove Piece finds the LAST shaded slice
    (highest index among shaded) and unshades it. Direct slice taps
    are an extra affordance layered on top of the same shading rules. */
function addPiece(){
    if (state.locked) return;
    const slices = getSlices();
    const target = slices.find(s => !s.classList.contains('filled'));
    if (!target){
        flashFeedback("The pie's already full!", 'wrong');
        sound.wrong();  
        return;
    }
    fillSlice(target, true);
    sound.click();
    evaluate();
}

function removePiece(){
    if (state.locked) return;
    const slices = getSlices();
    const filled = slices.filter(s => s.classList.contains('filled'));
    if (filled.length === 0){
        flashFeedback('Nothing to remove yet.', 'wrong');
        sound.wrong();
        return;
    }
    const last = filled[filled.length - 1];
    fillSlice(last, false);
    sound.remove();
    evaluate();
}

function toggleSliceDirect(index){
    if (state.locked) return;
    const slices = getSlices();
    const el = slices[index];
    const willFill = !el.classList.contains('filled');
    fillSlice(el, willFill);
    willFill ? sound.click() : sound.remove();
    evaluate();
}

function fillSlice(el, fill){
    el.classList.toggle('filled', fill);
    el.classList.remove('pop');
    void el.offsetWidth; // restart animation
    el.classList.add('pop');
    state.shadedCount += fill ? 1 : -1;
    refreshPieLabel();
}

function evaluate(){
    if (state.shadedCount === state.targetNumerator){
        handleCorrect();
    } else if (state.shadedCount > state.targetNumerator){
        flashFeedback('Too many pieces — try Remove.', 'wrong');
    } else {
        flashFeedback('Keep going…', '');
    }
}

function flashFeedback(text, kind){
    feedbackEl.textContent = text;
    feedbackEl.classList.remove('correct', 'wrong');
    if (kind) feedbackEl.classList.add(kind);
}

function handleCorrect(){
    state.locked = true;
    state.score += 10;
    scoreNumEl.textContent = state.score;
    flashFeedback('Correct! 🎉', 'correct');
    sound.correct();
    burstConfetti();
    addBtn.disabled = true;
    removeBtn.disabled = true;
    setTimeout(nextLevel, 1100);
}

function burstConfetti(){
    const colors = ['#FF8C42', '#2EC4B6', '#E63946', '#3E2233'];
    const wrap = document.querySelector('.pie-wrap');
    for (let i = 0; i < 14; i++){
        const p = document.createElement('div');
        p.className = 'confetti-piece';
        p.style.background = colors[i % colors.length];
        const angle = Math.random() * Math.PI * 2;
        const dist = 60 + Math.random() * 70;
        const dx = Math.cos(angle) * dist;
        const dy = Math.sin(angle) * dist;
        p.animate([
            { transform: 'translate(0,0) scale(1)', opacity: 1 },
            { transform: `translate(${dx}px, ${dy}px) scale(0.4)`, opacity: 0 }
        ], { duration: 650 + Math.random() * 300, easing: 'ease-out' });
        wrap.appendChild(p);
        setTimeout(() => p.remove(), 1000);
    }
}

/* ---------- 6. LEVEL LIFECYCLE ---------- */
function pickTargetNumerator(denominator){
  // Avoid 0 (trivial) — allow up to denominator-1 for a genuine
  // "partial pie" target on every level.
  return 1 + Math.floor(Math.random() * (denominator - 1));
}

function loadLevel(index){
    state.levelIndex = index;
    state.denominator = LEVELS[index % LEVELS.length];
    state.targetNumerator = pickTargetNumerator(state.denominator);
    state.shadedCount = 0;
    state.locked = false;

    levelNumEl.textContent = index + 1;
    targetEl.querySelector('.num').textContent = state.targetNumerator;
    targetEl.querySelector('.den').textContent = state.denominator;

    renderPie(state.denominator);
    refreshPieLabel();
    flashFeedback('Fill the pie to match the target above.', '');
    addBtn.disabled = false;
    removeBtn.disabled = false;
}

function nextLevel(){
    sound.levelUp();
    loadLevel(state.levelIndex + 1);
}

/* ---------- Wire up buttons & boot ---------- */
addBtn.addEventListener('click', addPiece);
removeBtn.addEventListener('click', removePiece);

loadLevel(0);