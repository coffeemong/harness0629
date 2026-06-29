const form = document.getElementById('alarmForm');
const datetimeInput = document.getElementById('datetime');
const titleInput = document.getElementById('title');
const descInput = document.getElementById('description');
const alarmsList = document.getElementById('alarmsList');
const clearAllBtn = document.getElementById('clearAll');

let alarms = [];
const timers = new Map();
const MAX_ALARMS = 10;
const MAX_TITLE_LENGTH = 50;
const MAX_DESC_LENGTH = 200;
const MIN_LEAD_TIME_MS = 60 * 1000;

function saveAlarms(){
  localStorage.setItem('alarms', JSON.stringify(alarms));
}

function loadAlarms(){
  const raw = localStorage.getItem('alarms');
  if(raw) alarms = JSON.parse(raw);
  else alarms = [];
}

function render(){
  alarmsList.innerHTML = '';
  if(alarms.length===0){
    alarmsList.innerHTML = '<li>등록된 알람이 없습니다.</li>';
    return;
  }
  alarms.sort((a,b)=>new Date(a.datetime)-new Date(b.datetime));
  for(const a of alarms){
    const li = document.createElement('li');
    li.className = 'alarm'+(a.fired? ' fired':'');
    const meta = document.createElement('div'); meta.className='meta';
    const time = document.createElement('strong'); time.textContent = new Date(a.datetime).toLocaleString();
    const t = document.createElement('div'); t.textContent = a.title;
    const s = document.createElement('small'); s.textContent = a.description || '';
    meta.appendChild(time); meta.appendChild(t); meta.appendChild(s);
    const controls = document.createElement('div'); controls.className='controls';
    const edit = document.createElement('button'); edit.textContent='편집';
    edit.onclick = ()=> editAlarm(a.id);
    const del = document.createElement('button'); del.textContent='삭제';
    del.onclick = ()=> deleteAlarm(a.id);
    controls.appendChild(edit); controls.appendChild(del);
    li.appendChild(meta); li.appendChild(controls);
    alarmsList.appendChild(li);
  }
}

function scheduleAlarm(a){
  const when = new Date(a.datetime).getTime();
  const now = Date.now();
  const diff = when - now;
  if(diff<=0) return;
  if(timers.has(a.id)) clearTimeout(timers.get(a.id));
  const id = setTimeout(()=>{
    triggerAlarm(a);
  }, diff);
  timers.set(a.id, id);
}

function scheduleAll(){
  for(const a of alarms){
    scheduleAlarm(a);
  }
}

function triggerAlarm(a){
  notify(a.title || '알람', a.description || '알람 시간이 되었습니다.');
  playBeep();
  a.fired = true;
  saveAlarms();
  render();
}

function notify(title, body){
  if(window.Notification && Notification.permission === 'granted'){
    new Notification(title, {body});
  } else if(window.Notification && Notification.permission !== 'denied'){
    Notification.requestPermission().then(p=>{ if(p==='granted') new Notification(title,{body}); });
  } else {
    alert(title+'\n'+body);
  }
}

function playBeep(){
  try{
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = 880;
    g.gain.value = 0.2;
    o.connect(g); g.connect(ctx.destination);
    o.start();
    setTimeout(()=>{ o.stop(); ctx.close(); }, 1000);
  }catch(e){ }
}

function addAlarm(datetime, title, description){
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2,6);
  const a = {id, datetime, title, description, fired:false};
  alarms.push(a);
  saveAlarms();
  scheduleAlarm(a);
  render();
}

function deleteAlarm(id){
  const idx = alarms.findIndex(x=>x.id===id);
  if(idx===-1) return;
  if(timers.has(id)) { clearTimeout(timers.get(id)); timers.delete(id); }
  alarms.splice(idx,1);
  saveAlarms();
  render();
}

function editAlarm(id){
  const a = alarms.find(x=>x.id===id);
  if(!a) return;
  datetimeInput.value = a.datetime;
  titleInput.value = a.title;
  descInput.value = a.description;
  deleteAlarm(id);
}

function validateAlarmInput(dt, title, desc){
  if(!dt || !title) return '시간과 제목을 입력하세요.';
  if(title.length > MAX_TITLE_LENGTH) return `제목은 ${MAX_TITLE_LENGTH}자 이내로 입력하세요.`;
  if(desc.length > MAX_DESC_LENGTH) return `상세설명은 ${MAX_DESC_LENGTH}자 이내로 입력하세요.`;
  if(alarms.length >= MAX_ALARMS) return `최대 ${MAX_ALARMS}개 알람까지만 등록할 수 있습니다.`;
  return null;
}

form.addEventListener('submit', e=>{
  e.preventDefault();
  const dt = datetimeInput.value;
  const title = titleInput.value.trim();
  const desc = descInput.value.trim();
  const validationError = validateAlarmInput(dt, title, desc);
  if(validationError) return alert(validationError);

  const when = new Date(dt).getTime();
  const now = Date.now();
  if(when <= now) return alert('미래의 시간을 선택하세요.');
  const diff = when - now;
  if(diff < MIN_LEAD_TIME_MS){
    if(!confirm('알람 시간이 1분 이내입니다. 계속 등록하시겠습니까?')) return;
  }

  addAlarm(dt, title, desc);
  form.reset();
});

clearAllBtn.addEventListener('click', ()=>{
  if(!confirm('모든 알람을 삭제하시겠습니까?')) return;
  for(const t of timers.values()) clearTimeout(t);
  timers.clear();
  alarms = [];
  saveAlarms();
  render();
});

loadAlarms();
render();
scheduleAll();
if(window.Notification && Notification.permission !== 'granted') Notification.requestPermission();


