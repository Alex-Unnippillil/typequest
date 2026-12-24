// One local challenge per passage. Each successful art triggers a cast
// and a bonus once, even if a player switches heroes during the fight.
const streak = n => ({kind:'streak', n, goal:'Reach a '+n+'-key streak'});
const flow = n => ({kind:'flow', n, goal:'Type '+n+' evenly timed keys'});
const words = n => ({kind:'words', n, goal:'Type '+n+' clean words in a row'});
const after = n => ({kind:'after', n, goal:'Land '+n+' clean keys after a rune'});
const surge = n => ({kind:'surge', n, goal:'Chain '+n+' clean keys in Overdrive'});
const cast = n => ({kind:'cast', n, goal:'Cast a special at streak '+n+' or higher'});
const phrase = (target,n=1) => ({
  kind:'phrase', target, n,
  goal:'Type “'+target+'” cleanly'+['','',' twice',' three times'][n],
});

function art(name, pattern, task) {
  return {name, pattern, ...task};
}

// The target strings deliberately retain punctuation and case. The engine
// handles exact mode before we check a range of successful keystrokes.
export const stageArts = [
  art('Laurel Crown',      'crown', streak(16)),
  art('Jade Ascent',       'plume', phrase('thousand li')),
  art('Silver Sapling',    'bloom', after(6)),
  art('Anchor Splitter',   'cleave',phrase('never',2)),
  art('Stormheart',        'storm', flow(8)),
  art('Gravity Well',      'orbit', cast(12)),
  art('Willow Ink',        'tide',  words(5)),
  art('Hidden Bastion',    'prism', surge(5)),

  art('Paper Sunrise',     'plume', phrase('held high;')),
  art('Bronze Resonance',  'tide',  phrase('thought',2)),
  art('Night Express',     'storm', words(6)),
  art('Thousand Petals',   'bloom', phrase('hatred',3)),
  art('Icebreaker',        'cleave',streak(22)),
  art('Waterfall Glass',   'prism', phrase('hope, joy,')),
  art('Arc of Reason',     'orbit', flow(10)),
  art('Homeward Star',     'crown', after(9)),

  art('Charter of Light',  'prism', phrase('to no one will We')),
  art('Earthshine',        'orbit', phrase('man. One')),
  art('Liberty Torch',     'plume', after(8)),
  art('Twin Millstones',   'tide',  phrase('self-evident:')),
  art('Dawn Chariot',      'crown', cast(18)),
  art('Thunderhead',       'storm', streak(25)),
  art('Split Reflection',  'cleave',phrase('feared',2)),
  art('Blossom Salute',    'bloom', surge(8)),

  art('Marble Circle',     'orbit', streak(26)),
  art('Threefold Union',   'crown', phrase('people',3)),
  art('Chapel Mosaic',     'prism', phrase("why can't")),
  art('Vermilion Arch',    'cleave',words(7)),
  art('Owl of Athens',     'plume', after(11)),
  art('Coral Spiral',      'bloom', flow(12)),
  art('Signal in the Rain','storm', cast(22)),
  art('Estate of Roses',   'tide',  phrase('universally acknowledged,')),

  art('Ivory Flight',      'plume', phrase('- perhaps the last -')),
  art('Maple Flare',       'bloom', after(13)),
  art('Library Lantern',   'crown', words(8)),
  art('Chorus of Light',   'tide',  phrase('and not',3)),
  art('Midnight Quill',    'cleave',phrase('the night the day,')),
  art('Radium Halo',       'orbit', phrase('July, 1898,')),
  art('Jacquard Weave',    'prism', phrase('weaves',2)),
  art('Andean Tempest',    'storm', surge(10)),

  art('Basalt Verdict',    'cleave',cast(25)),
  art('Scarabs at Dusk',   'plume', flow(14)),
  art('Wheel of Peace',    'orbit', streak(32)),
  art('River Mirror',      'tide',  phrase('constantly',2)),
  art('Triangular Lens',   'prism', phrase('two sides taken together')),
  art('Hours Unbound',     'storm', phrase('writes; and,')),
  art('Fountain Lily',     'bloom', after(14)),
  art('Cedar Diadem',      'crown', surge(12)),

  art('Moonlit Silk',      'tide',  phrase('ill-fitting')),
  art('Jade Whisper',      'cleave',phrase('things',2)),
  art('Palm Leaf Halo',    'crown', cast(28)),
  art('Morning Spectrum',  'prism', phrase("friars' unwillingness")),
  art('Dream of Wings',    'plume', phrase('as a butterfly,')),
  art('Glasshouse Pulse',  'bloom', flow(16)),
  art('Compass Rose',      'orbit', words(9)),
  art('Scarlet Eclipse',   'storm', surge(15)),

  art('Island Breaker',    'cleave',streak(40)),
  art('Violet Alchemy',    'bloom', phrase('details: If Aristotle')),
  art('Southern Cross',    'crown', after(17)),
  art('White Spectrum',    'prism', {...phrase('"sphere"'), goal:'Type "sphere" cleanly, including both quotes'}),
  art('Windward Sail',     'tide',  cast(32)),
  art('Twin Horizons',     'storm', phrase('simultaneous',2)),
  art('Orbital Departure', 'plume', phrase('July 1969 A.D.')),
  art('Circle of Hope',    'orbit', surge(20)),
];

export class StageArt {
  constructor(index,text,section=false) {
    const stage = stageArts[index];
    // In co-op the target phrase may belong to a different seat. Each
    // player instead challenges a clean run within their own section.
    this.task = section ? streak(Math.max(1,Math.floor(text.length*.6))) : stage;
    this.name = stage.name;
    this.goal = this.task.goal;
    this.earned = false;
    this.last = 0;
    this.count = 0;
    this.anchor = null;
    this.wordStart = 0;
  }

  update(run,{result, beat, special, captured, overdrive}) {
    const end = run.correct;
    if (this.earned || !result || result==='miss' || end<=this.last) return false;
    this.last = end;
    const {kind,target,n} = this.task;
    switch (kind) {
      case 'streak': this.earned = run.streak>=n; break;
      case 'flow': this.earned = beat>=n; break;
      case 'cast': this.earned = !!special && run.streak>=n; break;
      case 'words':
        if (result==='space' || end===run.text.length) {
          this.count = clean(run,this.wordStart,end) ? this.count+1 : 0;
          this.wordStart = end;
          this.earned = this.count>=n;
        }
        break;
      case 'phrase':
        if (run.text.endsWith(target,end) && clean(run,end-target.length,end)) {
          this.earned = ++this.count>=n;
        }
        break;
      case 'after':
        // The rune key itself starts the challenge. A later rune can
        // restart it after a miss, but never interrupts an ongoing chain.
        if (this.anchor!==null && run.streak<end-this.anchor+1) this.anchor=null;
        if (this.anchor===null && captured) this.anchor=end;
        this.earned = this.anchor!==null && end-this.anchor>=n;
        break;
      case 'surge':
        if (overdrive && this.anchor===null) this.anchor=end;
        this.earned = this.anchor!==null && end-this.anchor>=n && run.streak>=n && !run.misses.has(end-n);
        break;
    }
    return this.earned;
  }
}

function clean(run,start,end) {
  for (let i=start;i<end;i++) if (run.misses.has(i)) return false;
  return end>start;
}
