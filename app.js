import { quotes } from './quotes.js';
import { Run, passage, timeString } from './engine.js';
import { loadProfile, saveProfile, record } from './profile.js';
import { playSound, setSound } from './sounds.js';
import { Match } from './matches.js';

const $ = selector => document.querySelector(selector);
const profile = loadProfile();
const panel = $('#panel');
const input = $('#capture');
const quote = $('#quote');
const touch = matchMedia('(pointer:coarse)').matches;
const prefersStill = matchMedia('(prefers-reduced-motion: reduce)');
const motion = () => profile.motion && !prefersStill.matches;
const pad = value => String(value).padStart(2, '0');
const icon = name => '<svg class="icon" aria-hidden="true"><use href="./assets/icons.svg#' + name + '"></use></svg>';
const button = (action, label, symbol, style = '') =>
  '<button class="' + style + '" data-action="' + action + '">' + (symbol ? icon(symbol) : '') + label + '</button>';

document.querySelectorAll('[data-i]').forEach(el => el.outerHTML = icon(el.dataset.i));
let level = profile.level;
let run, letters, match, pauseAt, noticeTimer;
let peer = !crypto.subtle;
let selection = 'versus', state = 'idle', modal = '';
const sceneKeys = ['rome', 'china', 'india', 'america', 'britain'];
const scenes = [0,1,2,3,4, 4,4,1,2,1, 3,2,4,3,0, 2,4,3,3,3, 2,3,0,3,3, 3,3,1,0,4, 3,4,0,4,0, 2,4,0,4,3];
const scene = i => './assets/' + sceneKeys[scenes[i] ?? i % 5] + '.webp';
const q = () => quotes[level];

