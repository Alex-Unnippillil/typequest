import { storyAt } from './chronicle.js';
import { stageArts } from './stage-arts.js';
import { quotes } from './quotes.js';
import { worldName } from './scenery.js';

export const chapterNames = ['First light','The open road','Voices of freedom','Beyond the horizon',
  'The turning tide','Ancient echoes','Across the seas','A new dawn'];
const icon = name => '<svg aria-hidden="true" class="icon"><use href="./assets/icons.svg#'+name+'"></use></svg>';
const pad = n => String(n).padStart(2,'0');

// A full passage can earn a page through the daily quest or a race before
// its campaign gate opens. Reading that page never bypasses the gate.
export function openChronicle(show,panel,profile,level) {
  const hasPage = i => !!profile.best[i];
  const hasArt = i => !!profile.arcade?.[i]?.art;
  const playable = i => i<=profile.unlocked;
  const books = chapterNames.map((title,b)=>{
    const pages = Array.from({length:8},(_,n)=>b*8+n);
    return {title, pages, read:pages.filter(hasPage).length, arts:pages.filter(hasArt).length};
  });
  const shelf = books.map(({title,read},b)=>
    '<button role="tab" id="volume-'+b+'" aria-controls="chapter-view" title="'+title+
    '" aria-label="Chapter '+(b+1)+', '+title+', '+read+' of 8 pages" style="--cover:'+b%4*100/3+'% '+Math.floor(b/4)*100+'%">'+
    '<span class="binding"></span><span class="numeral">'+['I','II','III','IV','V','VI','VII','VIII'][b]+'</span>'+
    (read===8 ? icon('check-circle-fill') : '')+'</button>').join('');
  const leaves = books[0].pages.map(n=>
    '<button role="tab" id="leaf-'+n+'" aria-controls="page-view"><span></span><i aria-hidden="true"></i></button>').join('');
  show('chronicle','Chronicle',
    '<div class="volumes" role="tablist" aria-label="Chapters">'+shelf+'</div>'+
    '<div id="chapter-view" role="tabpanel">'+
      '<div class="volume-title"><h3></h3><span></span></div>'+
      '<div class="leaves" role="tablist" aria-label="Story pages">'+leaves+'</div>'+
      '<section id="page-view" role="tabpanel" aria-live="polite" aria-atomic="true"></section></div>'+
    '<div class="book-actions"><button class="secondary" data-action="map">'+icon('arrow-left')+
      'Level map</button><button class="primary" disabled></button></div>');
  const find = selector => panel.querySelector(selector);
  const volumes = [...panel.querySelectorAll('.volumes button')];
  const leavesTabs = [...panel.querySelectorAll('.leaves button')];
  const play = find('.book-actions .primary');
  const card = find('#page-view');
  const page = document.createElement('template');
  page.innerHTML = '<div class="folio"><div class="binding" aria-hidden="true"></div>'+
    '<div class="folio-body"><strong></strong><p></p><span></span></div></div>'+
    '<div class="discovery"><i aria-hidden="true"></i><div><b></b><small></small></div></div>';
  const count = document.createElement('span');
  count.textContent = books.reduce((n,book)=>n+book.read,0)+' / '+quotes.length+' pages';
  find('.modal-head h2').after(count);

  let chapter, current;
  // Remember the chosen leaf in each volume for the life of this dialog.
  const last = books.map(({pages})=>pages.find(i=>!hasPage(i)) ?? pages[0]);
  last[Math.floor(level/8)] = level;

  function select(tabs,n) {
    tabs.forEach((tab,i)=>{
      tab.tabIndex=i===n ? 0 : -1;
      tab.setAttribute('aria-selected',String(i===n));
    });
  }
  function openPage(n) {
    const i = last[chapter] = chapter*8+n;
    if (i===current) return;
    if (current!==undefined) {
      card.dataset.turn=i>current ? 'forward' : 'back';
      card.classList.toggle('new-volume',Math.floor(current/8)!==chapter);
    }
    current=i;
    const read=hasPage(i), found=hasArt(i), available=playable(i);
    const record=profile.best[i], points=profile.arcade?.[i]?.points;
    const art=stageArts[i];
    select(leavesTabs,n);
    card.setAttribute('aria-labelledby',leavesTabs[n].id);
    card.classList.toggle('unwritten',!read);
    // Replace only the illustrated leaf. A rapid turn cancels the previous
    // entrance while keeping focus, the live region and the tabs in place.
    const leaf=page.content.cloneNode(true);
    leaf.querySelector('.folio-body strong').textContent='Level '+pad(i+1)+' · '+worldName(i);
    leaf.querySelector('.folio-body p').textContent=read ? storyAt(i) : available ?
      'Finish the passage to recover this page.' : 'This page is still sealed.';
    const stats = read ? ' · '+record.wpm+'\u00a0WPM'+(points ? ' · '+points.toLocaleString('en-US')+'\u00a0pts' : '') : '';
    leaf.querySelector('.folio-body span').textContent=quotes[i].author+stats;
    leaf.querySelector('.discovery').classList.toggle('found',found);
    leaf.querySelector('.discovery i').innerHTML=icon(found ? 'sparkle-fill' : 'sparkle');
    leaf.querySelector('.discovery b').textContent=(found ? 'Discovered' : 'Stage Art')+' · '+art.name;
    leaf.querySelector('.discovery small').textContent=art.goal;
    card.replaceChildren(leaf);
    // No action or level on sealed campaign buttons, even after a tab switch.
    play.disabled=!available;
    if (available) {
      play.dataset.action='choose';
      play.dataset.level=i;
    } else {
      delete play.dataset.action;
      delete play.dataset.level;
    }
    play.innerHTML=available ? (read ? 'Replay ' : 'Play ')+pad(i+1)+icon('play-fill') :
      icon('lock-simple')+'Clear '+pad(i)+' first';
  }
  function openBook(b) {
    if (b===chapter) return;
    chapter=b;
    const {pages,title,read,arts} = books[b];
    const view=find('#chapter-view');
    view.setAttribute('aria-labelledby',volumes[b].id);
    view.style.setProperty('--cover',volumes[b].style.getPropertyValue('--cover'));
    select(volumes,b);
    find('.volume-title h3').textContent=(b+1)+' · '+title;
    find('.volume-title span').textContent=(read===8 ? 'Complete' : read+'/8 pages')+' · '+arts+'/8 Stage Arts';
    leavesTabs.forEach((tab,n)=>{
      const i=pages[n];
      const label = hasArt(i) ? 'Stage Art discovered' : hasPage(i) ? 'Page recovered' :
        playable(i) ? 'Ready to play' : 'Page sealed';
      tab.classList.toggle('recovered',hasPage(i));
      tab.classList.toggle('found',hasArt(i));
      tab.title = 'Level '+pad(i+1)+' · '+quotes[i].author+' · '+label;
      tab.setAttribute('aria-label',tab.title);
      tab.querySelector('span').textContent=pad(i+1);
      tab.querySelector('i').innerHTML=icon(hasArt(i) ? 'sparkle-fill' :
        hasPage(i) ? 'check' : playable(i) ? 'play-fill' : 'lock-simple');
    });
    openPage(last[b]%8);
  }

  // Bind to the disposable buttons, never to the persistent game dialog.
  // One tab stop per strip. The buttons stay mounted during every page turn.
  function bind(tabs,open) {
    tabs.forEach((tab,n)=>{
      tab.addEventListener('click',()=>open(n));
      tab.addEventListener('keydown',event=>{
        const row=tabs===volumes && matchMedia('(max-width:485px)').matches ? 4 : 1;
        const next={ArrowLeft:n-1,ArrowRight:n+1,ArrowUp:n-row,ArrowDown:n+row,
          Home:0,End:tabs.length-1}[event.key];
        if (next===undefined) return;
        event.preventDefault();
        const index=(next+tabs.length)%tabs.length;
        open(index);
        tabs[index].focus();
      });
    });
  }
  bind(volumes,openBook);
  bind(leavesTabs,openPage);
  openBook(Math.floor(level/8));
  volumes[chapter].focus({preventScroll:true});
}
