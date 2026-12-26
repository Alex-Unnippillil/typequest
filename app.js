import { SoloCombo, finisherNames } from './solo-combo.js';
import { createKeySparks } from './combat-feedback.js';
import { practiceRange } from './practice.js';
import { keyMove } from './key-motion.js';
import { quotes } from './quotes.js';
import { Run, timeString } from './engine.js';
import { loadProfile, saveProfile, record, dailyQuest, resumeCampaign } from './profile.js';
import { playSound, setSound } from './sounds.js';
import { createFrameMeter } from './frame-meter.js';
import { createBackdrop } from './backdrop.js';
import { createScenery, worldName } from './scenery.js';
import { createBattleView, encounters } from './encounters.js';
import { sprites } from './frames.js';
import { Match } from './matches.js';
import { createFinisher } from './finisher.js';
import { createFaceoff } from './faceoff.js';
import { createVersusView, duelResult } from './versus-view.js';
import { seriesReport, wireReport } from './series-report.js';
import { warmStage, sceneKey } from './preload.js';
import { warmRoute } from './journey.js';
import { createOpening, illustrateRoster } from './opening.js';
import { createInterlude } from './interlude.js';
import { heroes, heroFor, chargeFor } from './heroes.js';
import { createPlayer } from './player.js';
import { warmPoses } from './poses.js';
import { spriteDemand } from './sprite-manifest.js';
import { createRuneView } from './rune-view.js';
import { createSurge, streakTier } from './surge.js';
import { Rhythm, flowAt } from './rhythm.js';
import { BattleScore, streakProgress, tiers } from './score.js';
import { StageArt } from './stage-arts.js';
import { battleReport, chapterBook, createScoreView, number, stageCard } from './score-view.js';
import { storyAt } from './chronicle.js';
import { openChronicle, chapterNames } from './library-view.js';
import { preferences, reflectPreferences, wireSearch } from './controls.js';
import { callPartner } from './team.js';
import { createTeamView, teamCollection } from './team-view.js';

const $ = selector => document.querySelector(selector);
const profile = loadProfile();
resumeCampaign(profile, quotes.length);
const panel = $('#panel');
const input = $('#capture');
const quote = $('#quote');
const touch = matchMedia('(pointer:coarse)').matches;
// Some phone keyboards emit no deletion event for an empty textarea.
// Leave one invisible, disposable character behind the native caret.
const inputAnchor = touch ? '\u200b' : '';
const prefersStill = matchMedia('(prefers-reduced-motion: reduce)');
const motion = () => profile.motion && !prefersStill.matches && !profile.focus;
const scoreView = createScoreView(motion);
let rhythm, score, stageArt, solo, finishingMove, keySparks;
// One small snapshot per accepted position. No raw input is retained.
const checkpoints = [];
const pad = value => String(value).padStart(2, '0');
const icon = name => '<svg class="icon" aria-hidden="true"><use href="./assets/icons.svg#' + name + '"></use></svg>';
const teamView = createTeamView(icon);
const button = (action, label, symbol, style = '') =>
  '<button class="' + style + '" data-action="' + action + '">' + (symbol ? icon(symbol) : '') + label + '</button>';

document.querySelectorAll('[data-i]').forEach(el => el.outerHTML = icon(el.dataset.i));
let level = profile.level;
let run, letters, match, pauseAt, noticeTimer;
let peer = !crypto.subtle;
let selection = 'versus', format = 1, state = 'idle', modal = '';
const canvasParticles = () => profile.particles && profile.intensity!=='lite';
const fullEffects = () => canvasParticles() && profile.intensity==='full' && !profile.dimFlashes;
// A full-window transparent layer is expensive to blend over a UHD scene.
// Keep the particles on the arena and paint the caret with reusable sprites.
let localSparks=false;
function fitSparks() {
  const scale=window.devicePixelRatio || 1;
  const local=profile.intensity==='lite' ||
    (profile.intensity==='full' && innerWidth*innerHeight*scale*scale>=6_000_000);
  if (local) keySparks ??= createKeySparks($('#key-sparks'));
  if (local!==localSparks) {
    keySparks?.reset();
    surge.refresh();
    localSparks=local;
  }
}
const player = createPlayer($('#ground'),$('#actor'),motion,fullEffects);
const surge = createSurge($('#surge'),() => motion() && canvasParticles() && !panel.open);
const frameMeter = createFrameMeter($('#frame-meter'));
const backdrop = createBackdrop($('#motes'), motion, () => panel.open, player, fullEffects, canvasParticles, frameMeter, {
  shake:()=>profile.shake && motion() && !panel.open,
  dim:()=>profile.dimFlashes,
  partner:()=>score?.partner,
  cursor:()=>run?.correct,
});
const versus = createVersusView(player,backdrop,motion,fullEffects,focusGame,icon);
const scenery = createScenery($('#art'), backdrop);
const battle = createBattleView(backdrop,motion,player,()=>profile.cutscenes,fullEffects,canvasParticles);
let resultsScreen, quest;
const seriesAwards = [];
const q = () => quotes[level];
const cinema = createInterlude($('#interlude'));
const scenesOn = () => profile.cutscenes && motion();
const faceoff = createFaceoff(scenesOn);
const finisher = createFinisher(scenesOn,fullEffects,versus);
const runes = createRuneView(player,()=>!versus.active && scenesOn() && !backdrop.featured && !score?.partner);
const opening = createOpening($('#prologue'), $('#landscape'), fullEffects);
let previousRun, transition, stopRoster, entryRevision=0;

// Mobile keyboards can resize only the visual viewport. Keep Skip above
// the keyboard and preserve focus instead of closing and reopening the IME.
const overlay = $('#interlude');
function fitOverlay() {
  const viewport = window.visualViewport;
  if (!touch || !viewport) return;
  overlay.style.top = viewport.offsetTop + 'px';
  overlay.style.height = viewport.height + 'px';
}
if (touch) {
  window.visualViewport?.addEventListener('resize',fitOverlay);
  window.visualViewport?.addEventListener('scroll',fitOverlay);
}
overlay.addEventListener('pointerdown',e => e.preventDefault());

function dismissEntrance() {
  entryRevision++;
  opening.stop();
  $('#entrance').hidden = true;
}
function entrance(start = performance.now()) {
  const now=performance.now();
  if (!scenesOn() || panel.open || run.correct || run.errors || now-start>=950) return;
  backdrop.enter(start);
  player.entrance(start);
  player.paint(now);
  const banner = $('#entrance');
  banner.hidden = false;
  // Follow the actual CSS animation, including interruption and hidden states.
  const layers=banner.getAnimations({subtree:true});
  const animation=layers.find(a=>a.animationName==='versus');
  const revision=++entryRevision;
  for (const layer of layers) layer.startTime=start;
  if (!animation) banner.hidden = true;
  else animation.finished.then(()=>{
    if (revision===entryRevision) banner.hidden=true;
  },()=>{});
}

function advance(saved, fromResults = false) {
  const index = saved.nextLevel ?? match?.nextLevel ?? saved.index + 1;
  if (panel.open) hide();
  $('#announcer').textContent = saved.title + ' ' + saved.stats + '. Level ' +
    (index+1) + ', ' + quotes[index].author + '. ' + storyAt(index);
  fitOverlay();
  if (match) $('#round-results').innerHTML = saved.standings;
  // PvP has just played the winning move. Use the rest of the host's
  // intermission for the scorecard, even when one peer skips the movie.
  if (match && versus.active) {
    $('#announcer').textContent = saved.title + '. ' + saved.stats + '. Next up, ' + quotes[index].author;
    cinema.play({...saved,party:true,host:match.host,author:quotes[index].author},false);
    return;
  }
  cinema.play({
    ...saved, index, followThrough:motion() && !match ? backdrop.remaining : 0, hero:player.hero.id, companion:fullEffects(), chapter:chapterNames[Math.floor(index/8)], world:worldName(index),
    author:quotes[index].author, magic:encounters[index],
    party:!!match, host:!!match?.host,
    prepare: () => begin(index,null,null,saved),
    enter: entrance,
  },scenesOn(),fromResults);
}

function skip() {
  dismissEntrance();
  cinema.skip();
  if (!match) focusGame();
}

function deferPreview() {
  // The first key belongs to the active encounter. Don't start decoding
  // the next landscape or its travel cels on that input transaction.
  const current=run;
  const preview=()=>{ if (current===run && state!=='done') previewNext(); };
  if (window.requestIdleCallback) window.requestIdleCallback(preview,{timeout:1500});
  else setTimeout(preview,100);
}
function previewNext() {
  if (!match && !quest && level===quotes.length-1 && scenesOn()) {
    for (const hero of heroes) warmPoses(hero.id);
  }
  if (match?.series) return warmStage((level+1)%quotes.length);
  if (quest || level + 1 >= quotes.length || (match && !match.continuous)) return;
  warmStage(level+1);
  if (scenesOn()) {
    warmRoute(level+1);
    warmPoses('stride');
  }
}

prefersStill.addEventListener('change', () => {
  frameMeter.enable(profile.frameMeter === true && motion());
  keySparks?.reset();
  surge.refresh();
  scoreView.reset();
  stopPulses();
  reflectPreferences(panel,profile,prefersStill.matches);
  if (!motion()) {
    cancelMenuMotion();
    if (modal!=='about') battle.cancel();
    dismissEntrance();
    runes.clear();
    if (cinema.active) cinema.skip();
    finisher.skip();
  } else if (profile.hero) player.prepare();
});

