const $=selector=>document.querySelector(selector);
const $$=selector=>[...document.querySelectorAll(selector)];

const defaults={
  stdCode:$('#stdCode').value,
  targetCode:$('#targetCode').value,
  valiCode:$('#valiCode').value,
  spjCode:$('#spjCode').value,
  hackInput:$('#hackInput').value,
  timeLimit:'1000',
  memoryLimit:'256',
  stackLimit:'64',
  cppStandard:'C++17',
  spjToggle:false,
  scenario:'success'
};

const verdicts={
  invalid:{
    icon:'!',code:'INVALID DATA · VALI -1',title:'Hack 数据错误',
    description:'Validator 返回 -1；这组数据不满足题目或任一子任务的要求。',
    vali:'-1',std:'未运行',target:'未运行',outA:'—',outB:'Validator 已拒绝输入',
    log:'Validator 返回 -1，评测在运行程序前终止。'
  },
  failed:{
    icon:'=',code:'NOT HACKED · AC',title:'Hack 失败',
    description:'STD 与目标程序输出相同，当前数据无法 Hack 掉目标程序。',
    vali:'3',std:'12 ms · 2.1 MB',target:'11 ms · 2.0 MB',outA:'1000000000000000000',outB:'1000000000000000000',
    log:'默认比较器确认两份输出逐行相同。'
  },
  success:{
    icon:'✓',code:'HACKED · WA',title:'Hack 成功',
    description:'目标程序与 STD 输出不同，这组数据可以 Hack 掉目标程序。',
    vali:'3',std:'12 ms · 2.1 MB',target:'10 ms · 2.0 MB',outA:'1000000000000000000',outB:'-1486618624',
    log:'第 1 行输出不同，判定目标程序答案错误。'
  },
  error:{
    icon:'×',code:'JUDGE ERROR · STD RE',title:'Hack 异常',
    description:'STD 出现 RE，无法确认正确答案；请先检查 STD 或资源限制。',
    vali:'3',std:'RE · 3 ms',target:'未比较',outA:'std::bad_alloc',outB:'—',
    log:'STD 运行异常，已中止本次 Hack 判定。'
  }
};

let currentState='success';
let running=false;
let saveTimer=0;

function lineCount(id){
  const area=$('#'+id);
  const label=$('#'+id.replace('Code','Count'));
  if(label) label.textContent=`${area.value.split('\n').length} 行 · ${area.value.length} 字符`;
}

function byteSize(text){
  const bytes=new Blob([text]).size;
  if(bytes<1024) return `${bytes} B`;
  return `${(bytes/1024).toFixed(1)} KB`;
}

function setState(state,announce=true){
  currentState=state;
  const data=verdicts[state];
  const panel=$('#resultPanel');
  panel.dataset.state=state;
  $('#verdictIcon').textContent=data.icon;
  $('#verdictCode').textContent=data.code;
  $('#verdictTitle').textContent=data.title;
  $('#verdictDescription').textContent=data.description;
  $('#validatorReturn').textContent=data.vali;
  $('#stdMetric').textContent=data.std;
  $('#targetMetric').textContent=data.target;
  $('#stdOutput').textContent=data.outA;
  $('#targetOutput').textContent=data.outB;
  $$('.scenario-bar button').forEach(btn=>btn.classList.toggle('active',btn.dataset.state===state));
  if(announce){
    $('#judgeLog').innerHTML=`<div><time>00:00.000</time><span class="log-ok">●</span><p>等待运行；当前展示“${data.title}”预览。</p></div>`;
  }
  scheduleSave();
}

function updateSpj(){
  const enabled=$('#spjToggle').checked;
  $('#spjLabel').textContent=enabled?'已启用':'未启用';
  $('#defaultCompare').classList.toggle('hidden',enabled);
  $('#spjCode').classList.toggle('hidden',!enabled);
  $('#spjFoot').textContent=enabled?'使用自定义 SPJ':'默认比较器已就绪';
  scheduleSave();
}

function collect(){
  return{
    stdCode:$('#stdCode').value,targetCode:$('#targetCode').value,valiCode:$('#valiCode').value,
    spjCode:$('#spjCode').value,hackInput:$('#hackInput').value,timeLimit:$('#timeLimit').value,
    memoryLimit:$('#memoryLimit').value,stackLimit:$('#stackLimit').value,cppStandard:$('#cppStandard').value,
    spjToggle:$('#spjToggle').checked,scenario:currentState
  };
}

function scheduleSave(){
  clearTimeout(saveTimer);
  $('#saveState').textContent='正在保存…';
  saveTimer=setTimeout(()=>{
    try{localStorage.setItem('vali-hack-lab',JSON.stringify(collect()));}catch(error){}
    $('#saveState').textContent='已在本机自动保存';
  },220);
}