function notify(text) {
  clearTimeout(noticeTimer);
  $('#notice').textContent = text;
  $('#notice').classList.add('show');
  noticeTimer = setTimeout(() => $('#notice').classList.remove('show'), 2000);
}
function applySettings() {
  setSound(profile.sound);
  document.body.classList.toggle('still', !profile.motion);
  const sound = $('#sound');
  sound.innerHTML = icon(profile.sound ? 'speaker-high' : 'speaker-slash');
  sound.title = profile.sound ? 'Mute sounds' : 'Enable sounds';
  sound.setAttribute('aria-label', sound.title);
}
function focusGame() {
  if (panel.open || state === 'done') return;
  input.focus({ preventScroll: true });
  if (touch && match) normalHint();
  if (touch) $('#game').scrollIntoView({ block: 'center' });
}
function show(view, title, content, wide = false) {
  if (!match && run && run.start !== null && run.end === null) pauseAt ??= performance.now();
  modal = view;
  panel.className = view + (wide ? ' wide' : '');
  panel.innerHTML = '<div class="modal-head"><h2 id="panel-title">' + title + '</h2>' +
    '<button data-action="close" class="tool" aria-label="Close">' + icon('x') + '</button></div>' + content;
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
  panel.querySelector('.primary:not(:disabled)')?.focus({ preventScroll: true });
}
function hide() {
  if (pauseAt != null) {
    if (run.start !== null) run.start += performance.now() - pauseAt;
    pauseAt = null;
  }
  modal = '';
  panel.close();
  if (run?.start === null) normalHint();
  if (!touch) focusGame();
}
function hint(text, symbol = 'keyboard') {
  $('#hint').innerHTML = icon(symbol) + '<span>' + text + '</span>';
}
function bestPace() {
  return !match && profile.pacer ? profile.best[level]?.wpm : 0;
}
function normalHint() {
  if (state === 'done') return;
  if (run.start === null && bestPace()) hint((touch ? 'Tap to race' : 'Race') + ' your best · ' + bestPace() + ' WPM','flag-banner');
  else if (run.start === null) hint(touch ? 'Tap to start typing' : 'Start typing to begin');
  else if (match?.mine) hint('Waiting for your friend', 'clock');
  else if (match && touch && document.activeElement !== input) hint('Tap to type');
  else if (match) hint(match.mode === 'coop' ? (match.host ? 'Type the first half' : 'Type the second half') : 'Race to the finish', 'flag-banner');
  else if (run.streak >= 10) hint(run.streak + ' keys in a row!', 'fire-fill');
  else hint(run.errors + (run.errors === 1 ? ' mistake' : ' mistakes'), run.errors ? 'target' : 'check-circle');
}
function drawText() {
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
function revealCaret() {
  const el = letters[run.correct];
  if (!el || quote.scrollHeight <= quote.clientHeight) return;
  const top = el.getBoundingClientRect().top - quote.getBoundingClientRect().top;
  if (top + el.offsetHeight > quote.clientHeight + 1 || top < -1) {
    quote.scrollTop += top - (quote.clientHeight > 2.5 * el.offsetHeight ? el.offsetHeight : 0);
  }
}
function begin(i, start = null) {
  pauseAt = null;
  level = i;
  if (!match) {
    profile.level = level;
    saveProfile(profile);
  }
  run = new Run(passage(q().text, match?.mode, match?.host), start);
  state = start === null ? 'idle' : 'countdown';
  document.body.classList.remove('playing');
  $('#countdown').hidden = start === null;
  $('#campaign').classList.toggle('active', !match);
  $('#multi').classList.toggle('active', !!match);
  $('#level span').textContent = (match ? match.title + ' · ' : '') + 'Level ' + pad(level+1);
  $('#author').textContent = q().author;
  const title = q().source.split(',')[0].replace(/ [0-9]+(\.[0-9]+)?$/, '');
  $('#byline').innerHTML = (title.length < 38 ? title + '<i></i>' : '') + q().year;
  if ($('#art').getAttribute('src') !== scene(i)) $('#art').src = scene(i);
  $('#race').hidden = !match;
  $('#map').innerHTML = match ? icon('sign-out') + 'Leave room' : icon('map-trifold') + 'Level map';
  $('#restart').hidden = !!match;
  $('#hint').disabled = false;
  input.value = '';
  drawText();
  if (match) {
    $('#race').innerHTML = ['You', 'Friend'].map((name,i) =>
      '<div><span>' + name + '</span><div class="meter"><div></div></div><small>0%</small></div>').join('');
    paintRace();
  }
  hide();
  normalHint();
  refresh();
  if (touch && (document.activeElement === input || match)) focusGame();
  else if (!touch) window.scrollTo({ top: 0, behavior: 'instant' });
}
function paintRace() {
  if (!match) return;
  const scores = [run.correct / run.text.length, (match.other?.correct || 0) / match.length];
  $('#race').querySelectorAll(':scope > div').forEach((track, i) => {
    const value = Math.floor(100 * scores[i]) + '%';
    track.querySelector('.meter div').style.width = value;
    track.querySelector('small').textContent = value;
  });
}
function refresh() {
  const now = pauseAt ?? performance.now();
  if (state === 'countdown') {
    const t = Math.ceil((run.start - now) / 1000);
    $('#countdown').textContent = t > 0 ? t : '';
    if (t <= 0) {
      $('#countdown').hidden = true;
      state = 'typing';
      document.body.classList.add('playing');
      playSound('start');
      if (!touch) focusGame();
    }
  }
  const data = run.metrics(now);
  $('#wpm').textContent = data.wpm;
  $('#accuracy').textContent = data.accuracy + '%';
  $('#streak').textContent = data.streak;
  $('#time').textContent = timeString(data.elapsed);
  $('#progress').style.width = data.correct * 100 / run.text.length + '%';
  const pace = bestPace();
  const pacer = $('#pacer');
  pacer.hidden = !pace || state !== 'typing';
  if (!pacer.hidden) {
    pacer.style.left = Math.min(100, data.elapsed * pace / (120 * run.text.length)) + '%';
    pacer.title = 'Personal best · ' + pace + ' WPM';
  }
  $('#count').textContent = data.correct + ' / ' + run.text.length;
  $('#xp span').textContent = (profile.xp + (state === 'done' ? 0 : data.correct)) + ' XP';
}
function burst(el, count, big = false) {
  if (!motion() || (!big && $('#fx').childElementCount > 72)) return;
  const rect = el.getBoundingClientRect();
  const colors = ['#ffce6c','#fff1a4','#fff7df','#ffa25a'];
  for (let i=0;i<count;i++) {
    const star = document.createElement('i');
    star.className = 'spark';
    const x = Math.random() - .5;
    const y = Math.random();
    Object.assign(star.style, {
      left: rect.left + rect.width * .5 + 'px',
      top: rect.top + rect.height * .28 + 'px',
      background: colors[i % colors.length],
    });
    (big ? panel : $('#fx')).append(star);
    if (big) { star.style.top = '92px'; star.style.left = '50%'; }
    const to = 'translate(' + x * (big ? 480 : 38) + 'px,' + (-10 - y * (big ? 92 : 28)) + 'px) rotate(150deg)';
    star.animate([{transform:'scale(.7)',opacity:1},{transform:to,opacity:0}],
      {duration:big ? 900 : 300, easing:'ease-out'}).onfinish = () => star.remove();
  }
}
function press(key) {
  if (panel.open || state === 'done' || match?.mine || (match && match.state !== 'playing')) return;
  const now = performance.now();
  if (state === 'countdown') {
    if (now < run.start) return;
    refresh();
  }
  const el = letters[run.correct];
  const result = run.press(key, now, !match && profile.exact);
  if (!result) return;
  state = 'typing';
  document.body.classList.add('playing');
  playSound(result);
  if (result === 'miss') {
    el.classList.add('wrong');
    const target = run.text[run.correct];
    hint(target === ' ' ? 'Press space' : 'Type ' + target + ' to continue', 'target');
    if (motion()) el.animate([{transform:'translateX(-3px)'},{transform:'translateX(3px)'},{transform:'none'}], 135);
  } else {
    const milestone = run.streak % 10 === 0;
    burst(el, milestone ? 12 : 3);
    el.className = 'letter typed' + (run.misses.has(run.correct - 1) ? ' fixed' : '');
    letters[run.correct]?.classList.add('current');
    revealCaret();
    if (milestone && run.end === null) {
      playSound('streak');
      if (motion()) $('#streak').animate([{transform:'scale(1.45)',color:'#ff9b68'},{transform:'none'}], 320);
    }
    normalHint();
  }
  refresh();
  const metrics = run.metrics(now);
  if (match) {
    paintRace();
    match.update(metrics);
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
function finish(data, rival) {
  state = 'done';
  input.blur();
  document.body.classList.remove('playing');
  const mode = match?.mode || 'solo';
  const tie = rival && Math.round(data.elapsed) === Math.round(rival.elapsed);
  const won = rival && !tie && data.elapsed < rival.elapsed;
  const result = record(profile, data, level, quotes.length, mode, won);
  refresh();
  const last = level === quotes.length - 1;
  const next = !last && (!match || match.host);
  const title = mode === 'coop' ? 'Quest complete!' : rival ? (tie ? 'A tie!' : won ? 'You won!' : 'Race complete') :
    last ? 'Campaign complete!' : 'Level complete!';
  const other = rival ? '<div class="comparison"><b>' + (mode === 'coop' ? 'Team time ' +
    (Math.max(data.elapsed,rival.elapsed)/1000).toFixed(2) + 's' : 'Your time ' + (data.elapsed/1000).toFixed(2) + 's') +
    '</b><span>Friend · ' + (rival.elapsed/1000).toFixed(2) + 's · ' + rival.wpm + ' WPM · ' + rival.accuracy + '%</span></div>' : '';
  const controls = match && !match.host ? '<p class="dim">Waiting for the host to choose the next round.</p>' :
    '<div class="buttons">' + button('retry',match ? 'Rematch' : 'Retry','arrow-clockwise','secondary') +
    button(next ? 'next' : 'all',next ? 'Next level' : match ? 'New match' : 'Level map',next ? 'arrow-right' : 'map-trifold','primary') + '</div>';
  playSound('level');
  show('results', title,
    '<div class="awards">' + goldStars(result.rating) + '<b>+' + result.xp + ' XP</b>' +
    (result.personalBest ? '<b>New best!</b>' : '') + '</div>' +
    scoreGrid([[data.wpm,'WPM'],[data.accuracy+'%','Accuracy'],[data.longest,'Best streak'],[(data.elapsed/1000).toFixed(1)+'s','Time']]) +
    other + (mode === 'coop' ? '<blockquote>“' + q().text + '”</blockquote>' : '') +
    '<div class="history-note"><b>' + q().author + ' · ' + q().year + '</b>' + aboutText() + '</div>' +
    (!result.saved ? '<p>Storage is unavailable. Progress lasts until you reload.</p>' : '') +
    controls + (match ? button('leave','Leave room','sign-out','plain') : ''));
  burst($('.stars'), 38, true);
}

function levelMap() {
  const rows = quotes.map((item,i) => {
    const best = profile.best[i];
    const locked = i > profile.unlocked;
    return '<button class="level-row ' + (level === i ? 'selected' : '') + '" data-action="choose" data-level="' + i +
      '" ' + (locked ? 'disabled' : '') + '><span>' + pad(i+1) + '</span><div>' + item.author +
      '<small>' + item.year + ' · ' + item.text.length + ' keys</small></div>' +
      (best ? goldStars(best.stars) : '') + icon(locked ? 'lock-simple' : 'caret-right') + '</button>';
  }).join('');
  show('levels', 'Level map', '<p class="dim">' + Object.keys(profile.best).length + ' of ' + quotes.length +
    ' cleared. Finish a passage to unlock the next.</p><div class="levels-list">' + rows + '</div>');
  $('.selected')?.scrollIntoView({ block: 'nearest' });
}
function statistics() {
  const best = Object.values(profile.best);
  const fastest = Math.max(0,...best.map(x => x.wpm));
  const longest = Math.max(0,...best.map(x => x.streak));
  const recent = profile.history;
  const high = Math.max(1,...recent.map(x => x.wpm));
  show('stats', 'Your stats', scoreGrid([[fastest,'Best WPM'],[longest,'Top streak'],[best.length + '/' + quotes.length,'Levels'],[profile.xp,'XP']]) +
    '<div class="achievements">' + [['star','Perfect passages',best.filter(x => x.stars === 3).length],['flag-banner','Versus wins',profile.wins],
      ['users','Co-op finishes',profile.team],['keyboard','Total runs',profile.plays]].map(([i,name,v]) =>
      '<div>' + icon(i) + name + '<b>' + v + '</b></div>').join('') + '</div>' +
    (recent.length ? '<h3>Recent runs</h3>' + recent.slice(0,5).map(item =>
      '<div class="recent"><span>' + quotes[item.level].author + '<small>' +
      ({solo:'Campaign',coop:'Co-op',versus:'Versus'})[item.mode] + '</small></span><div class="meter"><div style="width:' +
      Math.round(100 * item.wpm/high) + '%"></div></div><b>' + item.wpm + ' WPM</b><small>' + item.accuracy + '%</small></div>').join('') :
      '<p class="dim">Finish your first passage to see your speed history.</p>') +
    '<p class="footnote">Saved in this browser. Co-op runs count toward XP and recent runs.</p>');
}
function settings() {
  const option = (id,title,sub) => '<label class="setting"><span>' + title + '<small>' + sub + '</small></span><input type="checkbox" data-setting="' +
    id + '"' + (profile[id] ? ' checked' : '') + '></label>';
  show('settings','Settings', option('sound','Sound effects','Keystrokes, streaks and finish cues') +
    option('motion','Animations','Sparks, key flashes and floating embers') +
    option('exact','Match capitals','Campaign only. Use Shift for uppercase letters.') +
    option('pacer','Race your best','A violet flag follows your best pace on replays.') +
    '<div class="guide"><h3>How to play</h3><p>Type the passage, including punctuation. A missed key resets your streak. Type the highlighted character to keep going.</p>' +
    '<p>Earn one star for finishing, two at 95% accuracy and three for a perfect run. Speed is measured in five-character words per minute.</p>' +
    '<p>Press Esc to restart a solo run. Press Enter on the results screen to continue.</p></div>' +
    button('close','Back to game',null,'primary full'));
}
function multiplayer() {
  const choice = (id, name, desc, symbol) => '<button class="choice ' + (selection === id ? 'selected' : '') +
    '" data-action="' + id + '" aria-pressed="' + (selection === id) + '">' + icon(symbol) + '<span>' + name + '<small>' + desc +
    '</small></span>' + icon(selection === id ? 'check-circle-fill' : 'caret-right') + '</button>';
  show('multi','Multiplayer','<p class="dim">Host a private game for two. Share the invite link with a friend on another computer.</p>' +
    choice('versus','Versus','Race through the same quote. Fastest time wins.','sword-duotone') +
    choice('coop','Co-op','Split a quote and finish it together.','users-duotone') +
    '<label class="level-select">Starting passage<select id="pick">' + quotes.map((item,i) =>
      '<option value="' + i + '" ' + (i === level ? 'selected' : '') + '>' + pad(i+1) + ' · ' + item.author + '</option>').join('') +
    '</select></label>' + (location.protocol === 'https:' ?
    '<label class="setting"><span>Direct connection<small>Use WebRTC instead of the encrypted relay</small></span><input type="checkbox" id="direct"' +
    (peer ? ' checked' : '') + '></label>' : '') + button('host','Create room','link-simple','primary full') +
    '<p class="footnote">Keep this tab open. Only invite someone you trust. Direct connections may share your IP address with the other player.</p>');
}
function lobby() {
  const status = ready => ready ? '<span class="ready">' + icon('check-circle') + ' Ready</span>' : '<span>Joined</span>';
  show('lobby',match.title + ' room','<p class="dim">Level ' + pad(match.level+1) + ' · ' + quotes[match.level].author + '</p>' +
    '<div class="lobby-row"><b>You</b>' + status(match.localReady) + '</div><div class="lobby-row"><b>Friend</b>' + status(match.remoteReady) + '</div>' +
    '<p>' + (match.mode === 'coop' ? 'Type the ' + (match.host ? 'first' : 'second') + ' half. You finish as a team.' :
     'Type the same quote. The fastest finish wins.') + ' Capitalization is optional.</p>' +
    (match.localReady ? '<p class="dim">' + (match.remoteReady ? 'Starting…' : 'Waiting for your friend…') + '</p>' :
      button('ready','Ready to play','check','primary full')) + button('leave','Leave room','sign-out','plain'));
}
function connect(id, i, usePeer = peer) {
  if (match) return;
  if (run.start !== null && run.end === null) pauseAt ??= performance.now();
  show('joining',id ? 'Joining room' : 'Creating room','<p class="dim">Connecting…</p>' + button('leave','Cancel',null,'secondary full'));
  match = new Match({id, mode:selection, level:i, peer:usePeer, ui:{
    waiting() {
      show('waiting',match.title + ' room','<p class="dim">Level ' + pad(match.level+1) + ' · ' + quotes[match.level].author +
        '</p><p>Send this invite to one friend. Keep the room open until they join.</p>' +
        '<div class="invite"><input id="link" readonly aria-label="Invite link">' + button('copy','Copy link','copy','primary') + '</div>' +
        '<p class="online"><i></i> Waiting for a friend…</p>' + button('leave','Close room',null,'secondary full'));
      $('#link').value = match.invite;
      $('#link').onclick = () => $('#link').select();
    },
    error(reason) {
      const completed = modal === 'results';
      match = null;
      if (completed) {
        panel.querySelectorAll('.buttons, .plain, .dim').forEach(el => el.remove());
        panel.insertAdjacentHTML('beforeend','<p class="dim">Your friend left the room.</p>' + button('leave','Return to campaign',null,'primary full'));
        modal = 'offline';
        return;
      }
      show('error','Room closed','<p id="reason"></p><p class="dim">Check the link and your network. You can also host on the same Wi-Fi using the local server.</p>' +
        '<div class="buttons">' + button('leave','Campaign',null,'secondary') + button('another','New room','users','primary') + '</div>');
      $('#reason').textContent = reason;
    },
    lobby, start: begin, progress: paintRace, finish,
  }});
}
function leave() {
  match?.close();
  match = null;
  begin(profile.level);
}
function closeView() {
  if (['waiting','lobby','joining','offline','error'].includes(modal) || (modal === 'results' && match)) return leave();
  if (modal === 'results') return begin(level);
  hide();
}
async function copyLink(btn) {
  const field = $('#link');
  field.select();
  try {
    await navigator.clipboard.writeText(field.value);
  } catch {
    if (!document.execCommand('copy')) {
      btn.textContent = 'Select & copy';
      return;
    }
  }
  btn.innerHTML = icon('check') + 'Copied';
}
function act(action, el) {
  if (match && ['home','map','multi','stats','settings','restart','about'].includes(action)) {
    if (['home','map','multi'].includes(action)) {
      show('confirm','Leave this room?', '<p>This ends the match for both players. The clock will keep running until you leave.</p>' +
        '<div class="buttons">' + button('leave','Leave room',null,'secondary') + button('close','Keep playing',null,'primary') + '</div>');
    } else {
      notify('Available after the match');
      if (!touch) focusGame();
    }
    return;
  }
  switch (action) {
    case 'close': closeView(); break;
    case 'focus': focusGame(); break;
    case 'sound':
      profile.sound = !profile.sound;
      applySettings();
      saveProfile(profile);
      playSound('key');
      if (!touch) focusGame();
      break;
    case 'home': case 'restart': begin(level); playSound('start'); break;
    case 'map': levelMap(); break;
    case 'choose': begin(Number(el.dataset.level)); playSound('start'); break;
    case 'settings': settings(); break;
    case 'stats': statistics(); break;
    case 'about': show('about',q().author,'<blockquote>“' + q().text + '”</blockquote>' + aboutText() +
      button('close','Back to game',null,'primary full')); break;
    case 'next': case 'retry': {
      const i = level + Number(action === 'next');
      if (match) match.offer(i);
      else begin(i);
      playSound('start');
      break;
    }
    case 'all': if (match) {leave(); multiplayer();} else {begin(level); levelMap();} break;
    case 'multi': multiplayer(); break;
    case 'coop': case 'versus': {
      const prior = $('#pick').value;
      selection = action;
      multiplayer();
      $('#pick').value = prior;
      break;
    }
    case 'host': connect(null,Number($('#pick').value)); break;
    case 'ready': match.ready(); break;
    case 'copy': copyLink(el); break;
    case 'leave': leave(); break;
    case 'another': leave(); multiplayer(); break;
    case 'join': connect(el.dataset.id, undefined, el.dataset.direct === '1'); break;
  }
}
document.addEventListener('click', event => {
  const el = event.target.closest('button[data-action]');
  if (el && !el.disabled) act(el.dataset.action, el);
});
panel.addEventListener('cancel',event => {event.preventDefault();closeView();});
panel.addEventListener('click',event => {
  if (event.target !== panel) return;
  const box = panel.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) closeView();
});
panel.addEventListener('change', event => {
  if (event.target.id === 'direct') { peer = event.target.checked; return; }
  const pref = event.target.dataset.setting;
  if (!pref) return;
  profile[pref] = event.target.checked;
  applySettings();
  saveProfile(profile);
  if (pref === 'sound') playSound('key');
});
$('#game').addEventListener('click',focusGame);
window.addEventListener('resize',revealCaret);
window.addEventListener('keydown',event => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing || event.key === 'Process') return;
  if (panel.open) {
    if (event.key === 'Enter' && modal === 'results' && !event.repeat && document.activeElement === panel) {
      event.preventDefault();
      panel.querySelector('.primary')?.click();
    }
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
  } else if (event.key === 'Backspace' && event.target === input) event.preventDefault();
});
input.addEventListener('paste',e => e.preventDefault());
input.addEventListener('drop',e => e.preventDefault());
input.addEventListener('input',e => {
  const data = e.data ?? input.value;
  input.value = '';
  if (e.inputType !== 'insertFromPaste' && data.length === 1) press(data.replace(/[‘’]/g,"'").replace(/[”“]/g,'"').replace(/[—–]/g,'-'));
});
function checkInvite() {
  const params = new URLSearchParams(location.hash.slice(1));
  const id = params.get('room');
  if (!id || match) return;
  history.replaceState(null,'',location.pathname + location.search);
  if (!/^[0-9a-f]{32}$/.test(id)) return notify('This invite is invalid.');
  show('invitePrompt','Join a friend?', '<p>Join this private two-player game. Only accept invites from people you trust. A direct connection may share your IP address with the host.</p>' +
    '<div class="buttons">' + button('close','Cancel',null,'secondary') + button('join','Join room','users','primary') + '</div>');
  $('[data-action="join"]').dataset.id = id;
  $('[data-action="join"]').dataset.direct = params.get('direct') === '1' ? '1' : '0';
}
window.addEventListener('hashchange',checkInvite);
for (let i=0; i<35; i++) {
  const particle = document.createElement('i');
  particle.style.cssText = 'left:' + Math.random()*100 + '%;top:' + (48 + Math.random()*50) + '%;width:3px;height:3px;animation-delay:-' +
    Math.random()*10 + 's;animation-duration:' + (5 + Math.random()*5) + 's';
  $('#motes').append(particle);
}
applySettings();
begin(Math.min(profile.level,quotes.length-1));
checkInvite();
setInterval(() => {
  if (state === 'countdown' || (state === 'typing' && pauseAt == null && run.end == null)) refresh();
},100);