function notify(text) {
  clearTimeout(noticeTimer);
  $('#notice').textContent = text;
  $('#notice').classList.add('show');
  noticeTimer = setTimeout(() => $('#notice').classList.remove('show'), 2000);
}
function applySettings() {
  setSound(profile.sound);
  fitSparks();
  document.body.classList.toggle('dim-flashes',profile.dimFlashes);
  if (!motion()) cancelMenuMotion();
  if (scenesOn()) runes.prepare();
  else {
    runes.clear();
    battle.cancel();
  }
  keySparks?.reset();
  surge.refresh();
  scoreView.reset();
  stopPulses();
  document.body.classList.toggle('still', !profile.motion || profile.focus);
  document.body.classList.toggle('focus-mode', profile.focus);
  document.body.classList.toggle('contrast', profile.contrast);
  document.body.dataset.size = profile.textSize;
  frameMeter.enable(profile.frameMeter === true && motion());
  backdrop.refresh();
  if (profile.hero && player.hero.id===profile.hero) player.prepare();
  $('#focus-mode').setAttribute('aria-pressed',String(profile.focus));
  $('#focus-mode').title = (profile.focus ? 'Leave' : 'Enter') + ' Focus mode (F2)';
  if (!scenesOn()) dismissEntrance();
  layout = null;
  const sound = $('#sound');
  sound.innerHTML = icon(profile.sound ? 'speaker-high' : 'speaker-slash');
  sound.title = profile.sound ? 'Mute sounds' : 'Enable sounds';
  sound.setAttribute('aria-label', sound.title);
}
function focusMode() {
  opening.stop();
  if (cinema.active || panel.open || state==='done') return;
  profile.focus = !profile.focus;
  applySettings();
  if (versus.active) versus.paint();
  saveProfile(profile);
  focusGame();
  reflow();
  const box = $('#game').getBoundingClientRect();
  if (box.top<0 || box.bottom>innerHeight) $('#game').scrollIntoView({block:'center'});
  $('#feedback').textContent = profile.focus ? 'Focus mode on. Press F2 to show the battle.' : 'Focus mode off.';
}
function focusGame() {
  if (panel.open || state === 'done') return;
  input.focus({ preventScroll: true });
  if (touch && match) normalHint();
  if (touch) $('#game').scrollIntoView({ block: 'center' });
}
const panelSeals = {
  practice:'sword-duotone', levels:'map-trifold', stats:'chart-line-up', multi:'users', lobby:'users-three',
  settings:'gear-six', results:'trophy', recap:'trophy', about:'scroll', chronicle:'book-open',
  leaderboard:'trophy', publish:'medal', invitePrompt:'link-simple', joining:'broadcast',
  error:'info', confirm:'info', offline:'globe',
};
// Keep the native dialog and its focus changes synchronous. Only animate
// the incoming sheet, so a second action never waits on the previous one.
let menuMove, sealMove;
function cancelMenuMotion() {
  menuMove?.cancel();
  sealMove?.cancel();
  menuMove = sealMove = null;
}
function enterMenu(previous, view) {
  // The opening roster and the first victory reveal have their own timing.
  if (!motion() || panel.classList.contains('launch') || previous===view ||
      (!previous && view==='results')) return;
  const back = previous==='publish' || view==='results' || (previous==='chronicle' && view==='levels');
  const from = previous ? 'translateX('+(back ? -14 : 14)+'px)' : 'translateY(12px) scale(.983)';
  menuMove = panel.animate([
    {opacity:.2,transform:from}, {opacity:1,transform:'none'},
  ],{duration:previous ? 155 : 195,easing:'cubic-bezier(.17,.76,.24,1)'});
  sealMove = panel.querySelector('.panel-seal .icon')?.animate([
    {transform:'rotate(-18deg) scale(.7)'}, {transform:'rotate(3deg) scale(1.06)',offset:.72},
    {transform:'none'},
  ],{duration:245,easing:'ease-out'});
}
// Menu headings borrow the arena's existing painting. The first two are
// full panoramas, later sheets contain a pair with a seam at the midpoint.
function menuPainting(heading,index) {
  const image = new URL('./assets/'+sceneKey(index)+'.webp',import.meta.url);
  const crop = index<2 ? '45% / auto 124%' : index%2 ? '94% / auto 226%' : '6% / auto 226%';
  heading.style.setProperty('--painting','url("'+image.href+'") center '+crop+' no-repeat');
}
function show(view, title, content, wide = false) {
  const previous = modal;
  cancelMenuMotion();
  battle.cancel();
  stopBoard?.();
  stopBoard = null;
  dismissEntrance();
  stopRoster?.();
  if (!match && run && run.start !== null && run.end === null) pauseAt ??= performance.now();
  keySparks?.reset();
  surge.reset();
  scoreView.reset();
  stopPulses();
  runes.clear();
  modal = view;
  panel.className = view + (wide ? ' wide' : '');
  panel.toggleAttribute('data-return',view==='results' && !!previous);
  panel.classList.toggle('launch',view==='heroes' && !profile.hero);
  const seal = panelSeals[view];
  panel.innerHTML = '<div class="modal-head"><h2 id="panel-title">' +
    (seal ? '<span class="panel-seal" aria-hidden="true">'+icon(seal)+'</span>' : '') + title + '</h2>' +
    '<button data-action="close" class="tool" aria-label="Close">' + icon('x') + '</button></div>' + content;
  if (!panel.classList.contains('launch')) menuPainting(panel.firstElementChild,level);
  const report=panel.querySelector('.series-report');
  if (report) wireReport(report);
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
  const lastBattle = view==='results' && !match && !quest && level===quotes.length-1;
  if ((lastBattle || view==='stats') && quotes.every((_,i)=>profile.best[i])) {
    const scene = document.createElement('canvas');
    scene.className = 'finale';
    scene.setAttribute('role','img');
    scene.setAttribute('aria-label','All eight chapters cleared. Your three heroes reunite at dawn.');
    panel.querySelector('.modal-head').after(scene);
    import('./finale.js').then(({playFinale})=>{
      if (scene.isConnected) return playFinale(scene,player.hero.id,scenesOn());
    }).catch(()=>scene.remove());
  }
  if (view!=='settings') panel.querySelector('.primary:not(:disabled)')?.focus({ preventScroll: true });
  if (!panel.contains(document.activeElement)) panel.focus({preventScroll:true});
  enterMenu(previous,view);
}
function hide() {
  cancelMenuMotion();
  if (panel.open && !panel.classList.contains('launch') && motion()) {
    // Fade the arena back in without leaving a closing dialog over the keys.
    menuMove = $('main').animate([{opacity:.62},{opacity:1}],{duration:145,easing:'ease-out'});
  }
  battle.cancel();
  stopBoard?.();
  stopBoard = null;
  stopRoster?.();
  stopRoster = null;
  if (pauseAt != null) {
    const elapsed = performance.now() - pauseAt;
    if (run.start !== null) run.start += elapsed;
    rhythm.resume(elapsed);
    solo?.resume(elapsed);
    pauseAt = null;
  }
  modal = '';
  panel.close();
  panel.replaceChildren();
  layout = null;
  backdrop.refresh();
  if (run?.start === null) normalHint();
  if (!touch) focusGame();
  if (state==='typing') revealCaret();
  else requestAnimationFrame(()=>{
    if (!panel.open && !layout && letters?.length) measure();
  });
}
function hint(text, symbol = 'keyboard') {
  const hint = $('#hint');
  if (hint.dataset.symbol !== symbol) {
    hint.innerHTML = icon(symbol) + '<span></span>';
    hint.dataset.symbol = symbol;
  }
  update(hint.lastElementChild, text);
}
function bestPace() {
  if (quest?.pace) return quest.pace;
  return !match && profile.pacer ? profile.best[level]?.wpm : 0;
}
function callAlly(slot) {
  if (match || state!=='typing' || panel.open || cinema.active || opening.active ||
      !callPartner(run,score,teamView.choice(slot))) return;
  if (motion()) {
    teamView.warm(slot);
    runes.clear();
  }
  playSound('call');
  normalHint();
  if (document.activeElement!==input) focusGame();
}
function normalHint() {
  if (state === 'done') return;
  const prompt=teamView.reflect(run,score,!match);
  if (run.wrong) return correctHint();
  if (prompt) return hint(prompt,'users');
  if (run.start === null && quest?.pace) hint('Beat ' + quest.pace + ' WPM · ' + (touch ? 'Tap to start' : 'Start typing'), 'flag-banner');
  else if (run.start === null && bestPace()) hint((touch ? 'Tap to race' : 'Race') + ' your best · ' + bestPace() + ' WPM','flag-banner');
  else if (run.start === null) {
    const first = run.text.split(' ')[0];
    const prompt = touch ? 'Tap to type' : first.length<=12 ? 'Type “'+first+'”' : 'Start typing';
    hint(prompt);
  }
  else if (match?.mine) hint('Waiting for the party', 'clock');
  else if (match && touch && document.activeElement !== input) hint('Tap to type');
  else if (versus.active && match.clash) hint(versus.prompt(),'sparkle-duotone');
  else if (versus.active) hint(match.players.length>2 ? 'Select a rival to watch' : 'Clean keys protect your HP', 'sword-duotone');
  else if (match) hint(match.mode === 'coop' ? 'Section ' + (match.index + 1) + ' of ' + match.players.length : 'Practice run', 'flag-banner');
  else if (runes.chain?.overdrive) hint('Double key points', 'lightning-fill');
  else if (run.streak < 5 && run.errors) hint('5 clean keys for 1.5×','fire-fill');
  else if (run.streak < 10 && !runes.chain.next) hint('3 clean runes for Overdrive','sparkle-duotone');
  else if (stageArt.earned && runes.chain.next===runes.chain.earned) {
    hint(runes.chain.earned + ' / ' + runes.chain.targets.length + ' runes for Overdrive','sparkle-duotone');
  } else if (stageArt.earned) hint(stageArt.name + ' complete','check-circle');
  else hint(stageArt.goal,'target');
}
function correctHint(duel) {
  const target = run.text[run.correct];
  const label = target===' ' ? 'Space' : !match && profile.exact && /[A-Z]/.test(target) ? '⇧ '+target : target;
  $('#flow').dataset.repair = label;
  const correction = target===' ' ? 'Press Space' : 'Type ' + keyName(target) + ' to continue';
  hint(correction, 'target');
  const warning = duel?.bossSpecial ? encounters[level].style.name + '. ' :
    duel?.missChain===2 ? 'One more miss triggers Fury. ' : '';
  update($('#feedback'),warning+correction);
}
let layout;
function drawText() {
  layout = null;
  quote.replaceChildren();
  quote.classList.toggle('long', run.text.length > 92);
  $('#passage').textContent = run.text;
  letters = [];
  for (const word of run.text.match(/\S+ ?/g)) {
    const box = document.createElement('span');
    box.className = 'word';
    for (const key of word) {
      const span = document.createElement('span');
      span.className = 'letter' + (key === ' ' ? ' space' : '');
      span.textContent = key;
      box.append(span);
      letters.push(span);
    }
    quote.append(box);
  }
  letters[0].classList.add('current');
  quote.scrollTop = 0;
}
// The passage is typeset once. Reuse its geometry until the viewport, font
// or content changes. Reading layout after every hit forces the browser to
// resolve all the pending animations in the middle of a fast burst of keys.
function measure() {
  if (!layout) {
    const top = quote.getBoundingClientRect().top;
    const scroll = quote.scrollTop;
    const height = quote.clientHeight;
    const boxes = letters.map(el => {
      const r = el.getBoundingClientRect();
      return {x:r.left+r.width*.5, y:r.top-top+scroll, h:r.height};
    });
    layout = {top, scroll, height, boxes, max:quote.scrollHeight-height};
  }
  return layout;
}
function revealCaret() {
  if (!letters?.[run.correct]) return;
  const page = measure();
  const {y,h} = page.boxes[run.correct];
  if (page.max>0 && (y+h > page.scroll+page.height+1 || y < page.scroll-1)) {
    page.scroll = Math.min(page.max,Math.max(0,Math.round(y-(page.height > 2.5*h ? h : 0))));
    quote.scrollTop = page.scroll;
  }
  // A zoomed page or software keyboard may hide the next line even when
  // the caret is inside the passage. Move only when that line is obscured.
  if (state!=='typing' || document.activeElement!==input || panel.open) return;
  const viewport = window.visualViewport;
  const visible = viewport?.height || innerHeight;
  const row = page.top + y - page.scroll - (viewport?.offsetTop || 0);
  if (row < -1 || row+h > visible+1) {
    window.scrollBy({top:Math.round(row+(h-visible)/2),behavior:'instant'});
    layout = null;
  }
}
function reflow() {
  layout = null;
  revealCaret();
}
function heroStyle(hero) {
  return '--tint:' + hero.color + ';--fire:' + hero.deep + ';--portrait:' +
    (heroes.indexOf(hero)*50) + '%';
}
// Small HUD portraits use the base sheet. Upgrade only the full cards
// when the roster opens, keeping the originals visible through decode.
let rosterArt;
function prepareRoster() {
  if (rosterArt || spriteDemand()<=1 || innerWidth<700) return;
  const image=rosterArt=new Image();
  image.decoding='async';
  image.fetchPriority='low';
  image.src=new URL('./assets/heroes-2x.webp',import.meta.url);
  image.decode().then(()=>{
    if (image.naturalWidth===3072 && image.naturalHeight===2048)
      panel.style.setProperty('--roster-art','url("'+image.src+'")');
  }).catch(()=>{rosterArt=null;});
}
function heroMenu() {
  const launch = !profile.hero;
  const replay = !launch && state==='idle' && scenesOn() && !match;
  if ((launch || replay) && scenesOn() && !location.hash.includes('room=')) opening.warm();
  const cards = heroes.map((hero,i) => {
    const active = hero.id === profile.hero;
    return '<button class="hero-choice" data-action="equip" data-hero="' + hero.id +
      '" style="' + heroStyle(hero) + '" aria-pressed="' + active + '" aria-keyshortcuts="' + (i+1) + '">' +
      '<span class="hero-art"></span><kbd>' + (i+1) + '</kbd>' +
      (active ? '<span class="equipped">' + icon('check-circle-fill') + ' Equipped</span>' : '') +
      '<span class="hero-card-body"><strong>' + hero.name + '</strong><b>' + icon(hero.icon) + hero.ability +
      '</b><span>' + hero.description + '</span></span></button>';
  }).join('');
  show('heroes','Choose your hero',
    '<div class="roster">' + cards + '</div><p class="roster-tip">' +
    (launch ? 'Recover 64 lost pages, one passage at a time.' :
      'Your streak carries over. After 5 clean keys, press ← or → to call an ally.') + '</p>' +
    (launch ? '' : '<div class="hero-tools"><button data-action="practice" class="replay">'+icon('sword-duotone')+' Attack practice</button>' +
      (replay ? '<button data-action="replay-opening" class="replay">'+icon('arrow-clockwise')+' Replay opening</button>' : '')+'</div>'));
  if (launch) {
    panel.insertAdjacentHTML('afterbegin','<canvas class="library-lights" aria-hidden="true"></canvas>' +
      '<div class="masthead"><span>TypeQuest</span></div>');
    panel.querySelector('.modal-head button').hidden=true;
  }
  panel.querySelector('[data-hero="' + player.hero.id + '"]').focus({preventScroll:true});
  prepareRoster();
  stopRoster=illustrateRoster(panel,motion,fullEffects);
  for (const card of panel.querySelectorAll('.hero-choice')) {
    const warm = () => warmPoses(card.dataset.hero,{preview:true});
    card.addEventListener('pointerenter',warm,{once:true});
    card.addEventListener('focus',warm,{once:true});
  }
}
function prologue() {
  opening.play(player.hero,run.text.split(' ')[0],touch);
}
function equip(id, instant = false) {
  const hero = heroFor(id);
  const first = !profile.hero;
  profile.hero = hero.id;
  saveProfile(profile);
  backdrop.reset();
  keySparks?.reset();
  surge.reset();
  setHero(hero);
  runes.attune();
  hide();
  normalHint();
  if (first && location.hash.includes('room=')) checkInvite();
  if (!panel.open) {
    if (state==='idle' && !instant) {
      if (first && scenesOn() && !match && !location.hash.includes('room=')) prologue();
      else entrance();
    }
    playSound('start');
  }
}
function setHero(hero) {
  score.equip(hero);
  reflectTechnique();
  teamView.equip(hero);
  player.equip(hero.id,!!profile.hero);
  document.body.style.setProperty('--tint',hero.color);
  document.body.style.setProperty('--fire',hero.deep);
  document.body.style.setProperty('--portrait',heroes.indexOf(hero)*50 + '%');
  $('#heroes').title = hero.name + ' · Change hero';
  $('#power-name').innerHTML = icon(hero.icon) + hero.ability;
  $('#power').title = hero.name + ' · ' + hero.description;
  $('#power').setAttribute('aria-label',hero.ability + '. ' + hero.description + (match ? '' : ' Change hero.'));
  $('#power').disabled = !!match;
  $('#heroes').disabled = !!match;
  showCharge(chargeFor(hero.id,run));
  reflectStreak(run.streak);
}

