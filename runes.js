// Three ideas from each passage, in reading order. The last one leaves
// room to enjoy Overdrive before the final keystroke.
const words = [
  'happiness life quality',
  'journey thousand commenced',
  'means likened seed',
  'power concedes demand',
  'painful mind great',
  'seen further standing',
  'wish power men',
  'excellence breaking resistance',
  'mind fear high',
  'learning thought labour',
  'problem twentieth century',
  'hatred cease ceases',
  'families alike unhappy',
  'living awakened light',
  'reed feeble nature',
  'home snatched return',

  'sell deny delay',
  'small step giant',
  'tired poor masses',
  'truths self-evident women',
  'work fault others',
  'heart sun stands',
  'question better feared',
  'ask country ask',
  'human free dignity',
  'people people people',
  'woman pint quart',
  'knowledge world welfare',
  'state creation nature',
  'beginning forms beautiful',
  'assert belief fear',
  'truth acknowledged fortune',

  'assembly hope peaceful',
  'america canada growth',
  'things frighten suffer',
  'fight assimilation harmony',
  'self follow night',
  'announced substance polonium',
  'engine weaves patterns',
  'government happiness security',
  'oppressed law image',
  'proud learned ignorant',
  'concord learn listen',
  'loves loved respects',
  'triangle together greater',
  'finger moves wit',
  'calamity limb limbs',
  'children sons daughters',

  'light full-moon planks',
  'littleness things overlook',
  'learn thoroughly conduct',
  'liberty education unwillingness',
  'fancies butterfly unconscious',
  'little nothing vastness',
  'alone companion friendly',
  'nations self-criticism healthy',
  'authority assure liberty',
  'observe aristotle cook',
  'time colonies united',
  'sphere told outside',
  'determined exertion freedom',
  'events embankment train',
  'earth moon peace',
  'together people reconciliation',
];

export const runeXP = 5;

// Punctuation and spaces outside a word never count against it. Keep
// hyphens and apostrophes within a word. In co-op each seat gets one
// local target, with enough space to charge before the section ends.
export function runeTargets(index, text, section = false) {
  const tokens = [...text.matchAll(/[a-z]+(?:['-][a-z]+)*/gi)];
  if (!tokens.length) return [];
  let selected;
  if (section) {
    const choices = tokens.slice(0,Math.max(1,Math.ceil(tokens.length*.6)));
    selected = [choices.reduce((a,b) => b[0].length > a[0].length ? b : a)];
  } else {
    let i = 0;
    selected = [];
    for (const target of words[index]?.split(' ') ?? []) {
      while (i < tokens.length && tokens[i][0].toLowerCase() !== target) i++;
      if (i === tokens.length) break;
      selected.push(tokens[i++]);
    }
  }
  return selected.map(({0:word,index:start}) => ({word,start,end:start+word.length}));
}

export class RuneChain {
  constructor(index,text,section) {
    this.targets = runeTargets(index,text,section);
    this.earned = 0;
    this.next = 0;
    this.results = [];
  }

  // The run owns mistakes, even when the player switches heroes or
  // repairs a word. Only the last key of a target can change its result.
  update(run) {
    const target = this.targets[this.next];
    if (!target || run.correct !== target.end) return;
    this.next++;
    for (let i=target.start; i<target.end; i++) {
      if (run.misses.has(i)) {
        this.results.push(false);
        return false;
      }
    }
    this.results.push(true);
    this.earned++;
    return true;
  }

  rewind(correct) {
    while (this.next && this.targets[this.next-1].end > correct) {
      this.next--;
      if (this.results.pop()) this.earned--;
    }
  }

  get overdrive() { return this.earned > 0 && this.earned === this.targets.length; }
  get bonus() { return this.earned * runeXP; }
}