function restore(){
  let state={};
  try{state=JSON.parse(localStorage.getItem('vali-hack-lab')||'{}');}catch(error){}
  const merged={...defaults,...state};
  ['stdCode','targetCode','valiCode','spjCode','hackInput','timeLimit','memoryLimit','stackLimit'].forEach(id=>{$('#'+id).value=merged[id]});
  $('#cppStandard').value=merged.cppStandard;
  $('#spjToggle').checked=Boolean(merged.spjToggle);
  updateSpj();
  setState(merged.scenario in verdicts?merged.scenario:'success');
}

function logLine(time,text,type='work'){
  return `<div><time>${time}</time><span class="log-${type}">●</span><p>${text}</p></div>`;
}

async function runHack(){
  if(running) return;
  running=true;
  const btn=$('#runBtn');
  btn.disabled=true;
  btn.querySelector('.play').textContent='◌';
  btn.querySelector('span:nth-child(2)').textContent='运行中';
  $('#judgeLog').innerHTML=logLine('00:00.000','正在编译 STD 与目标程序…');
  await wait(280);
  $('#judgeLog').innerHTML+=logLine('00:00.281','编译完成，开始执行 Validator。','ok');
  await wait(260);
  const steps={
    invalid:'Validator 返回 -1，输入数据被拒绝。',
    failed:'Validator 返回 3，正在受限环境中运行程序。',
    success:'Validator 返回 3，正在比较两份程序输出。',
    error:'Validator 返回 3，STD 执行时发生运行错误。'
  };
  $('#judgeLog').innerHTML+=logLine('00:00.542',steps[currentState],currentState==='error'?'error':'work');
  await wait(320);
  setState(currentState,false);
  const data=verdicts[currentState];
  $('#judgeLog').innerHTML+=logLine('00:00.864',data.log,currentState==='error'?'error':'ok');
  $('#resultTime').textContent='刚刚';
  btn.disabled=false;
  btn.querySelector('.play').textContent='▶';
  btn.querySelector('span:nth-child(2)').textContent='运行 Hack';
  running=false;
}

function wait(ms){return new Promise(resolve=>setTimeout(resolve,ms))}

async function loadFile(file){
  if(!file) return;
  const text=await file.text();
  $('#hackInput').value=text;
  $('#fileName').textContent=file.name;
  $('#inputSize').textContent=byteSize(text);
  scheduleSave();
}

restore();
['stdCode','targetCode','valiCode','spjCode'].forEach(id=>{lineCount(id);$('#'+id).addEventListener('input',()=>{lineCount(id);scheduleSave()})});
$('#inputSize').textContent=byteSize($('#hackInput').value);
$('#hackInput').addEventListener('input',event=>{$('#inputSize').textContent=byteSize(event.target.value);scheduleSave()});
['timeLimit','memoryLimit','stackLimit','cppStandard'].forEach(id=>$('#'+id).addEventListener('change',scheduleSave));
$('#spjToggle').addEventListener('change',updateSpj);
$$('.scenario-bar button').forEach(btn=>btn.addEventListener('click',()=>setState(btn.dataset.state)));
$('#runBtn').addEventListener('click',runHack);
document.addEventListener('keydown',event=>{if(event.ctrlKey&&event.key==='Enter'){event.preventDefault();runHack()}});
$('#guideBtn').addEventListener('click',()=>$('#guideDialog').showModal());
$('#sampleBtn').addEventListener('click',()=>{$('#hackInput').value='1000000000';$('#fileName').textContent='sample.in';$('#inputSize').textContent=byteSize($('#hackInput').value);scheduleSave()});
$('#clearInputBtn').addEventListener('click',()=>{$('#hackInput').value='';$('#fileName').textContent='拖入 .in 文件';$('#inputSize').textContent='0 B';scheduleSave()});
$('#resetLimitsBtn').addEventListener('click',()=>{['timeLimit','memoryLimit','stackLimit'].forEach(id=>$('#'+id).value=defaults[id]);$('#cppStandard').value=defaults.cppStandard;scheduleSave()});
$$('.reset-code').forEach(btn=>btn.addEventListener('click',()=>{const id=btn.dataset.target;$('#'+id).value=defaults[id];lineCount(id);scheduleSave()}));

const fileInput=$('#fileInput');
const dropzone=$('#dropzone');
fileInput.addEventListener('change',()=>loadFile(fileInput.files[0]));
['dragenter','dragover'].forEach(type=>dropzone.addEventListener(type,event=>{event.preventDefault();dropzone.classList.add('dragging')}));
['dragleave','drop'].forEach(type=>dropzone.addEventListener(type,event=>{event.preventDefault();dropzone.classList.remove('dragging')}));
dropzone.addEventListener('drop',event=>loadFile(event.dataTransfer.files[0]));