let pulseCharge, pulseAnimation, pulseStreak, missAnimation;
function stopPulses() {
  missAnimation?.cancel();
  missAnimation=undefined;
  pulseCharge?.cancel();
  pulseAnimation?.cancel();
  pulseStreak?.cancel();
}
function reflectTechnique() {
  const label=$('#power-state');
  const status=solo?.armed ? 'Finisher ready' : solo?.primed ? 'Empowered' : '';
  if (label.textContent===status) return;
  label.hidden=!status;
  label.textContent=status;
}
function showCharge({count,cap,special}, now=performance.now()) {
  update($('#charge'),count + ' / ' + cap);
  const bar = $('#power');
  bar.querySelector('.power-track b').style.transform = 'scaleX('+count/cap+')';
  if (motion() && special && !profile.dimFlashes) {
    pulseCharge?.cancel();
    pulseCharge = bar.animate([{filter:'brightness(1.9)',transform:'scale(1.09)'},
      {filter:'none',transform:'none'}],360);
    pulseCharge.startTime=now;
  }
}
const streakStat=$('#streak-stat');
const combo=$('#combo');
const streakValue=$('#streak');
const game=$('#game');
function reflectStreak(streak) {
  const tier=streakTier(streak);
  combo.style.setProperty('--chain',streakProgress(streak));
  if (game.dataset.tier===String(tier)) return;
  game.dataset.tier=tier;
  game.style.setProperty('--intensity',tier/5);
  for (let i=0;i<combo.children.length;i++) combo.children[i].classList.toggle('lit',i<tier);
  const next=tiers[tier+1];
  streakStat.title=next ? next[1]+'× at '+next[0]+' correct keys' : 'Maximum multiplier · 5×';
}

// Match the progress-ring decay to the player's last interval. A stronger
// beat receives a longer release, but fast typing never accumulates rings.
function strikePulse(now,beat,accent,heavy) {
  if (!motion() || profile.dimFlashes) return;
  const size=heavy ? 4.5 : accent ? 3.1 : 2.2;
  const duration=heavy ? 340 : Math.max(110,Math.min(280,beat.interval*1.18));
  pulseAnimation?.cancel();
  pulseAnimation=$('#flare').animate([
    {transform:'scale(.35)',opacity:1},
    {transform:'scale('+size+')',opacity:0},
  ],{duration,easing:'cubic-bezier(.22,.68,.34,1)'});
  pulseAnimation.startTime=now;
  if (heavy || accent) {
    pulseStreak?.cancel();
    pulseStreak=streakValue.animate([
      {transform:'scale(1)',color:'var(--tint)'},
      {transform:'scale('+(heavy ? 1.23 : 1.08)+')',color:'var(--tint)',offset:.25},
      {transform:'none'},
    ],{duration:heavy ? 285 : duration,easing:'ease-out'});
    pulseStreak.startTime=now;
  }
}

const wave = [...document.querySelectorAll('#flow i')];
const bars = Array(wave.length).fill(.13);
function reflectFlow(hit) {
  const beat = hit?.beat ?? 0;
  const flow = $('#flow');
  update(flow.querySelector('b'),beat);
  flow.classList.toggle('steady',beat>=flowAt);
  if (!beat) bars.fill(.13);
  else {
    bars.shift();
    bars.push(Math.min(1,.26+hit.energy*.36+hit.flow*.23+(beat%4===0 ? .22 : 0)));
  }
  if (motion() || !beat) {
    for (let i=0;i<wave.length;i++) wave[i].style.transform = 'scaleY('+bars[i].toFixed(2)+')';
  }
}

function begin(i, start = null, challenge = null, recap = null) {
  finisher.cancel();
  if (!recap) {
    cinema.cancel();
    $('#round-results').replaceChildren();
  }
  dismissEntrance();
  previousRun = recap;
  transition = null;
  const resultButton = $('#recap');
  resultButton.hidden = !recap;
  if (recap) {
    resultButton.innerHTML = goldStars(recap.rating) + '<span>' + recap.data.wpm + ' WPM · ' + recap.data.accuracy +
      '%</span><b>Results ' + icon('caret-right') + '</b>';
    resultButton.title = quotes[recap.index].author + ' · ' + recap.stats;
    resultButton.setAttribute('aria-label', 'Previous results for ' + resultButton.title);
  }
  quest = challenge;
  pauseAt = null;
  level = i;
  resultsScreen = null;
  if (!match?.series || match.series.round===1) seriesAwards.length=0;
  backdrop.reset();
  keySparks?.reset();
  surge.reset();
  stopPulses();
  if (!match && !quest) {
    profile.level = level;
    saveProfile(profile);
  }
  run = new Run(match ? match.text : q().text, start);
  checkpoints.length = 0;
  rhythm = new Rhythm();
  score = new BattleScore();
  solo = match ? null : new SoloCombo();
  finishingMove = null;
  const section = match?.mode==='coop' && match.players.length>1;
  stageArt = new StageArt(level,run.text,section);
  scoreView.start(level,stageArt,match);
  reflectFlow();
  delete $('#flow').dataset.repair;
  clearTimeout(readTimer);
  $('#feedback').textContent = '';
  $('#count').setAttribute('aria-valuemax',run.text.length);
  $('#count').setAttribute('aria-valuenow','0');
  setHero(heroFor(match?.players[match.index]?.hero ?? profile.hero));
  state = start === null ? 'idle' : 'countdown';
  document.body.classList.remove('playing');
  $('#countdown').hidden = start === null;
  $('#campaign').classList.toggle('active', !match);
  $('#multi').classList.toggle('active', !!match);
  $('#campaign').setAttribute('aria-current',match ? 'false' : 'page');
  $('#multi').setAttribute('aria-current',match ? 'page' : 'false');
  const label=document.createElement('span');
  $('#level').replaceChildren(label);
  label.textContent='Level '+pad(level+1);
  if (match || quest) {
    const prefix=document.createElement('span');
    prefix.className='battle-format';
    prefix.textContent=(match ? match.title : quest.pace ? 'Pace race' : 'Daily')+' · ';
    label.prepend(prefix);
  }
  $('#author').textContent = q().author;
  const title = q().source.split(',')[0].replace(/ [0-9]+(\.[0-9]+)?$/, '');
  $('#byline').innerHTML = (title.length < 38 ? title + '<i></i>' : '') + q().year;
  versus.begin(match,encounters[i]);
  scenery.level(i,encounters[i]);
  if (versus.active) {
    battle.cancel();
    $('#spell').hidden=true;
    delete $('#landscape').dataset.phase;
  } else battle.begin(i, run, match);
  if (!match?.series) $('#level').title = 'Chapter ' + (1 + Math.floor(i / 8)) + ' · ' + worldName(i);
  $('#race').hidden = !match;
  $('#map').innerHTML = match ? icon('sign-out') + 'Leave room' : icon('map-trifold') + 'Level map';
  $('#restart').hidden = !!match && !match.host;
  $('#restart').innerHTML = match ? icon('users') + 'Lobby' : icon('arrow-clockwise') + 'Restart <kbd>Esc</kbd>';
  $('#hint').disabled = false;
  input.value = inputAnchor;
  drawText();
  runes.begin(level,run,section,letters);
  if (match) {
    if (!versus.active) $('#race').innerHTML = match.players.map((p,i) =>
      '<div><span>' + (match.index === i ? 'You' : p.name) + '</span><div class="meter"><div></div></div><small>0%</small></div>').join('');
    paintRace();
  }
  faceoff.begin(match);
  hide();
  normalHint();
  refresh();
  if (touch && (document.activeElement === input || match)) focusGame();
  else if (!touch) window.scrollTo({ top: 0, behavior: 'instant' });
  // A skipped transition can start typing before a scroll event is delivered.
  layout = null;
  if (!recap && profile.hero && !versus.active) entrance();
  if (match?.continuous || match?.series) previewNext();
}
function paintRace(remote = true) {
  if (!match) return;
  if (versus.active) {
    versus.paint();
    if (match.clash && !run.wrong && !match.mine) normalHint();
    return;
  }
  if (remote && match.state === 'playing') battle.update(run, match);
  $('#race').querySelectorAll(':scope > div').forEach((track, i) => {
    const p = match.players[i];
    const n = i === match.index ? run.correct : p.score?.correct || 0;
    const value = Math.floor(100 * n / match.lengthFor(i)) + '%';
    track.querySelector('.meter div').style.width = value;
    track.querySelector('small').textContent = value === '100%' ? 'Done' : p.left ? 'Left' : value;
  });
}
function update(el, value) {
  const next = String(value);
  if (el.textContent !== next) el.textContent = next;
}
function refresh() {
  const now = pauseAt ?? performance.now();
  if (state === 'countdown') {
    const t = Math.ceil((run.start - now) / 1000);
    update($('#countdown'), t > 0 ? t : '');
    faceoff.tick(now);
    if (t <= 0) {
      $('#countdown').hidden = true;
      state = 'typing';
      document.body.classList.add('playing');
      playSound('start');
      if (versus.active && scenesOn()) {
        backdrop.enter(run.start);
        player.entrance(run.start);
      }
      if (!touch) focusGame();
    }
  }
  if (state==='typing' && rhythm.expire(now)) reflectFlow();
  const data = run.metrics(now);
  update($('#wpm'), data.wpm);
  update($('#accuracy'), data.accuracy + '%');
  update($('#streak'), data.streak);
  update($('#time'), timeString(data.elapsed));
  $('#progress').parentElement.style.setProperty('--completion',data.correct/run.text.length);
  const pace = bestPace();
  const pacer = $('#pacer');
  pacer.hidden = !pace || state !== 'typing';
  if (!pacer.hidden) {
    const target = quest?.elapsed || 12000 * run.text.length / pace;
    pacer.style.transform = 'translateX(' + Math.min(100, data.elapsed * 100 / target) + '%)';
    pacer.title = (quest?.pace ? 'Target · ' : 'Personal best · ') + pace + ' WPM';
  }
  update($('#count'), data.correct + ' / ' + run.text.length);
  update($('#xp span'), (profile.xp + (state === 'done' ? 0 : data.correct + runes.chain.bonus)) + ' XP');
}
function celebrate() {
  if (!motion() || !canvasParticles() || profile.dimFlashes) return;
  const {deep,color} = player.hero;
  const palette = [deep,color,'#fff7df',color];
  for (let i=0;i<38;i++) {
    const star = document.createElement('i');
    star.className = 'spark';
    Object.assign(star.style,{left:'50%',top:'92px',background:palette[i%palette.length]});
    panel.append(star);
    const to = 'translate(' + (Math.random()-.5)*480 + 'px,' + (-10-Math.random()*92) + 'px) rotate(150deg)';
    star.animate([{transform:'scale(.7)',opacity:1},{transform:to,opacity:0}],
      {duration:900,easing:'ease-out'}).onfinish = () => star.remove();
  }
}
function backspace() {
  if (state!=='typing' || panel.open || cinema.active || opening.active || match?.mine ||
      (match?.finishBy && performance.now()>=match.finishBy)) return;
  const action = run.backspace();
  if (!action) return;
  solo?.rewind(run);
  reflectTechnique();
  clearTimeout(readTimer);
  delete $('#flow').dataset.repair;
  const el = letters[run.correct];
  el.classList.remove('wrong');
  missAnimation?.cancel();
  missAnimation=undefined;
  if (action==='undo') {
    const prior = checkpoints.pop();
    score.rewind(prior.score,run,player.hero);
    Object.assign(stageArt,prior.art);
    rhythm.reset();
    rhythm.best = prior.best;
    reflectFlow();
    letters[run.correct+1].classList.remove('current');
    el.classList.remove('typed','fixed');
    el.classList.add('current');
    $('#count').setAttribute('aria-valuenow',run.correct);
    stopPulses();
    keySparks?.reset();
    surge.reset();
    runes.rewind(run.correct);
    if (versus.active) backdrop.reset();
    else battle.rewind(run,match);
    scoreView.reflect(score,null);
    // Restore the meter value at a charge boundary without casting again.
    const lastKey = run.streak && (run.text[run.correct-1]===' ' ? 'space' : 'key');
    const charge = chargeFor(player.hero.id,run,lastKey);
    showCharge({...charge,special:false});
    reflectStreak(run.streak);
    refresh();
    if (match) {
      match.update(versus.metrics(run.metrics(performance.now()),runes.chain.overdrive,charge.count,runes.chain.results));
      paintRace(false);
    }
  }
  // Clearing an error leaves a protected finisher in flight. Only an
  // actual undo rewinds the stage and its actor together.
  if (action==='undo' || !backdrop.featured) player.recall(performance.now());
  normalHint();
  revealCaret();
  update($('#feedback'),(action==='clear' ? 'Mistake cleared. ' : 'Deleted. ')+
    'Next, '+keyName(run.text[run.correct])+'. '+run.correct+' of '+run.text.length+'.');
}

