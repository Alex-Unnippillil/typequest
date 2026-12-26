// Native checkboxes and radio groups keep their keyboard and screen-reader
// behavior even when the game is driven entirely without a pointer.
export function preferences(profile,icon) {
  function toggle(key,label,sub) {
    return '<label class="setting"><span>' + label + (sub ? '<small>'+sub+'</small>' : '') +
      '</span><input type="checkbox" data-setting="'+key+'"'+(profile[key]?' checked':'')+'></label>';
  }
  function choice(key,label,items) {
    return '<fieldset class="segments" data-group="'+key+'"><legend>'+label+'</legend><div>'+
      items.map(([value,title])=>'<label><input type="radio" name="'+key+'" data-setting="'+key+
        '" value="'+value+'"'+(profile[key]===value?' checked':'')+'><span>'+title+'</span></label>').join('')+
      '</div></fieldset>';
  }
  const title = (label,symbol)=>'<h3>'+icon(symbol)+label+'</h3>';
  return '<div class="preferences"><div>'+
    title('Reading','book-open-duotone')+
    choice('textSize','Passage text',[['normal','Default'],['large','Large'],['xl','Extra large']])+
    '<div class="example" aria-hidden="true"><span>Keep</span> <b>y</b>our <em class="word rune">pace</em>.</div>'+
    toggle('contrast','High contrast','Stronger text, outlines and key markers.')+
    toggle('focus','Focus mode','Hide the arena and skip animations. Press F2 to switch during play.')+
    '</div><div>'+title('Effects','sparkle-duotone')+
    toggle('motion','Animations','Move heroes, weather and spells.')+
    toggle('particles','Key particles','Sparks from each keystroke.')+
    choice('intensity','Particle intensity',[['lite','Light'],['soft','Soft'],['full','Full']])+
    '<div class="devices">'+toggle('shake','Camera shake','Brief movement on heavy hits.')+
    toggle('dimFlashes','Reduce flashes','Softer light and impact effects.')+'</div>'+
    toggle('cutscenes','Cutscenes','Hero close-ups, travel and entrances.')+
    '<div class="devices">'+toggle('sound','Sound effects','Key taps and battle cues.')+
    toggle('frameMeter','Combat FPS','Show the frame rate while typing.')+
    '</div><p class="effects-note" role="status"></p>'+
    '</div></div>'+
    '<div class="game-options">'+title('Gameplay','game-controller')+
    '<div>'+toggle('autoNext','Auto-advance','Go straight to the next boss.')+
    toggle('exact','Match capitals','Use Shift for uppercase in solo play.')+
    toggle('pacer','Race your best','Follow the violet flag on replays.')+'</div></div>'+
    '<div class="pref-actions"><details class="guide"><summary>How to play &amp; shortcuts</summary>'+
    '<p>Type each highlighted key to remove one boss HP. Completed letters turn ivory. A dotted underline marks a corrected key. Type the correct key to recover, or press Backspace to clear the mistake. With no mistake showing, Backspace undoes one character and its rewards. The clock keeps running and misses still count. Every third of the passage breaks a ward.</p>'+
    '<p>Your hero parries incoming attacks as you type. Three consecutive misses fill the Fury gauge and trigger a boss special. A correct key clears the charge. With cutscenes on, type the next three passage keys cleanly before impact to reflect a challenge. Reflections are visual and do not affect scores.</p>'+
    '<p>In solo play, type five clean keys to reveal two allies. Press ← or → or tap a portrait. Land the next three keys cleanly for a team attack worth 250 points. A miss cancels the call. Charge again to try another partner. Each pair can strike once, up to two attacks per passage. See your collection in Stats.</p>'+
    '<p>Rune words have a diamond underline and match your hero’s special move color. Type one without a mistake to earn a rune and 5 XP. Collect all three to fire twin shots in Overdrive. In co-op, each section has one rune. Each key still deals one damage.</p>'+
    '<p>Each correct key fills the line below Streak toward the next diamond. Eight evenly timed keys activate Flow at your own pace. Listen for a stronger tap every fourth beat. In solo play, a streak of 35 empowers your next special. At 50 or more with at least 98% accuracy, release your hero’s finisher on the next space or last character. This technique fires once per passage.</p>'+
    '<p>Each key scores 10 points. At streaks of 5, 10, 20, 35 and 50 keys the multiplier rises to 1.5×, 2×, 3×, 4× and 5×. A miss resets it to 1×. Keep everything you earned.</p>'+
    '<p>Special attacks score 100 times the multiplier. A rune word and a full charge on the same key cast one special. Overdrive adds 1,000 once and doubles key points from the next letter. Each stage art adds 500 once.</p>'+
    '<p>Open the book under your opponent to see the stage goal. Visit the Chronicle in Level map to reread the story and find any missing arts. WPM and accuracy still determine leaderboard results.</p>'+
    '<p>Earn one star for finishing, two at 95% accuracy and three for a perfect run. Every ten keys in your longest streak add 5 XP. Speed uses five-character words per minute.</p>'+
    '<p>Press F2 for Focus, Ctrl + comma for Settings and Esc to restart solo play. In the passage, Enter repeats the next word to your screen reader. Use arrow keys to browse heroes, or press 1, 2 or 3 to choose.</p>'+
    '<p>During a cutscene, type the next opening letter to skip and start the clock. Enter or Space skips without starting. Use Results before the next run to review or retry.</p></details>'+
    '<div class="pref-footer"><button class="primary" data-action="close">Back to game '+icon('arrow-right')+'</button></div></div>';
}

export function reflectPreferences(panel,profile,reduced) {
  const group = panel.querySelector('[data-group=intensity]');
  if (!group) return;
  group.disabled = !profile.particles;
  const note = panel.querySelector('.effects-note');
  note.textContent = reduced ? 'Your device’s reduced motion setting pauses visual effects.' :
    profile.focus ? 'Focus mode pauses the arena, particles and cutscenes.' :
    !profile.motion ? 'Animations are off. Your effects choices are saved.' :
    profile.particles && profile.intensity==='lite' ? 'Light uses a small spark behind each accepted key.' :
    profile.particles && profile.intensity==='soft' ? 'Soft keeps sparks near the caret and leaves the edges clear.' : '';
}

export function wireSearch(panel,quotes,worldName) {
  const field=panel.querySelector('#find-level');
  const result=panel.querySelector('#level-hits');
  const list=panel.querySelector('.levels-list');
  const rows=[...list.querySelectorAll('.level-row')];
  const headers=[...list.querySelectorAll('.chapter')];
  const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const names = quotes.map((q,i)=>fold(q.author+' '+worldName(i)));
  field.addEventListener('input',()=>{
    const term=fold(field.value.trim());
    const numeric=/^\d+$/.test(term);
    let found=0;
    rows.forEach((row,i)=>{
      row.hidden= numeric ? i+1!==Number(term) : !names[i].includes(term);
      if(!row.hidden) found++;
    });
    headers.forEach((header,i)=>{
      header.hidden=rows.slice(i*8,i*8+8).every(row=>row.hidden);
    });
    list.scrollTop=0;
    result.textContent=!term ? '' : found===0 ? 'No levels match.' : found===1 ? '1 level' : found+' levels';
  });
  field.addEventListener('keydown',event=>{
    if(event.key==='ArrowDown'||event.key==='Enter') {
      event.preventDefault();
      const first=rows.find(row=>!row.hidden && !row.disabled);
      if(event.key==='Enter' && field.value.trim()) first?.click();
      else first?.focus();
    }
  });
}
