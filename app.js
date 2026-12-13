const formatEra=era=>era.replace(/(\d{4})년(?:대|경)?/g,"$1'").replace(/[~～]/g,'-');
const $=s=>document.querySelector(s),state={initial:'',era:'',category:'',query:'',sort:'word',ascending:true,expanded:false};
const initials=[...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
const first=w=>{const n=w.charCodeAt(0)-44032;return n>=0&&n<11172?({'ㄲ':'ㄱ','ㄸ':'ㄷ','ㅃ':'ㅂ','ㅆ':'ㅅ','ㅉ':'ㅈ'}[initials[Math.floor(n/588)]]||initials[Math.floor(n/588)]):w[0]};
function buttons(id,values,key){values.forEach(value=>{const b=document.createElement('button');b.textContent=value;b.type='button';b.onclick=()=>{state[key]=state[key]===value?'':value;render()};b.dataset.value=value;b.dataset.key=key;$(id).append(b)})}
buttons('#initials',[...'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ'],'initial');buttons('#eras',Array.from({length:11},(_,i)=>`${1920+i*10}년대`),'era');buttons('#categories',[...new Set(WORDS.map(w=>w.category))],'category');
function matchingEra(word, era) {
  if (!era) return true;
  const years = word.era.match(/\d{4}/g).map(Number);
  const decade = Number(era.slice(0, 4));
  const end = word.era.includes('현재') ? Infinity : Math.max(...years);
  return Math.min(...years) < decade + 10 && end >= decade;
}
let detailRequest=0;
const closingPanels=new WeakMap();
function fadeDetail(panel,opening){
 if(!panel.animate||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return Promise.resolve();
 const animation=panel.animate(opening?[{opacity:0},{opacity:1}]:[{opacity:getComputedStyle(panel).opacity},{opacity:0}],{duration:opening?200:160,easing:'ease-out',fill:'forwards'});
 return animation.finished.catch(()=>{});
}
function closeDetail(panel){
 if(closingPanels.has(panel))return closingPanels.get(panel);
 const row=panel.previousElementSibling;
 row?.setAttribute('aria-expanded','false');
 const done=fadeDetail(panel,false).then(()=>panel.remove());
 closingPanels.set(panel,done);return done;
}
function compareWords(a,b){
 const group=w=>/^[가-힣ㄱ-ㅎ]/.test(w)?0:/^\d/.test(w)?2:1;
 return group(a)-group(b)||a.localeCompare(b,'ko');
}
// Keep range endpoints and Korean phrases together in narrow columns.
const wordBreaks = new Map([
  ['광주민주화운동', '광주'], ['건국준비위원회', '건국준비'],
  ['통일주체국민회의', '통일주체'], ['한미상호방위조약', '한미상호'],
  ['국민정신총동원', '국민정신'], ['미소공동위원회', '미소공동'],
  ['사회적거리두기', '사회적'], ['청계천피복노조', '청계천'],
  ['한일국교정상화', '한일국교'], ['미니스커트단속', '미니스커트'],
  ['경제개발5개년계획', '경제개발'], ['경제개발 5개년 계획', '경제개발 '],
  ['근면·자조·협동', '근면·자조·'], ['에로·그로·넌센스', '에로·그로·'],
  ['3·15부정선거', '3·15'], ['야간통행금지 해제', '야간통행금지 ']
]);

function appendEraPart(cell, text) {
  const parts = text.split(/( (?:초|중반|후반|말))(?=-|$)/);
  parts.forEach((part, index) => {
    if (index % 2 === 0) {
      cell.append(part);
    } else {
      const qualifier = document.createElement('span');
      qualifier.className = 'era-qualifier';
      qualifier.textContent = part;
      cell.append(qualifier);
    }
  });
}

function setCellText(cell, value, column) {
  let prefix = '';
  if (column === 0) {
    prefix = (wordBreaks.get(value) || '').replace(/\s+/g, '');
    value = value.replace(/\s+/g, '');
  }
  if (column === 1) prefix = value.slice(0, value.indexOf('-') + 1);
  if (column === 2 && value === '유행어/기술/인터넷') prefix = '유행어/';
  if (!prefix) {
    if (column === 1) appendEraPart(cell, value);
    else cell.textContent = value;
    return;
  }
  for (const text of [prefix, value.slice(prefix.length)]) {
    const phrase = document.createElement('span');
    phrase.className = 'phrase';
    if (column === 1) appendEraPart(phrase, text);
    else phrase.textContent = text;
    cell.append(phrase);
  }
}

function render(){detailRequest++;refreshMobileFilters();
const q=state.query.toLocaleLowerCase();const result=WORDS.filter(w=>(!state.initial||first(w.word)===state.initial)&&matchingEra(w,state.era)&&(!state.category||w.category===state.category)&&(!q||[w.word,w.meaning,w.era,w.category].some(v=>v.toLocaleLowerCase().includes(q)))).sort((a,b)=>(state.sort==='id'?a.id-b.id:state.sort==='word'?a.id-b.id:String(a[state.sort]).localeCompare(String(b[state.sort]),'ko'))*(state.ascending?1:-1));$('#rows').replaceChildren();const frag=document.createDocumentFragment();result.forEach(w=>{const row=document.createElement('button');row.type='button';row.className='row';row.classList.toggle('is-current',w.status==='존속');[w.word,formatEra(w.era),w.category,String(w.id).padStart(3,'0')].forEach((v,i)=>{const cell=document.createElement('span');setCellText(cell,v,i);if(i===0)cell.className='word';row.append(cell)});row.setAttribute('aria-expanded','false');row.onclick=async()=>{const request=++detailRequest;const existing=row.nextElementSibling;const collapse=existing?.classList.contains('inline-detail')&&row.getAttribute('aria-expanded')==='true';await Promise.all([...document.querySelectorAll('.inline-detail')].map(closeDetail));if(request!==detailRequest||!row.isConnected||collapse)return;const panel=document.createElement('div');panel.className='inline-detail';panel.classList.toggle('is-current',w.status==='존속');const rich=window.DETAILS?.[w.word];const meaning=document.createElement('div');meaning.className='inline-meaning';const status=document.createElement('p');status.className='status';status.setAttribute('role','img');status.setAttribute('aria-label',w.status+'단어.');status.title=w.status+'단어.';meaning.append(status);const definition=document.createElement('p');definition.textContent=w.meaning;meaning.append(definition);panel.append(meaning);if(rich){rich.images.forEach((src,i)=>{const figure=document.createElement('figure');figure.className='inline-photo photo-'+i;figure.dataset.marker='*'.repeat(i+1);const img=document.createElement('img');img.loading='lazy';img.decoding='async';img.src=src;img.alt=rich.captions[i];if(rich.imageFit==='contain'){img.style.objectFit='contain';img.style.objectPosition='left top';const alignMarker=()=>{if(img.naturalWidth&&img.naturalHeight)figure.style.setProperty('--photo-visible-width',Math.min(344,219*img.naturalWidth/img.naturalHeight)+'px')};img.addEventListener('load',alignMarker);if(img.complete)alignMarker()}img.addEventListener('error',()=>{const broken=document.createElement('span');broken.textContent='사진을 불러오지 못했습니다.';broken.style.cssText='font-size:12px;display:block;padding:12px;line-height:1.6';const s=rich.sources?.[i];if(s){const a=document.createElement('a');a.href=s;a.textContent='원본 출처 열기';a.target='_blank';a.rel='noopener noreferrer';a.style.cssText='display:block;color:#234d97';broken.append(a)}img.replaceWith(broken)});figure.append(img);if(rich.photoDescriptions?.[i]){const explanation=document.createElement('p');explanation.className='photo-description';explanation.textContent=rich.photoDescriptions[i];figure.append(explanation)}panel.append(figure)});const note=document.createElement('p');note.className='inline-note';note.textContent=rich.note||'';if(!rich.photoDescriptions?.length){panel.append(note)}const captions=document.createElement('div');captions.className='inline-captions';rich.captions.forEach((text,i)=>{const p=document.createElement('p');const marker=document.createElement('span');marker.className='caption-marker';marker.textContent='('+('*'.repeat(i+1))+')';if(rich.sources?.[i]){const a=document.createElement('a');a.href=rich.sources[i];a.target='_blank';a.rel='noopener noreferrer';a.textContent=text;a.style.color='inherit';a.style.textDecoration='none';p.append(marker,a)}else{p.append(marker,document.createTextNode(text))}captions.append(p)});panel.append(captions)}row.after(panel);row.setAttribute('aria-expanded','true');revealRow(row);fadeDetail(panel,true)};frag.append(row)});$('#rows').append(frag);$('#empty').hidden=result.length>0;document.querySelectorAll('aside button[data-key]').forEach(b=>{const on=state[b.dataset.key]===b.dataset.value;b.classList.toggle('active',on);b.setAttribute('aria-pressed',on)})}
document.querySelectorAll('[data-sort]').forEach(b=>b.onclick=()=>{if(state.sort===b.dataset.sort)state.ascending=!state.ascending;else{state.sort=b.dataset.sort;state.ascending=true}render()});

$('#reset-order').onclick=()=>{Object.assign(state,{initial:'',era:'',category:'',query:'',sort:'word',ascending:true});render()};


const mobileFilters = document.createElement('div');
mobileFilters.className = 'mobile-filters';
for (const section of document.querySelectorAll('aside section')) {
  const field = document.createElement('label');
  const select = document.createElement('select');
  const title = section.querySelector('h2').textContent;
  const display = document.createElement('span');
  display.setAttribute('aria-hidden', 'true');
  select.setAttribute('aria-label', title);
  select.add(new Option(title, ''));
  for (const option of section.querySelectorAll('button')) {
    select.dataset.key = option.dataset.key;
    select.add(new Option(option.textContent, option.dataset.value));
  }
  select.onchange = () => {
    state[select.dataset.key] = select.value;
    render();
  };
  field.append(display, select);
  mobileFilters.append(field);
}
$('aside').append(mobileFilters);

function refreshMobileFilters() {
  for (const select of mobileFilters.querySelectorAll('select')) {
    select.value = state[select.dataset.key];
    select.previousElementSibling.textContent = select.selectedOptions[0].textContent;
  }
}

const mobileView = matchMedia('(max-width: 1024px)');
function revealRow(row) {
  if (!mobileView.matches) return;
  const bounds = row.getBoundingClientRect();
  if (bounds.top < $('.table-head').offsetHeight || bounds.bottom > innerHeight - 100) {
    row.scrollIntoView({block: 'start'});
  }
}
render();