function press(key) {
  if (opening.active) {
    opening.stop();
    // An unrelated key can dismiss the movie without starting the clock.
    if (key!==run.text[0] && (profile.exact || key.toLowerCase()!==run.text[0].toLowerCase())) return;
  }
  if (cinema.active) {
    if (match) return;
    if (cinema.active.receipt || key === ' ') return skip();
    const first = quotes[cinema.active.index].text[0];
    if (key !== first && (profile.exact || first.toLowerCase() !== key.toLowerCase())) return;
    skip();
  }
  if (match?.finishBy && performance.now()>=match.finishBy) return;
  if (panel.open || state === 'done' || match?.mine || (match && match.state !== 'playing')) return;
  const now = performance.now();
  if (state === 'countdown') {
    if (now < run.start) return;
    refresh();
  }
  dismissEntrance();
  const first=state==='idle';
  const index = run.correct;
  const el = letters[index];
  const result = run.press(key, now, !match && profile.exact);
  if (!result) return;
  if (first) deferPreview();
  clearTimeout(readTimer);
  // Read the old position before any class or text changes. Scroll only
  // when a new word can be on a different line.
  if (result !== 'miss') {
    checkpoints.push({score:{...score},art:{...stageArt},best:rhythm.best});
  }
  const charge = chargeFor(player.hero.id,run,result);
  const beat = rhythm.hit(now,result==='miss');
  const captured = result !== 'miss' && runes.update(run,now);
  const special = charge.special || captured;
  const techniqueState=solo?.hit(run,{now,result,special,hero:player.hero.id});
  const milestone=techniqueState?.promoted ?? (result!=='miss' && run.streak%10===0);
  const overdrive = runes.chain.overdrive;
  const artHit = stageArt.update(run,{result,beat:beat.beat,special,captured,overdrive});
  const award = score.apply(run,{result,special,overdrive,stageArt:artHit});
  if (techniqueState?.finisher) finishingMove=techniqueState.finisher;
  if (award?.link || techniqueState?.finisher) runes.clear();
  reflectTechnique();
  if (motion() && profile.particles && (!localSparks || result!=='miss')) {
    const page = measure();
    const box = page.boxes[index];
    const feedback=localSparks ? keySparks : surge;
    feedback.hit({now, hero:player.hero.id, streak:run.streak, ignition:!!award?.ignition,
      x:box.x, y:page.top+box.y+box.h*.26-page.scroll, miss:result==='miss',
      headroom:box.h*(box.y-page.scroll<box.h*.5 ? .54 : .27),
      final:run.end!==null, special:special || artHit || !!techniqueState?.finisher, overdrive,
      rhythm:beat, space:result==='space', intensity:profile.dimFlashes ? 'soft' : profile.intensity});
  }
  if (state !== 'typing') document.body.classList.add('playing');
  state = 'typing';
  playSound(result,run.streak,beat);
  // A shared passage is the animation score in multiplayer. Reconstruct
  // the same release on the other device without sending the pressed key.
  const glyph=match && result!=='miss' ? run.text[index] : key;
  const technique=keyMove(player.hero.id,glyph,run.correct);
  const duel = versus.active ?
    versus.strike(run,result,special,overdrive,beat,!!artHit,!!award?.ignition,now,technique) :
    battle.update(run,match,result,special,overdrive,beat,artHit ? stageArt.name : '', !!award?.ignition,now,award?.link,technique,techniqueState);
  if (duel?.take && !duel.bossSpecial) playSound('slash');
  if (duel?.reversal) playSound('arrival');
  scoreView.reflect(score,award,now);
  reflectFlow(beat);
  showCharge(charge,now);
  reflectStreak(run.streak);
  if (result === 'miss') {
    teamView.reflect(run,score,!match);
    stopPulses();
    if (!index) revealCaret();
    runes.clear();
    el.classList.add('wrong');
    correctHint(duel);
    if (duel?.bossSpecial && motion()) playSound('break');
    if (motion()) missAnimation=el.animate([{transform:'translateX(-3px)'},{transform:'translateX(3px)'},{transform:'none'}], 135);
  } else {
    missAnimation?.cancel();
    missAnimation=undefined;
    strikePulse(now,beat,result==='space' || (beat.beat>=flowAt && beat.beat%4===0),
      milestone || special || artHit || award?.promoted);
    const fixed = run.misses.has(index);
    if (fixed) delete $('#flow').dataset.repair;
    el.classList.remove('current','wrong');
    el.classList.add('typed');
    if (fixed) el.classList.add('fixed');
    letters[run.correct]?.classList.add('current');
    $('#count').setAttribute('aria-valuenow',run.correct);
    if (techniqueState?.finisher) update($('#feedback'),techniqueState.finisher+' released.');
    else if (solo?.armed) update($('#feedback'),finisherNames[player.hero.id]+' ready at the next space.');
    else if (solo?.primed && run.streak===35) update($('#feedback'),'Next special empowered.');
    else if (score.art && artHit) update($('#feedback'),stageArt.name+' activated. 500 bonus points.');
    else if (award?.ignition) update($('#feedback'),'Overdrive. 1,000 bonus points. Double key points.');
    else if (fixed || index===0) update($('#feedback'),'');
    if (result === 'space' || index===0) revealCaret();
    if (techniqueState?.finisher) playSound(player.hero.id);
    else if (award?.link) playSound(award.link.ally.id);
    else if (techniqueState?.empowered) playSound('empowered');
    else if ((special || artHit || milestone) && run.end === null) {
      if (special || artHit) playSound(player.hero.id);
      else playSound('streak');
    }
    normalHint();
  }
  refresh();
  const metrics = run.metrics(now);
  if (match) {
    if (run.end!==null) metrics.points=score.total;
    match.update(versus.metrics(metrics,overdrive,charge.count,runes.chain.results));
    if (match?.state==='playing') paintRace(false);
    if (match?.mine && state !== 'done') normalHint();
  } else if (run.end !== null) finish(metrics);
}
function aboutText() {
  return '<p class="fact">' + q().fact + '</p><a class="source" target="_blank" rel="noopener noreferrer" href="' +
    q().url + '">' + q().source + ' ' + icon('arrow-square-out') + '</a>';
}
function scoreGrid(pairs) {
  return '<div class="scores">' + pairs.map(([number, label]) => '<div><strong>' + number +
    '</strong><small>' + label + '</small></div>').join('') + '</div>';
}
function goldStars(count) {
  return '<span class="stars">' + [1,2,3].map(n => icon(n <= count ? 'star-fill' : 'star')).join('') + '</span>';
}
function finish(data, players = []) {
  state = 'done';
  runes.clear();
  document.body.classList.remove('playing');
  const mode = match?.mode || (quest ? quest.pace ? 'challenge' : 'daily' : 'solo');
  const party = players.length > 1;
  const series = match?.series;
  const championship = !!series?.champion;
  const outcome = mode==='versus' && party ? duelResult(players,run.text.length,match.index,icon,match.clash,series) : null;
  // Never convert a partial run into XP, a personal best or an unlock.
  if (data) profile.bestFlow = Math.max(rhythm.best,profile.bestFlow);
  const result = data ? record(profile, data, level, quotes.length, mode, outcome?.won, quest?.day, runes.chain.earned, score) :
    {rating:0,xp:0,saved:true};
  if (series) seriesAwards[series.round-1]=result;
  refresh();
  const last = level === quotes.length - 1;
  const chapter = Math.floor(level / 8);
  const complete = !match && !quest && profile.best[level] && (level + 1) % 8 === 0 &&
    Array.from({length:8},(_,i) => !!profile.best[chapter * 8 + i]).every(Boolean);
  const title = mode === 'daily' ? 'Daily quest complete!' : mode === 'challenge' ?
    (data.elapsed < quest.elapsed ? 'You beat the pace!' : 'Pace race complete') :
    party ? (outcome?.title ?? 'Quest complete!') :
    !match && last && Object.keys(profile.best).length === quotes.length ? 'Campaign complete!' :
    complete ? 'Chapter ' + (chapter+1) + ' complete!' : data.errors === 0 ? 'Perfect run!' : 'Level complete!';
  const other = !party ? '' : outcome?.other ?? ('<div class="standings"><b>Team time · ' +
    (Math.max(...players.map(p=>p.score.elapsed))/1000).toFixed(2)+'s</b>'+
    players.map(({name,score},i) => '<div class="' + (i===match.index ? 'self' : '') + '">' +
      icon('check-circle')+'<b>' + name + (i===match.index ? ' (you)' : '') +
      (score.points!=null ? '<small>'+number(score.points)+' pts</small>' : '') + '</b>' +
      '<span>' + score.wpm + ' WPM</span><span>' + (score.elapsed/1000).toFixed(2) + 's</span></div>').join('') + '</div>');
  const controls = championship ? '<div class="series-actions buttons">'+button('leave','Leave room','sign-out','plain')+
    (match.host ? button('lobby','Lobby','users','secondary')+button('retry','Rematch','arrow-clockwise','primary') :
      '<span class="dim">Waiting for the host to choose a rematch or return to the lobby.</span>')+'</div>' :
    match && !match.host ? '<p class="dim">Waiting for the host to choose the next round.</p>' :
    '<div class="buttons">' + button('retry',match ? 'Rematch' : 'Retry','arrow-clockwise','secondary') +
    (quest ? button('home','Campaign','map-trifold','primary') :
     button(last ? (match ? 'lobby' : 'all') : 'next',last ? match ? 'Lobby' : 'Level map' : 'Next level',last ? 'map-trifold' : 'arrow-right','primary')) + '</div>';
  if (!outcome) playSound('level');
  const progress = mode === 'daily' ? '<div class="seal">' + icon('fire-fill') + profile.daily.streak +
    ' day streak' + (result.bonus ? ' · 100 bonus XP included' : '') + '</div>' : mode === 'challenge' ?
    '<div class="seal">' + icon('flag-banner') + quest.pace + ' WPM target · ' +
    (Math.abs(quest.elapsed - data.elapsed)/1000).toFixed(2) + 's ' + (data.elapsed < quest.elapsed ? 'ahead' : 'behind') + '</div>' : complete ? '<div class="seal">' + icon('shield-star-duotone') + chapterNames[chapter] + ' · ' +
    chapterStars(chapter) + ' / 24 stars</div>' : '';
  const follow = !match && !quest && !last ? '<div class="upnext">Next · ' + worldName(level+1) + ' · ' + quotes[level+1].author + '</div>' : '';
  const actions = championship ? '' : match ? '<div class="below">' + (match.host && !last && !series ? button('lobby','Lobby','users','plain') : '') + button('leave','Leave room','sign-out','plain') + '</div>' :
    '<div class="below">' + button('map','Level map','map-trifold','plain') + button('board','Leaderboard','trophy','plain') + '</div>';
  // Keep the board optional and off the input path. Only complete solo runs qualify.
  if (!match) rememberRun(data);
  const share = !match && canRank(level, data) ? button('submit','Share ' + data.wpm + ' WPM on leaderboard','trophy','post') : '';
  const details = championship ? seriesReport(match,seriesAwards,icon) : outcome ? other +
    '<p class="duel-guide">Most HP wins · 650 accuracy + '+
    (match.clash ? '290 speed + 20 per captured rune' : '350 speed')+'</p>' +
    (data ? '<div class="awards">'+goldStars(result.rating)+'<b>+'+result.xp+' XP</b><b>'+number(score.total)+' style pts</b></div>'+
      (result.saved?'':'<p>Storage is unavailable. Progress lasts until you reload.</p>') :
      '<p class="dim">Passage unfinished. No XP or records awarded.</p>') :
    '<div id="boss-win">' + icon('shield-star-duotone') + encounters[level].title + ' defeated</div>' +
    '<div class="awards">' + goldStars(result.rating) + '<b>+' + result.xp + ' XP</b>' +
    (result.personalBest ? '<b>Speed record!</b>' : '') + '</div>' + progress +
    battleReport(score,stageArt,result,level) +
    (finishingMove ? '<div class="flow-score">'+icon('sword-duotone')+' Combo finisher · '+finishingMove+'</div>' : '') +
    '<div class="rune-score">' + icon('sparkle-duotone') + runes.chain.earned + ' / ' + runes.chain.targets.length +
      ' runes · +' + runes.chain.bonus + ' XP' + (runes.chain.overdrive ? ' · Overdrive' : '') + '</div>' +
    (rhythm.best>=flowAt ? '<div class="flow-score">' + icon('chart-line-up') + ' Best flow · ' + rhythm.best + ' steady keys</div>' : '') +
    scoreGrid([[data.wpm,'WPM'],[data.accuracy+'%','Accuracy'],[data.longest,'Best streak'],[(data.elapsed/1000).toFixed(1)+'s','Time']]) +
    other + (mode === 'coop' ? '<blockquote>“' + q().text + '”</blockquote>' : '') +
    '<div class="history-note"><b>' + q().author + ' · ' + q().year + '</b>' + aboutText() + '</div>' +
    (!result.saved ? '<p>Storage is unavailable. Progress lasts until you reload.</p>' : '') +
    share;
  const heading=championship ? title+'<span class="series-mode">'+match.title+' · Best of '+match.format+'</span>' : title;
  resultsScreen = [heading,details + controls + follow + actions];
  const more = match ? match.advancing : !quest && !last;
  const verdict = party ? (outcome?.verdict ?? 'TEAM CLEAR!') :
    complete ? 'CHAPTER CLEAR!' : data.errors ? 'VICTORY!' : 'PERFECT!';
  const stats = data ? data.wpm + ' WPM   ·   ' + data.accuracy + '%   ·   +' + result.xp + ' XP' : 'Passage unfinished';
  if (outcome) {
    // Store the run immediately above. Only presentation waits for the
    // confirmed winner. A fresh lobby/round always cancels stale callbacks.
    if (panel.open) hide();
    if (!more) input.blur();
    versus.settle(outcome);
    const nextLevel=match.nextLevel;
    const reveal=()=>{
      playSound('level');
      if (more) return advance({index:level,nextLevel,title,verdict,stats,standings:other});
      show('results', ...resultsScreen);
      if (outcome.won) celebrate();
    };
    if (outcome.victor) hint(outcome.won ? 'Victory' : outcome.victor.player.name+' wins','trophy');
    if (outcome.victor) finisher.play(outcome.victor,match,reveal);
    else reveal();
    return;
  }
  if (more) {
    const recapControls = '<div class="buttons">' + button('replay','Retry','arrow-clockwise','secondary') +
      button('close','Continue','arrow-right','primary') + '</div>';
    transition = {index:level, title, verdict, stats, points:score.total, rating:result.rating, data,
      standings:other, screen:[title,details + recapControls + actions]};
    if (match || profile.autoNext) {
      advance(transition);
      return;
    }
  }
  input.blur();
  const receipt=()=>{
    show('results', ...resultsScreen);
    celebrate();
  };
  // A manual clear still shows the knockout. Record the result first, then
  // reuse the same skippable transition without ever creating another run.
  if (!match && motion() && (scenesOn() || backdrop.featured)) {
    fitOverlay();
    cinema.play({receipt,verdict,stats,points:score.total,rating:result.rating,followThrough:backdrop.remaining},scenesOn());
  } else receipt();
}

function chapterStars(chapter) {
  return Array.from({length:8},(_,i) => profile.best[chapter * 8 + i]?.stars || 0).reduce((a,b)=>a+b,0);
}
function dailyCard() {
  const { day, level:i } = dailyQuest(quotes.length);
  const done = profile.daily?.day === day;
  return '<button data-action="daily" class="daily-card">' + icon(done ? 'check-circle-fill' : 'compass') +
    '<span>Daily quest<span class="quest-author"> · ' + quotes[i].author + '</span><small>' + worldName(i) + ' · ' + quotes[i].text.length + ' keys</small></span>' +
    '<b>' + (done ? profile.daily.streak + ' day streak' : '+100 XP') + '</b>' + icon('caret-right') + '</button>';
}
// Crop head-and-shoulders previews from the same artwork as the arena.
// Delay fetching distant chapters until the map scrolls near them.
function portrait(i) {
  const [x,y,w,h] = sprites[i];
  const d = h * .51;
  const offset = 50 - 100*(x+w/2)/d;
  return '<span class="bust" aria-hidden="true" style="--glint:' + encounters[i].color + '">' +
    '<img alt="" loading="lazy" decoding="async" src="./assets/boss-' + Math.floor(i/8) + '.webp" ' +
    'style="width:' + (100*1536/d) + '%;left:' + offset + '%;top:' + (6-100*y/d) + '%;clip-path:inset(' +
    (y/10.24) + '% ' + ((1536-x-w)/15.36) + '% ' + ((1024-y-h)/10.24) + '% ' + (x/15.36) + '%)"></span>';
}
function levelMap() {
  const rows = quotes.map((item,i) => {
    const best = profile.best[i];
    const arcade = profile.arcade[i];
    const locked = i > profile.unlocked;
    const c = Math.floor(i/8);
    const band = i % 8 === 0 ? '<div class="chapter">' + icon('shield-star') + (c+1) + ' · ' + chapterNames[c] +
      '<span>' + chapterStars(c) + ' / 24 ' + icon('star-fill') + '</span></div>' : '';
    return band + '<button class="level-row ' + (level === i ? 'selected' : '') + '" data-action="choose" ' + (level===i?'aria-current="step" ':'') + 'data-level="' + i +
      '" ' + (locked ? 'disabled' : '') + '><span>' + pad(i+1) + '</span>' + portrait(i) + '<div>' + item.author +
      '<small>' + worldName(i) + ' · ' + item.text.length + ' HP</small></div>' +
      (best ? '<div class="map-best">' + goldStars(best.stars) + '<small>' + best.wpm + ' WPM' +
      '<span class="rune-best" title="Best runes"> ◆ ' + (best.runes || 0) + '/3</span></small>' +
      (arcade ? '<small class="map-pts">' + number(arcade.points)+' pts</small>' : '') + '</div>' : '') +
      icon(locked ? 'lock-simple' : 'caret-right') + '</button>';
  }).join('');
  show('levels', 'Level map', '<p class="dim">' + Object.keys(profile.best).length + ' of ' + quotes.length +
    ' cleared. Finish a passage to unlock the next.</p>' +
    '<button class="read-book" data-action="chronicle">'+chapterBook(level>>3)+'<span>Chronicle<small>'+
    Object.values(profile.arcade).filter(a=>a.art).length+' / 64 stage arts</small></span>'+icon('caret-right')+'</button>' + dailyCard() +
    '<label class="map-search">' + icon('compass') +
    '<input id="find-level" type="search" placeholder="Author, place or level" aria-label="Find an author, place or level" autocomplete="off" spellcheck="false">' +
    '<span id="level-hits" role="status"></span></label><div class="levels-list">' + rows + '</div>');
  wireSearch(panel,quotes,worldName);
  if (!touch) $('#find-level').focus({preventScroll:true});
  const list = $('.levels-list');
  const row = list.querySelector('.selected');
  const space = Math.max(0,list.clientHeight - row.offsetHeight);
  list.scrollTop = Math.max(0,row.offsetTop - Math.min(space/2,list.clientHeight*.35));
}
function statistics() {
  const best = Object.values(profile.best);
  const fastest = Math.max(0,...best.map(x => x.wpm));
  const longest = Math.max(0,...best.map(x => x.streak));
  const recent = profile.history;
  const totalRunes = best.reduce((sum,stage)=>sum+(stage.runes || 0),0);
  const high = Math.max(1,...recent.map(x => x.wpm));
  const scores=Object.values(profile.arcade);
  show('stats', 'Your stats', scoreGrid([[fastest,'Best WPM'],[longest,'Top streak'],[best.length + '/' + quotes.length,'Levels'],[profile.xp,'XP']]) +
    '<div class="achievements">' + [['trophy','Best scores combined',number(scores.reduce((n,s)=>n+s.points,0))+' pts'],
      ['book-open-duotone','Stage arts',scores.filter(s=>s.art).length+' / '+quotes.length],
      ['chart-line-up','Longest flow',profile.bestFlow + ' keys'],['sparkle-duotone','Runes collected',totalRunes+' / '+quotes.length*3],['star','Perfect passages',best.filter(x => x.stars === 3).length],['flag-banner','Versus wins',profile.wins],
      ['users','Co-op finishes',profile.team],['keyboard','Total runs',profile.plays]].map(([i,name,v]) =>
      '<div>' + icon(i) + name + '<b>' + v + '</b></div>').join('') + '</div>' +
    teamCollection(profile.teams,icon)+
    (recent.length ? '<h3>Recent runs</h3>' + recent.slice(0,5).map(item =>
      '<div class="recent"><span>' + quotes[item.level].author + '<small>' +
      ({solo:'Campaign',coop:'Co-op',versus:'Versus',daily:'Daily quest',challenge:'Pace race'})[item.mode] + (item.points!=null ? ' · '+number(item.points)+' pts' : '')+'</small></span><div class="meter"><div style="width:' +
      Math.round(100 * item.wpm/high) + '%"></div></div><b>' + item.wpm + ' WPM</b><small>' + item.accuracy + '%</small></div>').join('') :
      '<p class="dim">Finish your first passage to see your speed history.</p>') +
    '<p class="footnote">Saved in this browser. Co-op runs count toward XP and recent runs.</p>');
}
function settings() {
  show('settings','Settings',preferences(profile,icon));
  reflectPreferences(panel,profile,prefersStill.matches);
  panel.querySelector('[name=textSize]:checked').focus({preventScroll:true});
}
function playerField(optional = false) {
  return '<label class="level-select">Display name<input maxlength="20" id="nickname" type="text" placeholder="' +
    (optional ? 'Optional' : 'Choose a nickname') + '" autocomplete="off"></label>';
}
function chooseLevel(i, id) {
  return '<select id="' + id + '">' + quotes.map((item, j) =>
    '<option value="' + j + '" ' + (j === i ? 'selected' : '') + '>' + pad(j + 1) + ' · ' + item.author + '</option>').join('') + '</select>';
}
function roomHeroes(selected = profile.hero) {
  const current = heroFor(selected);
  return '<div class="room-heroes" role="group" aria-label="Your hero">' + heroes.map(hero =>
    '<button id="room-' + hero.id + '" data-action="room-hero" data-hero="' + hero.id +
    '" aria-pressed="' + (hero === current) + '" title="' + hero.ability + ' · ' + hero.description +
    '" style="' + heroStyle(hero) + '"><i class="portrait"></i><span>' + hero.name + '</span>' +
    icon('check-circle-fill') + '</button>').join('') + '</div>';
}
function roomMode(value) {
  return {mode:value==='clash' ? 'versus' : value,clash:value==='clash'};
}
function roomRules(mode) {
  return mode === 'coop' ? 'Split the passage and defeat the boss together.' :
    mode === 'clash' ? 'Most HP wins. <b>650 accuracy</b> + <b>290 speed</b>. First clean capture of each rune earns <b>20 guard</b>.' :
    'Most HP at the finish wins. <b>65% accuracy</b> + <b>35% speed</b>.';
}
const formats = [[1,'Single'],[3,'Best of 3'],[5,'Best of 5']];
function formatPicker() {
  return '<fieldset class="segments format-picker"'+(selection==='coop'?' hidden':'')+
    '><legend class="sr">Match format</legend><div>'+formats.map(([n,label]) =>
      '<label><input type="radio" name="format" value="'+n+'"'+(format===n?' checked':'')+
      '><span>'+label+'</span></label>').join('')+'</div></fieldset>';
}
function multiplayer() {
  const choice = (id, name, symbol) => '<button class="choice ' + (selection === id ? 'selected' : '') +
    '" data-action="' + id + '" aria-pressed="' + (selection === id) + '">' + icon(symbol) + '<span>' + name +
    '</span>' + icon(selection === id ? 'check-circle-fill' : 'caret-right') + '</button>';
  show('multi','Multiplayer','<div class="modes">' +
    choice('versus','Versus','sword-duotone') + choice('clash','Rune Clash','sparkle-duotone') + choice('coop','Co-op','users-duotone') +
    '</div>'+formatPicker()+'<p class="room-rules" aria-live="polite">' + roomRules(selection) + '</p>' + roomHeroes() +
    '<div class="roster-fields">' + playerField(true) + '<label class="level-select">Starting passage' + chooseLevel(level,'pick') +
    '</label></div>' + (location.protocol === 'https:' ?
    '<label class="setting"><span>Prefer direct connection<small>WebRTC may share your IP address. An encrypted relay is the backup.</small></span>' +
    '<input type="checkbox" id="direct"' + (peer ? ' checked' : '') + '></label>' : '') +
    button('host','Create room','link-simple','primary full') +
    '<label for="roomCode" class="join-label">Have an invite?</label><div class="invite join-code">' +
    '<input id="roomCode" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="2048" ' +
    'placeholder="Paste link or code" aria-describedby="joinHint" enterkeyhint="go">' +
    button('join-code','Join','arrow-right','secondary') + '</div><div id="joinHint" role="status"></div>');
  $('#nickname').value = profile.nickname || '';
  $('#roomCode').oninput = event => {
    event.target.removeAttribute('aria-invalid');
    const invite = readInvite(event.target.value);
    $('#joinHint').textContent = invite?.direct ? directNotice : '';
  };
}
function stopRoomClock() {
  finisher.cancel();
  faceoff.clear();
  if (state === 'typing' || state === 'countdown') state = 'idle';
  document.body.classList.remove('playing');
  $('#countdown').hidden = true;
  $('#race').hidden = true;
  $('#round-results').replaceChildren();
  cinema.cancel();
}
function lobby(reason = '') {
  if (match.advancing) return;
  stopRoomClock();
  const { host, players, mode, maxPlayers, countdown, index } = match;
  const selectedMode=match.clash ? 'clash' : mode;
  const count = players.length;
  const sync = match.state === 'sync';
  const keep = modal === 'lobby' && document.activeElement;
  const scroll = modal === 'lobby' ? panel.scrollTop : 0;
  const editing = !sync && $('#renameRow')?.hidden === false;
  const draft = editing && $('#nickname').value;
  const config = (key, label, list, value) => '<label>' + label + '<select id="' + key + '" data-config="' + key + '">' +
    list.map(([v,name]) => '<option value="' + v + '"' + (v === value ? ' selected' : '') + '>' + name + '</option>').join('') + '</select></label>';
  const seats = players.map(({id,name,hero,wins}, i) =>
    '<div class="seat" style="' + heroStyle(heroFor(hero)) + '"><i class="portrait"></i><span>' +
    (i ? '' : icon('crown-duotone')) + name + (i === index ? ' (you)' : '') +
    '<small>' + heroFor(hero).name + ' · ' + (mode==='versus' && wins ? wins+' win'+(wins===1?'':'s') : match.lengthFor(i)+' keys') + '</small></span>' +
    (host && i > 0 && !sync ? '<button class="tool" aria-label="Remove ' + name + '" title="Remove player" data-action="kick" data-id="' + id + '">' + icon('x') + '</button>' : '') +
    '</div>').join('');
  const seriesRule=match.format>1 ? 'First to '+Math.ceil(match.format/2)+' wins. Draws replay.' : '';
  const options = host && !sync ? '<div class="config">' +
    config('mode','Mode',[['versus','Versus'],['clash','Rune Clash'],['coop','Co-op']],selectedMode) +
    (mode==='versus' ? config('format','Format',formats,match.format) : '') +
    config('maxPlayers','Party size',[1,2,3,4].filter(n => n >= count).map(n => [n,n]),maxPlayers) +
    config('countdownTime','Countdown',[0,3,5,10].map(n => [n,n ? n+' sec' : 'Off']),countdown) + '</div>' +
    '<div class="room-options"><label class="level-select">Passage' + chooseLevel(match.level,'partyLevel') + '</label>' +
    (seriesRule ? '<div class="series-rule">'+icon('trophy')+seriesRule+'</div>' :
    '<label class="setting" title="Start the next passage together after each round."><span>Continuous rounds</span>' +
    '<input type="checkbox" id="continuous"' + (match.continuous ? ' checked' : '') + '></label>')+'</div>' :
    '<p class="room-passage">'+(seriesRule ? '<b>Best of '+match.format+'</b> · '+seriesRule+'<br>' : '')+'Level ' + pad(match.level+1) + ' · ' + quotes[match.level].author + ' · ' + (countdown ? countdown + 's countdown' : 'Instant start') + (match.continuous ? ' · Continuous rounds' : '') + '</p>';
  const invite = host && !sync && maxPlayers > 1 ? '<div class="invite"><input id="link" readonly aria-label="Invite link">' +
    button('copy','Copy invite','copy',count === 1 ? 'primary' : 'secondary') + button('copy-code','Copy code',null,'secondary') +
    (navigator.share ? '<button class="tool" data-action="share" aria-label="Share invite">' + icon('share-network') + '</button>' : '') +
    '</div><div id="copyNotice" role="status">Keep this tab open. Only share with friends.</div>' : '';
  const start = count === 1 ? 'Practice solo' : (seriesRule ? 'Start series' : mode === 'versus' ? 'Start duel' : 'Start co-op') + ' · ' + count + ' players';
  const rename = sync ? '' : '<div id="renameRow" class="invite"' + (editing ? '' : ' hidden') + '>' +
    '<input id="nickname" aria-label="Display name" maxlength="20" placeholder="New nickname" autocomplete="off">' +
    button('save-name','Save',null,'secondary') + '</div>';
  show('lobby',match.title + ' room', invite +
    '<div class="online" role="status"><i></i>' + count + ' / ' + maxPlayers + ' ready' +
    (count === maxPlayers ? ' · Full' : '') + (sync ? '' : button('rename',editing ? 'Cancel' : 'Rename',null)) + '</div>' +
    rename + '<div class="seats">' + seats + '</div>' + (sync ? '' : roomHeroes(players[index].hero)) + options +
    '<p class="room-rules">' + roomRules(selectedMode) + '</p>' +
    (match.room.via==='relay' ? '<p class="dim">Connected via encrypted relay</p>' : '') +
    '<div id="roomNetwork" role="status"></div>' + (reason ? '<p id="roomReason"></p>' : '') +
    '<div class="room-actions">' + button('leave',host ? 'Close room' : 'Leave room','sign-out','plain') +
    (host && !sync ? button('start',start,'play-fill',invite && count === 1 ? 'secondary' : 'primary') :
      '<span role="status">' + (sync ? 'Synchronizing clocks…' : 'Waiting for the host to start…') + '</span>') + '</div>',true);
  if (invite) {
    $('#link').value = match.invite;
    $('#link').onclick = event => event.target.select();
  }
  if (editing) $('#nickname').value = draft;
  if (reason) $('#roomReason').textContent = reason;
  if (match.reconnecting) networkStatus(true);
  if (keep) {
    const control = keep.id ? document.getElementById(keep.id) :
      [...panel.querySelectorAll('[data-action]')].find(el =>
        el.dataset.action === keep.dataset.action && el.dataset.id === keep.dataset.id);
    control?.focus({preventScroll:true});
    if (editing && keep.id === 'nickname') control.setSelectionRange(keep.selectionStart,keep.selectionEnd);
  }
  panel.scrollTop = scroll;
}
function networkStatus(retrying) {
  const message = retrying ? 'Connection interrupted. Reconnecting…' : 'Connection restored.';
  if (modal==='joining') $('#panel .dim').textContent = retrying ? message : 'Connecting…';
  else if (modal==='lobby') {
    $('#roomNetwork').textContent = retrying ? message : '';
    const start = panel.querySelector('[data-action=start]');
    if (start && !match.peer) start.disabled = retrying;
  } else notify(message);
}
function connect(id, i, usePeer = peer, backup) {
  if (match) return;
  const selected = panel.querySelector('.room-heroes [aria-pressed=true]');
  if (selected) profile.hero = selected.dataset.hero;
  if ($('#nickname')) profile.nickname = $('#nickname').value.trim().slice(0,20);
  saveProfile(profile);
  if (run.start !== null && run.end === null) pauseAt ??= performance.now();
  show('joining',id ? 'Joining room' : 'Creating room','<p class="dim">Connecting…</p>' + button('leave','Cancel',null,'secondary full'));
  match = new Match({id, name:profile.nickname, hero:profile.hero, ...roomMode(selection), format, level:i, peer:usePeer, backup, ui:{
    error(reason) {
      stopRoomClock();
      const completed = modal === 'results';
      match = null;
      if (completed) {
        panel.querySelectorAll('.buttons, .plain, .dim').forEach(el => el.remove());
        panel.insertAdjacentHTML('beforeend','<p class="dim">The room closed.</p>' + button('leave','Return to campaign',null,'primary full'));
        modal = 'offline';
        return;
      }
      show('error','Room closed','<p id="reason"></p><p class="dim">Check the invite and your network. You can also host on the same Wi-Fi using the local server.</p>' +
        '<div class="buttons">' + button('leave','Campaign',null,'secondary') +
        (id ? button('rejoin','Retry invite','arrow-clockwise','primary') : button('another','New room','users','primary')) + '</div>');
      $('#reason').textContent = reason;
      if (id) {
        const retry=panel.querySelector('[data-action=rejoin]');
        retry.dataset.id=id;
        retry.dataset.direct=usePeer?'1':'0';
        if(backup) retry.dataset.backup=backup;
      }
    },
    network: networkStatus, lobby, start: begin, progress: paintRace, finish, notice: notify,
  }});
}
function leave() {
  match?.close();
  match = null;
  begin(profile.level);
}
function closeView() {
  if (modal==='practice') return heroMenu();
  if (['multi','invitePrompt'].includes(modal) && !profile.hero) return heroMenu();
  if (modal === 'heroes' && !profile.hero) return equip(heroes[0].id);
  if (['waiting','lobby','joining','offline','error'].includes(modal) || (modal === 'results' && match)) return leave();
  if (modal === 'results') return begin(quest ? profile.level : level);
  if (modal === 'publish' && state === 'done' && resultsScreen) return show('results', ...resultsScreen);
  if (modal === 'publish' && previousRun && !match && candidate?.data === previousRun.data) return show('recap',...previousRun.screen);
  if (modal === 'publish') return leaderboard(candidate?.level);
  if (state === 'done' && resultsScreen && !match) return show('results', ...resultsScreen);
  hide();
}
async function copyLink(btn) {
  const field = $('#link');
  const status = $('#copyNotice');
  const code = btn.dataset.action === 'copy-code';
  const text = code ? match.invite.split('#room=')[1] : match.invite;
  const label = code ? 'Room code' : 'Invite link';
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    if (!field.isConnected) return;
    // LAN pages may not have the Clipboard API. Keep the requested text
    // selected if the browser also blocks the legacy copy command.
    field.value = text;
    field.setAttribute('aria-label',label);
    field.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch {}
    if (!copied) {
      status.textContent = label + ' selected. Use Copy on your device.';
      return;
    }
    field.value = match.invite;
    field.setAttribute('aria-label','Invite link');
    btn.focus({preventScroll:true});
  }
  status.textContent = label + ' copied. Send it to a friend to join.';
}
function act(action, el) {
  opening.stop();
  if (finisher.active) return finisher.skip();
  if (action==='begin-now') return focusGame();
  if (action==='replay-opening' && state==='idle' && scenesOn() && !match) {
    hide();
    return prologue();
  }
  if (action === 'skip') return skip();
  if (cinema.active) {
    if (match && action !== 'lobby') return;
    if (!match) skip();
  }
  if (match && action === 'restart' && match.host) {
    show('confirm','Return to the lobby?', '<p>End this round and keep the party together. The clock is still running.</p>' +
      '<div class="buttons">' + button('lobby','End round',null,'secondary') + button('close','Keep playing',null,'primary') + '</div>');
    return;
  }
  if (match && ['home','map','multi','stats','settings','restart','about','board','chronicle'].includes(action)) {
    if (['home','map','multi'].includes(action)) {
      show('confirm','Leave this room?', '<p>' + (match.host ? 'The party will close for everyone.' : 'You will leave this round.') + ' The clock is still running.</p>' +
        '<div class="buttons">' + button('leave','Leave room',null,'secondary') + button('close','Keep playing',null,'primary') + '</div>');
    } else {
      notify('Available after the match');
      if (!touch) focusGame();
    }
    return;
  }
  switch (action) {
    case 'close': closeView(); break;
    case 'recap': if (previousRun && !match) show('recap',...previousRun.screen); break;
    case 'replay': if (previousRun && !match) { begin(previousRun.index); playSound('start'); } break;
    case 'heroes': if (!match) heroMenu(); break;
    case 'practice':
      if (match || !profile.hero) break;
      show('practice','Attack practice','<section class="range"></section>');
      stopRoster=practiceRange(panel,player.hero.id,heroStyle,menuPainting,level,motion,fullEffects);
      break;
    case 'equip': if (!match) equip(el.dataset.hero); break;
    case 'focus': focusGame(); break;
    case 'partner': callAlly(Number(el.dataset.slot)); break;
    case 'focus-mode': focusMode(); break;
    case 'sound':
      profile.sound = !profile.sound;
      applySettings();
      saveProfile(profile);
      playSound('key');
      if (!touch) focusGame();
      break;
    case 'home': begin(quest ? profile.level : level); playSound('start'); break;
    case 'restart': begin(level,null,quest); playSound('start'); break;
    case 'daily': {
      const daily = dailyQuest(quotes.length);
      begin(daily.level,null,daily);
      playSound('start');
      break;
    }
    case 'map': levelMap(); break;
    case 'choose': begin(Number(el.dataset.level)); playSound('start'); break;
    case 'settings': settings(); break;
    case 'stats': statistics(); break;
    case 'chronicle': openChronicle(show,panel,profile,level); break;
    case 'about': show('about',q().author,
      stageCard(level,stageArt,encounters[level],chapterNames[level>>3],profile.arcade[level]) + battle.guide() + '<blockquote>“' + q().text + '”</blockquote>' + aboutText() +
      button('close','Back to game',null,'primary full'));
      battle.preview(panel);
      break;
    case 'next': case 'retry': {
      const i = match?.series?.startLevel ?? level + Number(action === 'next');
      if (match) { if (match.reset(i)) match.start(); }
      else if (action === 'next' && transition) return advance(transition,true);
      else begin(i,null,action === 'retry' ? quest : null);
      playSound('start');
      break;
    }
    case 'all': if (match) match.reset(); else levelMap(); break;
    case 'board': leaderboard(); break;
    case 'submit': submitPrompt(); break;
    case 'publish': publish(el); break;
    case 'reloadScores': leaderboard($('#ranking').value); break;
    case 'syncScores': syncScores(el); break;
    case 'share': navigator.share({title:'TypeQuest',text:'Join my ' + match.title + ' party in TypeQuest',url:match.invite})
      .catch(e => {if (e.name !== 'AbortError' && $('#link')) copyLink($('[data-action="copy"]'));}); break;
    case 'multi': multiplayer(); break;
    case 'clash': case 'coop': case 'versus': {
      // Preserve form values, focus and scroll position when changing sides.
      selection = action;
      $('.format-picker').hidden=selection==='coop';
      $('.room-rules').innerHTML = roomRules(selection);
      for (const choice of panel.querySelectorAll('.modes .choice')) {
        const selected = choice.dataset.action===selection;
        choice.classList.toggle('selected',selected);
        choice.setAttribute('aria-pressed',String(selected));
        choice.lastElementChild.outerHTML = icon(selected ? 'check-circle-fill' : 'caret-right');
      }
      break;
    }
    case 'join-code': joinByCode(); break;
    case 'room-hero': {
      if (match) {
        if (match.configure({hero:el.dataset.hero})) {
          profile.hero = el.dataset.hero;
          saveProfile(profile);
        }
      } else {
        for (const choice of panel.querySelectorAll('.room-heroes button')) {
          choice.setAttribute('aria-pressed',String(choice === el));
        }
      }
      warmPoses(el.dataset.hero);
      break;
    }
    case 'rename': {
      const row = $('#renameRow');
      row.hidden = !row.hidden;
      el.textContent = row.hidden ? 'Rename' : 'Cancel';
      if (!match.reconnecting) $('#roomNetwork').textContent = '';
      if (!row.hidden) {
        $('#nickname').value = match.players[match.index].name;
        $('#nickname').select();
      } else el.focus({preventScroll:true});
      break;
    }
    case 'save-name': {
      const name = $('#nickname').value.trim();
      if (!/[\p{L}\p{N}]/u.test(name)) {
        $('#roomNetwork').textContent = 'Include a letter or number in your name.';
        $('#nickname').select();
        break;
      }
      $('#renameRow').hidden = true;
      $('[data-action=rename]').textContent = 'Rename';
      if (match.configure({name})) {
        profile.nickname = name;
        saveProfile(profile);
      }
      break;
    }
    case 'host': connect(null,Number($('#pick').value)); break;
    case 'start': match?.start(); break;
    case 'kick': match?.kick(el.dataset.id); break;
    case 'lobby': match?.reset(); break;
    case 'copy-code': case 'copy': copyLink(el); break;
    case 'leave': leave(); break;
    case 'another': leave(); multiplayer(); break;
    case 'join': case 'rejoin': connect(el.dataset.id, undefined, el.dataset.direct === '1', el.dataset.backup); break;
  }
}
// Keep the touch keyboard open and the very next space in the passage.
$('#team-call').addEventListener('pointerdown',e=>{
  if (e.target.closest('.partner')) e.preventDefault();
});
document.addEventListener('click', event => {
  const el = event.target.closest('button[data-action]');
  if (el && !el.disabled) act(el.dataset.action, el);
});
panel.addEventListener('cancel',event => {
  event.preventDefault();
  if ($('#renameRow')?.hidden === false) return $('[data-action=rename]').click();
  closeView();
});
panel.addEventListener('click',event => {
  if (event.target !== panel || modal === 'lobby') return;
  const box = panel.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) closeView();
});
panel.addEventListener('change', event => {
  if (event.target.name==='format') { format=Number(event.target.value); return; }
  if (match?.host && event.target.id === 'continuous') return match.configure({continuous:event.target.checked});
  if (event.target.id === 'direct') { peer = event.target.checked; return; }
  if (event.target.id === 'ranking') return renderRanking();
  const key = event.target.dataset.config;
  if (match?.host && key==='format') {
    if (match.configure({format:Number(event.target.value)})) format=match.format;
    return;
  }
  if (match?.host && key==='mode') return match.configure(roomMode(event.target.value));
  if (match?.host && key) return match.configure({[key === 'countdownTime' ? 'countdown' : key]:Number(event.target.value)});
  if (match?.host && event.target.id === 'partyLevel') return match.configure({level:Number(event.target.value)});
  const pref = event.target.dataset.setting;
  if (!pref) return;
  profile[pref] = event.target.type==='radio' ? event.target.value : event.target.checked;
  applySettings();
  reflectPreferences(panel,profile,prefersStill.matches);
  saveProfile(profile);
  if (pref === 'sound') playSound('key');
  if (pref === 'exact' && run.wrong) correctHint();
});
function keyName(key) {
  const punctuation = { '.':'period', ',':'comma', ':':'colon', ';':'semicolon', '?':'question mark',
    '!':'exclamation mark', "'":'apostrophe', '"':'double quote', '-':'hyphen', '(':'left parenthesis', ')':'right parenthesis' };
  if (punctuation[key]) return punctuation[key];
  return !match && profile.exact && /[A-Z]/.test(key) ? 'capital '+key : key;
}
let readTimer;
function readWord() {
  if (state==='done') return;
  if (run.end!==null) {
    if (versus.active) update($('#feedback'),versus.describe());
    return;
  }
  const remainder = run.text.slice(run.correct);
  const word = remainder.match(/^\S+/)?.[0];
  const cue = word ? 'Next, ' + word + '. First key, ' + keyName(word[0]) :
    'Space, then ' + remainder.trim().split(' ')[0];
  const statusText = versus.active ? versus.describe() :
    number(score.total) + ' points, ' + score.multiplier + ' times multiplier.';
  const message = cue + '. ' + run.correct + ' of ' + run.text.length + ' typed. ' + statusText;
  const status = $('#feedback');
  status.textContent = '';
  clearTimeout(readTimer);
  readTimer = setTimeout(()=>{ status.textContent=message; },30);
}
$('.skip-game').addEventListener('click', event=>{event.preventDefault();focusGame();$('#game').scrollIntoView({block:'center'});});
$('#game').addEventListener('click',focusGame);
$('#prologue').addEventListener('pointerdown',e=>e.preventDefault());
$('#prologue').addEventListener('click',e=>{
  if (!e.target.closest('button')) act('begin-now');
});
document.addEventListener('pointerdown',e=>{
  if (opening.active && !e.target.closest('#prologue')) opening.stop();
},true);
window.addEventListener('resize',()=>{
  fitSparks();
  reflow();
  if (panel.open && panel.classList.contains('heroes')) prepareRoster();
  if (scenesOn()) runes.prepare();
});
if (touch) window.visualViewport?.addEventListener('resize',reflow);
window.addEventListener('scroll',() => { layout = null; },{passive:true});
if (typeof ResizeObserver!=='undefined') new ResizeObserver(reflow).observe(quote);
document.fonts?.ready.then(reflow);
window.addEventListener('keydown',event => {
  if (event.isComposing || event.key==='Process') return;
  if (event.ctrlKey && event.key===',' && !event.altKey && !match && !panel.open && !cinema.active) {
    event.preventDefault();
    if (!event.repeat) settings();
    return;
  }
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (finisher.active && ['Enter','Escape',' ','Tab'].includes(event.key)) {
    event.preventDefault();
    if (!event.repeat) finisher.skip();
    return;
  }
  if (opening.active && ['Enter','Escape',' ','Tab'].includes(event.key)) {
    event.preventDefault();
    if (!event.repeat) {
      opening.stop();
      focusGame();
    }
    return;
  }
  if (panel.open) {
    if (event.key==='Enter' && !event.repeat && ['multi','invitePrompt','lobby'].includes(modal)) {
      if (event.target.id==='roomCode' || (event.target.id==='nickname' && $('#roomCode')?.value.trim())) {
        event.preventDefault();
        return joinByCode();
      }
      if (event.target.id==='nickname') {
        event.preventDefault();
        const action = modal==='multi' ? 'host' : modal==='lobby' ? 'save-name' : 'join';
        panel.querySelector('[data-action='+action+']').click();
        return;
      }
    }
    if (modal==='heroes' && !profile.hero && !event.repeat && !location.hash.includes('room=') &&
        (event.key===run.text[0] || (!profile.exact && event.key.toLowerCase()===run.text[0].toLowerCase()))) {
      event.preventDefault();
      equip(document.activeElement.dataset.hero || heroes[0].id,true);
      press(event.key);
      return;
    }
    if (modal==='heroes' && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) {
      const cards = [...panel.querySelectorAll('.hero-choice')];
      const step = ['ArrowUp','ArrowLeft'].includes(event.key) ? -1 : 1;
      event.preventDefault();
      cards[(cards.indexOf(document.activeElement)+step+cards.length)%cards.length].focus();
      return;
    }
    if (modal === 'heroes' && /^[123]$/.test(event.key) && !event.repeat) {
      event.preventDefault();
      equip(heroes[Number(event.key)-1].id);
      return;
    }
    if (event.key === 'Enter' && modal === 'results' && !event.repeat && document.activeElement === panel) {
      event.preventDefault();
      panel.querySelector('.primary')?.click();
    }
    return;
  }
  if (cinema.active && event.key === 'Tab') {
    event.preventDefault();
    const choices = [...overlay.querySelectorAll('button:not([hidden])')];
    if (choices.length) choices[(choices.indexOf(document.activeElement)+1)%choices.length].focus({preventScroll:true});
    return;
  }
  if (cinema.active && ['Escape','Enter',' '].includes(event.key)) {
    if (event.target.closest('[data-action="lobby"]') && event.key !== 'Escape') return;
    event.preventDefault();
    if (!event.repeat) skip();
    return;
  }
  if (event.key==='F2') {
    event.preventDefault();
    if (!event.repeat) focusMode();
    return;
  }
  if (event.key==='Enter' && event.target===input) {
    event.preventDefault();
    if (!event.repeat) readWord();
    return;
  }
  if ((event.key==='ArrowLeft' || event.key==='ArrowRight') && !event.shiftKey &&
      !match && !cinema.active && !opening.active && state==='typing' &&
      (event.target===input || event.target===document.body)) {
    event.preventDefault();
    if (!event.repeat) callAlly(Number(event.key==='ArrowRight'));
    return;
  }
  if (event.key === 'Escape') {
    if (!match && !event.repeat) act('restart');
    return;
  }
  if (event.target.closest('button') && (event.key === ' ' || event.key === 'Enter')) return;
  if (event.key.length === 1) {
    event.preventDefault();
    if (!event.repeat) {
      if (document.activeElement !== input && !touch) focusGame();
      press(event.key);
    }
  } else if (event.key === 'Backspace') {
    event.preventDefault();
    backspace();
  }
});
// Touch keyboards can send a delete without keydown. Cancel the native
// edit when possible, otherwise let the input event handle it once.
input.addEventListener('beforeinput',e=>{
  if (e.inputType!=='deleteContentBackward' || composing || e.isComposing || !e.cancelable) return;
  e.preventDefault();
  backspace();
});
input.addEventListener('paste',e => e.preventDefault());
input.addEventListener('drop',e => e.preventDefault());
// Some keyboards send a final input after compositionend while others
// deliver it before. Consume a commit once, ignore drafts and bulk inserts.
let composing = false, committed = null;
function commitLetter(data) {
  input.value = inputAnchor;
  if (data?.length === 1) press(data.replace(/[‘’]/g,"'").replace(/[”“]/g,'"').replace(/[—–]/g,'-'));
}
input.addEventListener('compositionstart',()=>{composing=true;committed=null;});
input.addEventListener('compositionend',e=>{
  composing=false;
  committed=e.data;
  commitLetter(committed);
  setTimeout(()=>{committed=null},0);
});
input.addEventListener('input',e => {
  if (composing || e.isComposing) return;
  if (e.inputType==='deleteContentBackward') {
    input.value=inputAnchor;
    backspace();
    return;
  }
  const data = e.data ?? input.value.replace(inputAnchor,'');
  const duplicate=data===committed;
  committed=null;
  if (duplicate || /paste|drop|replacement|delete/i.test(e.inputType)) {
    input.value=inputAnchor;
    return;
  }
  commitLetter(data);
});
const directNotice = 'Direct connections can reveal your IP address to the host.';
function readInvite(value) {
  const raw = value.trim();
  // Codes are the fragment after room=. Preserve both the transport flag
  // and fallback room, never navigate to a URL from pasted text.
  let fragment = raw;
  if (raw.includes('#')) fragment = raw.slice(raw.indexOf('#') + 1);
  else if (/^[\da-f]{32}(?:&|$)/i.test(raw)) fragment = 'room=' + raw;
  const params = new URLSearchParams(fragment);
  const id = params.get('room')?.toLowerCase();
  if (!id || !/^[\da-f]{32}$/.test(id)) return;
  const direct = params.get('direct') === '1';
  const backup = params.get('backup')?.toLowerCase();
  return { id, direct, backup:direct && /^[\da-f]{32}$/.test(backup) ? backup : undefined };
}
function joinByCode() {
  const field = $('#roomCode');
  const invite = readInvite(field.value);
  if (invite) return connect(invite.id,undefined,invite.direct,invite.backup);
  field.setAttribute('aria-invalid','true');
  $('#joinHint').textContent = 'Paste a complete TypeQuest invite link or room code.';
  field.select();
}
function checkInvite() {
  if (match || !new URLSearchParams(location.hash.slice(1)).has('room')) return false;
  opening.stop();
  if (cinema.active) cinema.skip();
  const invite = readInvite(location.hash);
  history.replaceState(null,'',location.pathname + location.search);
  if (!invite) {
    multiplayer();
    joinByCode();
    return true;
  }
  show('invitePrompt','Join a friend?',roomHeroes() + playerField(true) +
    '<p class="footnote">' + (invite.direct ? directNotice + ' ' : '') + 'Only join a room if you trust the host.</p>' +
    '<div class="buttons">' + button('close','Cancel',null,'secondary') + button('join','Join room','users','primary') + '</div>');
  $('#nickname').value = profile.nickname || '';
  const join = $('[data-action="join"]');
  join.dataset.id = invite.id;
  join.dataset.direct = invite.direct ? '1' : '0';
  if (invite.backup) join.dataset.backup = invite.backup;
  return true;
}
window.addEventListener('hashchange',checkInvite);
let publicRuns = [], boardStatus = '', stopBoard;
let boardOnline = false, savedBest = null;
let candidate, sending = false;
function canRank(i,data) {
  return data.correct === quotes[i].text.length && data.accuracy >= 90 && data.wpm > 0 && data.wpm <= 300;
}
function rememberRun(data) {
  candidate = canRank(level,data) ? {level, data} : null;
}
function renderRanking() {
  if (modal !== 'leaderboard') return;
  const filter = $('#ranking').value;
  const people = new Set();
  const scores = publicRuns.filter(s => filter === 'all' || s.level === Number(filter))
    .sort((a,b) => b.wpm-a.wpm || b.accuracy-a.accuracy || a.elapsed-b.elapsed || a.id.localeCompare(b.id))
    .filter(s => !people.has(s.id) && people.add(s.id));
  const rows = $('#ranks');
  const focused = document.activeElement?.dataset.runner;
  const scroll = rows.scrollTop;
  rows.replaceChildren();
  scores.forEach((s,i) => {
    if (i >= 100 && !s.mine) return;
    const row = document.createElement('button');
    row.dataset.runner = s.id;
    row.title = 'Race this pace · ' + s.wpm + ' WPM';
    row.setAttribute('aria-label', 'Race ' + s.name + ' at ' + s.wpm + ' WPM on level ' + (s.level+1));
    row.onclick = () => {
      begin(s.level, null, { pace:s.wpm, elapsed:s.elapsed });
      playSound('start');
    };
    row.className = 'rank' + (s.mine ? ' self' : '');
    row.innerHTML = (i === 0 ? icon('crown-duotone') : '<span>' + (i+1) + '</span>') +
      '<div><b></b><small>Lv ' + pad(s.level + 1) + ' · ' + quotes[s.level].author + '</small></div><span>' +
      s.accuracy + '%</span><strong>' + s.wpm + '</strong>';
    row.querySelector('b').textContent = s.name + (s.mine ? ' (you)' : '');
    rows.append(row);
  });
  rows.scrollTop = scroll;
  if (focused) [...rows.children].find(row=>row.dataset.runner===focused)?.focus({preventScroll:true});
  const mine = scores.findIndex(s=>s.mine);
  const summary = mine>=0 ? 'Your rank · #'+(mine+1)+' of '+scores.length :
    scores.length ? 'Select a run to race its pace' : filter==='all' ? 'No scores yet' : 'No scores on this level yet';
  $('#rankState').textContent = boardStatus || (boardOnline ? 'Live · '+summary : 'Reconnecting…');
  const retry = $('#syncBest');
  retry.hidden = !savedBest || (!savedBest.pending && publicRuns.some(s=>s.mine && s.level===savedBest.level && s.wpm>=savedBest.wpm));
  if (!retry.hidden) {
    retry.querySelector('span').textContent = savedBest.pending ?
      'Awaiting confirmation · '+savedBest.name+' · '+savedBest.wpm+' WPM' : 'Previously shared bests · '+savedBest.name;
    retry.querySelector('button').disabled = sending;
  }
}
async function leaderboard(filter = 'all', message = '') {
  show('leaderboard','Global leaderboard',dailyCard() + '<div class="filters">' +
    chooseLevel(0,'ranking').replace('<select id="ranking">','<select aria-label="Leaderboard passage" id="ranking"><option value="all">All levels</option>') +
    '<button data-action="reloadScores" class="tool" aria-label="Refresh scores">' + icon('arrow-clockwise') + '</button></div>' +
    '<div class="rank legend"><span>#</span><span>Player</span><span>Acc.</span><span>WPM</span></div>' +
    '<div id="ranks"></div><p class="dim" id="rankState" role="status"></p>' +
    '<p id="syncStatus" role="status"></p>' +
    '<div id="syncBest" hidden><span></span>'+button('syncScores','Retry sync','arrow-clockwise','secondary')+'</div>' +
    '<p class="footnote">Top 100 shared solo runs · 90% accuracy or higher. Scores are public and can expire.</p>' +
    (candidate && !sending ? button('submit','Share level ' + pad(candidate.level+1) + ' · ' + candidate.data.wpm + ' WPM','trophy','secondary full') : '') +
    button('close',state === 'done' ? 'Back to results' : 'Back to game','arrow-left','plain'),true);
  const status = $('#syncStatus');
  status.textContent = message;
  $('#ranking').value = filter;
  boardOnline = false;
  boardStatus = 'Checking global scores…';
  publicRuns = [];
  savedBest = null;
  renderRanking();
  try {
    const {watchScores,sharedBest} = await import('./leaderboard.js');
    if (!status.isConnected) return;
    savedBest = sharedBest();
    stopBoard = watchScores((scores,{live,connecting})=>{
      if (!status.isConnected) return;
      publicRuns = scores;
      boardOnline = live>0;
      boardStatus = connecting ? (scores.length ? 'Syncing rankings…' : 'Checking global scores…') :
        boardOnline ? '' : scores.length ? 'Reconnecting · Showing the last received scores' :
          'Scores unavailable · Retrying automatically';
      renderRanking();
    });
  } catch {
    if (!status.isConnected) return;
    boardStatus = 'Could not load the leaderboard. Check your connection and retry.';
    renderRanking();
  }
}
async function syncScores(btn) {
  if (sending) return;
  const status = $('#syncStatus');
  sending = btn.disabled = true;
  status.textContent = 'Checking the public copy…';
  try {
    const {retryScores} = await import('./leaderboard.js');
    await retryScores();
    if (status.isConnected) leaderboard($('#ranking').value,'Shared bests verified on a fresh connection.');
  } catch {
    status.textContent = 'Could not verify your public scores. Retry when connected.';
  } finally {
    sending = btn.disabled = false;
  }
}
function submitPrompt() {
  if (!candidate || sending) return leaderboard(level);
  const {level:i,data} = candidate;
  show('publish','Share your score','<p>' + quotes[i].author + ' · ' + data.wpm + ' WPM · ' + data.accuracy + '% accuracy</p>' +
    playerField() + '<p class="dim">Your nickname and the best runs you choose to share will be public on independent Nostr relays. Copies may remain online permanently. Unconfirmed posts stay here for retry.</p>' +
    '<p id="publishState" role="status"></p><div class="buttons">' + button('close','Cancel',null,'secondary') +
    button('publish','Post score','trophy','primary') + '</div>');
  $('#nickname').value = profile.alias || '';
  $('#nickname').focus();
}
async function publish(btn) {
  if (sending || !candidate) return;
  const name = $('#nickname').value.trim();
  const status = $('#publishState');
  if (!/^[\p{L}\p{M}\p{N} _.-]{1,20}$/u.test(name) || !/[\p{L}\p{N}]/u.test(name)) {
    status.textContent = 'Include a letter or number. Spaces, dots, underscores and hyphens are allowed.';
    return;
  }
  const pending = candidate;
  sending = true;
  btn.disabled = true;
  status.textContent = 'Posting your best and checking it on a fresh connection…';
  try {
    const {publishScore} = await import('./leaderboard.js');
    const posted = await publishScore(name,pending.level,pending.data);
    const best = posted.find(s=>s.level===pending.level);
    profile.alias = best.name;
    saveProfile(profile);
    if (candidate === pending) {
      candidate = null;
      for (const screen of [resultsScreen,previousRun?.screen,transition?.screen]) {
        if (screen && !match) screen[1] = screen[1].replace(/<button class="post"[^>]*>.*?<\/button>/, '');
      }
      if (modal === 'results' || modal === 'recap') panel.querySelector('.post')?.remove();
    }
    if (modal === 'publish' && status.isConnected) {
      leaderboard(pending.level,'Public best verified · '+best.wpm+' WPM · '+best.accuracy+'%');
    }
  } catch (error) {
    status.textContent = /storage|device clock/.test(error.message) ? error.message :
      /Saved for retry/.test(error.message) ? 'Not confirmed yet. Retry here or from Leaderboard after reconnecting.' :
      'Could not confirm your score. Check your connection and retry.';
  } finally {
    sending = false;
    btn.disabled = false;
  }
}

applySettings();
begin(Math.min(profile.level,quotes.length-1));
if (!heroes.some(h=>h.id===profile.hero)) profile.hero = null;
if (!checkInvite() && !profile.hero) heroMenu();
$('#boot').remove();
setInterval(() => {
  if (state === 'countdown' || (state === 'typing' && pauseAt == null && run.end == null)) refresh();
  if (versus.active) versus.tick(performance.now());
},100);
