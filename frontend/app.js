"use strict";
const $ = (s, el=document) => el.querySelector(s);
const app = $("#app");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const today = () => new Date().toISOString().slice(0,10);

const store = {
  load(){ try{ return JSON.parse(localStorage.getItem("toeicSprint.v1")) || {}; }catch{ return {}; } },
  save(){ localStorage.setItem("toeicSprint.v1", JSON.stringify(S)); }
};
let S = Object.assign({attempts:[],vocab:{},basket:[],customVocab:[],streak:{last:"",count:0},
  goal:{score:650,date:"",mins:60,newPerDay:20},partLog:[],dictBest:{},audit:[],examDraft:null}, store.load());
function persist(){ store.save(); renderStreak(); }
function touchStreak(){
  const t = today();
  if (S.streak.last === t) return;
  const y = new Date(Date.now()-864e5).toISOString().slice(0,10);
  S.streak.count = S.streak.last === y ? S.streak.count+1 : 1;
  S.streak.last = t; persist();
}
function renderStreak(){ $("#streakPill").textContent = "🔥 " + (S.streak.count||0); }
let toastTimer;
function toast(msg){ const t=$("#toast"); t.textContent=msg; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>t.classList.remove("show"),2600); }

function speak(text, rate=0.95){
  if(!("speechSynthesis" in window)){ toast("Trình duyệt không hỗ trợ đọc TTS."); return; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang="en-US"; u.rate=rate;
  const v = speechSynthesis.getVoices().find(v=>v.lang && v.lang.startsWith("en"));
  if(v) u.voice=v;
  speechSynthesis.speak(u);
}
function speakQuestion(q){
  if(q.part===1) speak(q.choices.map((c,i)=>"ABCD"[i]+". "+c).join(" "));
  else speak(q.script || q.prompt);
}
const scale = (correct,total)=> total? Math.max(5,Math.min(495,Math.round((5+correct/total*490)/5)*5)) : 5;
const partName = p => ({1:"Part 1 · Mô tả tranh",2:"Part 2 · Hỏi – đáp",3:"Part 3 · Hội thoại",
  4:"Part 4 · Bài nói ngắn",5:"Part 5 · Hoàn thành câu",6:"Part 6 · Hoàn thành đoạn",
  7:"Part 7 · Đọc hiểu"}[p]);
const allVocab = () => VOCAB.concat(S.customVocab||[]);
function partAccuracy(){
  const acc={};
  for(const a of S.attempts) for(const [p,v] of Object.entries(a.byPart||{})){
    acc[p]=acc[p]||{c:0,t:0}; acc[p].c+=v.c; acc[p].t+=v.t;
  }
  for(const e of S.partLog){ acc[e.part]=acc[e.part]||{c:0,t:0}; acc[e.part].t++; if(e.ok)acc[e.part].c++; }
  return acc;
}
function recentPartRate(p){
  const log=S.partLog.filter(e=>e.part===p).slice(-30);
  if(log.length<5) return null;
  return {n:log.length, rate:log.filter(e=>e.ok).length/log.length};
}

let view="home";
function nav(v, arg){
  view=v; speechSynthesis?.cancel?.();
  document.querySelectorAll("[data-nav]").forEach(b=>b.classList.toggle("active",b.dataset.nav===v));
  ({home:viewHome,tests:viewTests,practice:()=>viewPractice(arg),vocab:viewVocab,
    dictation:viewDictation,speaking:viewSpeaking,dashboard:viewDashboard,blog:()=>viewBlog(arg),
    admin:viewAdmin}[v]||viewHome)();
  window.scrollTo({top:0});
}
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-nav]"); if(b) nav(b.dataset.nav);
});

function viewHome(){
  const acc=partAccuracy();
  const last=S.attempts[S.attempts.length-1];
  const due=allVocab().filter(v=>{const st=S.vocab[v[0]];return st&&st.due<=today();}).length;
  app.innerHTML=`
  <section class="hero">
    <span class="chip">Miễn phí luyện tập · Điểm ước lượng thang 990</span>
    <h1>Từ 300 lên <span class="accent">650 TOEIC</span>, học mỗi ngày một ít mà chắc.</h1>
    <p>Thi thử đủ 7 Part có chữa từng câu, luyện Part yếu, giỏ từ vựng ôn theo lịch SRS,
       nghe chép chính tả và luyện Nói/Viết có chấm mô phỏng. Tiến độ tự lưu trên máy của bạn.</p>
    <div class="row">
      <button class="btn amber" data-nav="tests">Làm đề thi thử</button>
      <button class="btn ghost" style="color:#fff;border-color:#fff" data-nav="dashboard">Xem lộ trình của tôi</button>
    </div>
  </section>
  <div class="grid cols-4" style="margin-top:1rem">
    <div class="card"><div class="stat-num">${last?last.total:"—"}</div><div class="muted">Điểm ước lượng gần nhất /990</div></div>
    <div class="card"><div class="stat-num">${S.streak.count||0} ngày</div><div class="muted">Chuỗi ngày học</div></div>
    <div class="card"><div class="stat-num">${due}</div><div class="muted">Từ đến hạn ôn hôm nay</div></div>
    <div class="card"><div class="stat-num">${S.attempts.length}</div><div class="muted">Lần làm đề đã lưu</div></div>
  </div>
  <h2 style="margin-top:1.6rem">Vòng học lõi</h2>
  <div class="grid cols-3">
    ${[["1 · Thi thử","Chọn bộ đề, làm theo chế độ Full/Nghe/Đọc/Part, nhận điểm 990 ước lượng và Part yếu nhất.","tests"],
       ["2 · Chữa câu","Xem dịch + giải thích từng câu, thêm từ lạ vào giỏ từ.","tests"],
       ["3 · Luyện Part yếu","Luyện đúng Part đang yếu, mốc qua khi 30 câu gần nhất đúng ≥67%.","practice"],
       ["4 · Ôn SRS hằng ngày","20 từ mới/ngày mặc định, ôn đúng lịch, học hai chiều Anh–Việt.","vocab"],
       ["5 · Nghe chép","Nghe TTS, gõ lại, chấm từng chữ, chỉnh tốc độ và mức ẩn chữ.","dictation"],
       ["6 · Nói & Viết","Speaking Part 1–5, Writing Part 1–3, chấm mô phỏng theo rubric.","speaking"]]
      .map(([t,d,v])=>`<div class="card"><h3>${t}</h3><p class="muted">${d}</p><button class="btn ghost" data-nav="${v}">Vào học</button></div>`).join("")}
  </div>
  <h2 style="margin-top:1.6rem">Độ chính xác theo Part</h2>
  <div class="card">${[1,2,3,4,5,6,7].map(p=>{const a=acc[p];const pct=a&&a.t?Math.round(a.c/a.t*100):0;
    return `<div class="row"><span style="min-width:190px">${partName(p)}</span>
      <span class="progress" style="flex:1"><i style="width:${pct}%"></i></span>
      <strong>${a&&a.t?pct+"% ("+a.c+"/"+a.t+")":"chưa có dữ liệu"}</strong></div>`;}).join("")}
  </div>
  <div class="card" style="margin-top:1rem"><span class="chip teal">Gói học</span>
    <p><strong>Free</strong>: toàn bộ đề mini, luyện Part, SRS, nghe chép trong bản này.
    <strong>PRO (mô phỏng hiển thị)</strong>: ngân hàng đề lớn, AI chấm thật, credits — chưa mở bán, không thu tiền.</p></div>`;
}

/* ---------- Thi thử ---------- */
function viewTests(){
  app.innerHTML=`<h1>Thi thử TOEIC</h1>
  <p class="muted">Đề rút gọn đủ 7 Part (bản đầy đủ ngoài đời: 200 câu/120 phút — Nghe ~45, Đọc 75).
  Điểm quy đổi thang 990 là <strong>ước lượng</strong> theo tỷ lệ đúng.</p>
  <div class="grid cols-2">${TESTS.map(t=>{
    const done=S.attempts.filter(a=>a.testId===t.id);
    const best=done.length?Math.max(...done.map(a=>a.total)):null;
    return `<div class="card"><span class="chip">${esc(t.set)}</span><h3>${esc(t.title)}</h3>
    <p class="muted">${esc(t.desc)}</p>
    <p>${t.questions.length} câu · ${t.minutes} phút (Full) ${best?`· Điểm tốt nhất: <strong>${best}/990</strong>`:""}</p>
    <button class="btn" onclick="testIntro('${t.id}')">Xem giới thiệu đề</button></div>`;}).join("")}
  </div>`;
}
window.testIntro=function(id){
  const t=TESTS.find(x=>x.id===id);
  app.innerHTML=`<button class="linklike" data-nav="tests">← Danh sách đề</button>
  <h1>${esc(t.title)}</h1><p class="muted">${esc(t.set)} · ${esc(t.desc)}</p>
  <div class="card"><h3>Cấu trúc đề mini</h3>
  <table><tr><th>Phần</th><th>Part</th><th>Số câu</th></tr>
  ${[1,2,3,4,5,6,7].map(p=>`<tr><td>${p<=4?"Listening":"Reading"}</td><td>${partName(p)}</td>
    <td>${t.questions.filter(q=>q.part===p).length}</td></tr>`).join("")}</table>
  <p class="small muted">Part nghe dùng giọng đọc TTS của trình duyệt, không hiện script khi làm bài.
  Bài làm tự lưu, rời trang quay lại vẫn khôi phục được.</p></div>
  <div class="card" style="margin-top:1rem"><h3>Chọn chế độ làm bài</h3>
    <label>Chế độ
      <select id="modeSel">
        <option value="full">Full — Nghe + Đọc, có đồng hồ</option>
        <option value="listening">Riêng Listening (Part 1–4)</option>
        <option value="reading">Riêng Reading (Part 5–7)</option>
        <option value="practice">Luyện tập — xem đáp án/giải thích ngay</option>
        ${[1,2,3,4,5,6,7].map(p=>`<option value="part-${p}">Chỉ ${partName(p)}</option>`).join("")}
      </select></label>
    <p></p><button class="btn amber" onclick="startExam('${t.id}')">Bắt đầu làm bài</button>
  </div>`;
};
let exam=null;
window.startExam=function(id){
  const t=TESTS.find(x=>x.id===id);
  const mode=$("#modeSel")?.value||"full";
  let qs=t.questions.slice();
  if(mode==="listening") qs=qs.filter(q=>q.part<=4);
  if(mode==="reading") qs=qs.filter(q=>q.part>=5);
  if(mode.startsWith("part-")) qs=qs.filter(q=>q.part===+mode.slice(5));
  const draft=S.examDraft;
  if(draft&&draft.testId===id&&draft.mode===mode&&draft.answers.some(a=>a!=null)
     &&confirm("Bạn có bài đang làm dở của đề/chế độ này. Khôi phục bài dở? (Cancel = làm mới)")){
    exam={test:t,mode,qs,answers:draft.answers,flags:draft.flags||{},idx:draft.idx||0,
      remain:draft.remain,started:Date.now(),revealed:{}};
  }else{
    const minutes=mode==="full"?t.minutes:Math.max(5,Math.round(t.minutes*qs.length/t.questions.length));
    exam={test:t,mode,qs,answers:Array(qs.length).fill(null),flags:{},idx:0,
      remain:minutes*60,started:Date.now(),revealed:{}};
  }
  touchStreak(); renderExam(); startTimer();
};
let timerId=null;
function startTimer(){
  clearInterval(timerId);
  if(exam.mode==="practice") return;
  timerId=setInterval(()=>{
    exam.remain--; saveDraft();
    const el=$("#timer"); if(el){el.textContent=fmtTime(exam.remain);
      el.classList.toggle("low",exam.remain<120);}
    if(exam.remain<=0){clearInterval(timerId);toast("Hết giờ — tự nộp bài.");submitExam(true);}
  },1000);
}
const fmtTime=s=>`${String(Math.floor(Math.max(0,s)/60)).padStart(2,"0")}:${String(Math.max(0,s)%60).padStart(2,"0")}`;
function saveDraft(){ if(!exam)return;
  S.examDraft={testId:exam.test.id,mode:exam.mode,answers:exam.answers,flags:exam.flags,
    idx:exam.idx,remain:exam.remain}; store.save(); }
function renderExam(){
  const q=exam.qs[exam.idx], i=exam.idx;
  const answered=exam.answers.filter(a=>a!=null).length;
  const revealed=exam.mode==="practice"&&exam.revealed[i];
  app.innerHTML=`
  <div class="row"><h2 style="margin:0">${esc(exam.test.title)}</h2><span class="chip">${esc(exam.mode)}</span>
    <span class="spacer"></span><span class="timer" id="timer">${exam.mode==="practice"?"Luyện tập":fmtTime(exam.remain)}</span></div>
  <p class="muted">Câu ${i+1}/${exam.qs.length} · Đã trả lời ${answered} · ${partName(q.part)}</p>
  <div class="exam-layout">
   <div class="card">
    ${q.part<=4?`<div class="row"><button class="btn" onclick="speakQuestion(exam.qs[exam.idx])">▶ Nghe câu hỏi</button>
      <span class="small muted">Script ẩn khi làm bài nghe.</span></div><p></p>`:""}
    ${q.part>=6?`<div class="passage">${esc(q.prompt)}</div>`:`<h3>${esc(q.prompt)}</h3>`}
    ${q.choices.map((c,ci)=>{
      let cls="choice"+(exam.answers[i]===ci?" selected":"");
      if(revealed&&ci===q.ans)cls+=" correct";
      if(revealed&&exam.answers[i]===ci&&ci!==q.ans)cls+=" wrong";
      return `<button class="${cls}" onclick="pickAnswer(${ci})">
        <span class="letter">${"ABCD"[ci]}</span><span>${esc(c)}</span></button>`;}).join("")}
    ${revealed?`<div class="explain"><strong>${exam.answers[i]===q.ans?"✓ Đúng":"✗ Chưa đúng"}.</strong>
      ${esc(q.exp)}<br><span class="muted">${esc(q.vi)}</span>
      ${q.script?`<br><span class="small">Transcript: ${esc(q.script)}</span>`:""}</div>`:""}
    <div class="row" style="margin-top:1rem">
      <button class="btn ghost" onclick="goQ(${i-1})" ${i===0?"disabled":""}>← Câu trước</button>
      <button class="btn ghost" onclick="toggleFlag()">${exam.flags[i]?"★ Bỏ đánh dấu":"☆ Đánh dấu"}</button>
      <span class="spacer"></span>
      ${i<exam.qs.length-1?`<button class="btn" onclick="goQ(${i+1})">Câu tiếp →</button>`
        :`<button class="btn amber" onclick="submitExam()">Nộp bài</button>`}
    </div>
    ${i<exam.qs.length-1?`<p><button class="btn amber" onclick="submitExam()">Nộp bài ngay</button></p>`:""}
   </div>
   <div class="card"><h3>Điều hướng câu</h3>
     <div class="qnav">${exam.qs.map((qq,qi)=>`<button class="${exam.answers[qi]!=null?"answered":""} ${exam.flags[qi]?"flagged":""} ${qi===i?"current":""}"
       onclick="goQ(${qi})" title="${partName(qq.part)}">${qi+1}</button>`).join("")}</div>
     <p class="small muted">Ô xanh = đã trả lời · viền vàng = đánh dấu xem lại.</p>
   </div>
  </div>`;
}
window.pickAnswer=function(ci){
  exam.answers[exam.idx]=ci;
  if(exam.mode==="practice") exam.revealed[exam.idx]=true;
  saveDraft(); renderExam();
};
window.goQ=function(i){ if(i<0||i>=exam.qs.length)return; exam.idx=i; saveDraft(); renderExam(); };
window.toggleFlag=function(){ exam.flags[exam.idx]=!exam.flags[exam.idx]; saveDraft(); renderExam(); };
window.submitExam=function(auto){
  if(!exam)return;
  const blank=exam.answers.filter(a=>a==null).length;
  if(!auto&&blank&&!confirm(`Còn ${blank} câu chưa trả lời. Nộp bài luôn?`))return;
  clearInterval(timerId);
  const byPart={}; let lc=0,lt=0,rc=0,rt=0;
  exam.qs.forEach((q,i)=>{
    const ok=exam.answers[i]===q.ans;
    byPart[q.part]=byPart[q.part]||{c:0,t:0}; byPart[q.part].t++; if(ok)byPart[q.part].c++;
    if(q.part<=4){lt++;if(ok)lc++;}else{rt++;if(ok)rc++;}
  });
  const listening=lt?scale(lc,lt):0, reading=rt?scale(rc,rt):0;
  const attempt={testId:exam.test.id,title:exam.test.title,mode:exam.mode,date:new Date().toISOString(),
    listening,reading,total:listening+reading,byPart,lc,lt,rc,rt};
  S.attempts.push(attempt); S.examDraft=null; persist(); touchStreak();
  const qs=exam.qs, answers=exam.answers; exam=null;
  renderResult(attempt,qs,answers);
};
function renderResult(a,qs,answers){
  const weak=Object.entries(a.byPart).map(([p,v])=>({p:+p,rate:v.t?v.c/v.t:1}))
    .sort((x,y)=>x.rate-y.rate)[0];
  app.innerHTML=`<h1>Kết quả: ${a.total}/990 <span class="chip">ước lượng</span></h1>
  <div class="grid cols-3">
    <div class="card"><div class="stat-num">${a.listening||"—"}</div><div class="muted">Listening /495 (${a.lc}/${a.lt} câu)</div></div>
    <div class="card"><div class="stat-num">${a.reading||"—"}</div><div class="muted">Reading /495 (${a.rc}/${a.rt} câu)</div></div>
    <div class="card"><div class="stat-num">${a.total}</div><div class="muted">Tổng ước lượng /990 · Mục tiêu ${S.goal.score}</div>
      <div class="progress"><i style="width:${Math.min(100,a.total/990*100)}%"></i></div></div>
  </div>
  <div class="card" style="margin-top:1rem"><h3>Tỷ lệ đúng từng Part</h3>
  ${Object.entries(a.byPart).map(([p,v])=>`<div class="row"><span style="min-width:190px">${partName(+p)}</span>
    <span class="progress" style="flex:1"><i style="width:${v.t?v.c/v.t*100:0}%"></i></span>
    <strong>${v.c}/${v.t}</strong></div>`).join("")}
  ${weak?`<p>Part yếu nhất: <strong>${partName(weak.p)}</strong></p>
    <button class="btn" onclick="nav('practice',${weak.p})">Luyện ngay Part này</button>`:""}
  <button class="btn ghost" data-nav="vocab">Ôn giỏ từ vựng</button></div>
  <h2 style="margin-top:1.4rem">Chữa từng câu</h2>
  ${qs.map((q,i)=>{const ok=answers[i]===q.ans;
    const words=allVocab().filter(v=>(q.prompt+" "+q.choices.join(" ")+" "+(q.script||""))
      .toLowerCase().includes(v[0])).slice(0,3);
    return `<div class="card" style="margin-bottom:.8rem">
    <span class="chip ${ok?"teal":""}">${ok?"✓ Đúng":"✗ Sai"}</span> <strong>Câu ${i+1} · ${partName(q.part)}</strong>
    ${q.script?`<p class="small muted">Transcript: ${esc(q.script)}</p>`:""}
    <p>${esc(q.prompt)}</p>
    ${q.choices.map((c,ci)=>`<div class="choice ${ci===q.ans?"correct":answers[i]===ci?"wrong":""}" style="cursor:default">
      <span class="letter">${"ABCD"[ci]}</span><span>${esc(c)}${ci===q.ans?" ✓":answers[i]===ci?" ← bạn chọn":""}</span></div>`).join("")}
    <div class="explain">${esc(q.exp)}<br><span class="muted">${esc(q.vi)}</span></div>
    ${words.length?`<p class="small">Từ trong câu: ${words.map(v=>
      `<button class="linklike" onclick="addBasket('${esc(v[0])}')">${esc(v[0])} + giỏ từ</button>`).join(" · ")}</p>`:""}
    </div>`;}).join("")}`;
}
window.addBasket=function(w){
  if(!S.basket.includes(w))S.basket.push(w);
  persist(); toast(`Đã thêm "${w}" vào giỏ từ.`);
};

/* ---------- Luyện Part ---------- */
let practice={part:5,idx:0,picked:null};
function viewPractice(part){
  if(part) practice={part,idx:0,picked:null};
  const qs=PRACTICE[practice.part], q=qs[practice.idx%qs.length];
  const recent=recentPartRate(practice.part);
  app.innerHTML=`<h1>Luyện từng Part</h1>
  <div class="part-grid">${[1,2,3,4,5,6,7].map(p=>{
    const r=recentPartRate(p);
    return `<button class="part-card" onclick="viewPractice(${p})">
      <div class="pnum">Part ${p}</div><div>${partName(p).split("· ")[1]}</div>
      <div class="small muted">${PRACTICE[p].length} câu luyện${r?` · gần nhất ${Math.round(r.rate*100)}%/${r.n} câu`:""}</div>
      ${r&&r.rate>=0.67&&r.n>=30?'<span class="chip teal">Đạt mốc 67%</span>':""}</button>`;}).join("")}
  </div>
  <div class="card" style="margin-top:1rem"><h3>Ngữ pháp theo chủ điểm</h3>
    <div class="row">${GRAMMAR_TOPICS.map(g=>`<button class="btn ghost" title="${esc(g.desc)}"
      onclick="viewPractice(${g.part})">${esc(g.name)}</button>`).join("")}</div>
    <p class="small muted">Part 6 luyện theo loại văn bản (thư/email/thông báo), Part 7 đoạn đơn trong bản mini này.</p></div>
  <div class="card" style="margin-top:1rem">
    <div class="row"><h2 style="margin:0">${partName(practice.part)}</h2><span class="spacer"></span>
    <span class="muted">Câu ${(practice.idx%qs.length)+1}/${qs.length}</span></div>
    ${recent?`<p class="small muted">${recent.n} câu gần nhất đúng ${Math.round(recent.rate*100)}% — mốc qua Part: 30 câu ≥67%.</p>`:""}
    ${q.part<=4?`<p><button class="btn" onclick="speakQuestion(PRACTICE[${practice.part}][${practice.idx%qs.length}])">▶ Nghe</button></p>`:""}
    ${q.part>=6?`<div class="passage">${esc(q.prompt)}</div>`:`<h3>${esc(q.prompt)}</h3>`}
    ${q.choices.map((c,ci)=>{
      let cls="choice";
      if(practice.picked!=null&&ci===q.ans)cls+=" correct";
      if(practice.picked===ci&&ci!==q.ans)cls+=" wrong";
      return `<button class="${cls}" onclick="pickPractice(${ci})"><span class="letter">${"ABCD"[ci]}</span><span>${esc(c)}</span></button>`;}).join("")}
    ${practice.picked!=null?`<div class="explain"><strong>${practice.picked===q.ans?"✓ Đúng":"✗ Chưa đúng"}.</strong>
      ${esc(q.exp)}<br><span class="muted">${esc(q.vi)}</span>
      ${q.script?`<br><span class="small">Transcript: ${esc(q.script)}</span>`:""}</div>
      <p><button class="btn" onclick="nextPractice()">Câu tiếp →</button></p>`:""}
  </div>`;
}
window.viewPractice=viewPractice;
window.pickPractice=function(ci){
  if(practice.picked!=null)return;
  practice.picked=ci;
  const q=PRACTICE[practice.part][practice.idx%PRACTICE[practice.part].length];
  S.partLog.push({part:practice.part,ok:ci===q.ans,date:today()});
  if(S.partLog.length>600)S.partLog=S.partLog.slice(-600);
  persist(); touchStreak(); viewPractice();
};
window.nextPractice=function(){ practice.idx++; practice.picked=null; viewPractice(); };

/* ---------- Từ vựng SRS ---------- */
let vocabState={queue:[],idx:0,flipped:false,dir:"en-vi",topic:"Tất cả"};
function buildVocabQueue(){
  const t=today(), vocab=allVocab();
  const due=vocab.filter(v=>S.vocab[v[0]]&&S.vocab[v[0]].due<=t);
  const fresh=vocab.filter(v=>!S.vocab[v[0]]);
  const basketWords=vocab.filter(v=>S.basket.includes(v[0])&&!due.includes(v));
  vocabState.queue=[...due,...basketWords,...fresh.slice(0,Math.max(0,(S.goal.newPerDay||20)-due.length))];
  vocabState.idx=0; vocabState.flipped=false;
}
function viewVocab(){
  if(!vocabState.queue.length) buildVocabQueue();
  const topics=["Tất cả",...new Set(allVocab().map(v=>v[5]))];
  const learned=Object.keys(S.vocab).length;
  const hard=allVocab().filter(v=>S.vocab[v[0]]&&S.vocab[v[0]].ease<2.2);
  const cur=vocabState.queue[vocabState.idx];
  app.innerHTML=`<h1>Từ vựng & ôn SRS</h1>
  <p class="muted">${allVocab().length} từ · đã học ${learned} · giỏ từ ${S.basket.length} ·
  từ hay quên ${hard.length} · mục tiêu ${S.goal.newPerDay} từ mới/ngày</p>
  <div class="row">
    <label>Chiều học <select id="dirSel" onchange="vocabState.dir=this.value;vocabState.flipped=false;viewVocab()">
      <option value="en-vi" ${vocabState.dir==="en-vi"?"selected":""}>Anh → Việt</option>
      <option value="vi-en" ${vocabState.dir==="vi-en"?"selected":""}>Việt → Anh</option></select></label>
    <label>Chủ đề <select onchange="vocabState.topic=this.value">${topics.map(t=>
      `<option ${vocabState.topic===t?"selected":""}>${esc(t)}</option>`).join("")}</select></label>
    <button class="btn ghost" onclick="buildVocabQueue();viewVocab()">Làm mới hàng đợi ôn</button>
  </div>
  ${cur?`<div class="card flashcard" style="margin-top:1rem" onclick="vocabState.flipped=!vocabState.flipped;viewVocab()" role="button" aria-label="Lật thẻ">
    ${!vocabState.flipped
      ? (vocabState.dir==="en-vi"
          ? `<div><div class="word">${esc(cur[0])}</div><div class="muted">${esc(cur[2])} · ${esc(cur[1])} · ${esc(cur[5])}</div>
             <p><button class="btn ghost" onclick="event.stopPropagation();speak('${esc(cur[0])}')">🔊 Nghe phát âm</button></p>
             <p class="small muted">Chạm thẻ để lật xem nghĩa</p></div>`
          : `<div><div class="word" style="font-size:1.7rem">${esc(cur[3])}</div>
             <p class="small muted">Nhớ từ tiếng Anh rồi chạm thẻ để kiểm tra</p></div>`)
      : `<div><div class="word">${esc(cur[0])}</div><div>${esc(cur[2])} · ${esc(cur[1])}</div>
         <h3>${esc(cur[3])}</h3><p class="muted">${esc(cur[4])}</p></div>`}
  </div>
  <p class="muted">Thẻ ${vocabState.idx+1}/${vocabState.queue.length} — bạn nhớ từ này mức nào?</p>
  <div class="rate-row">
    ${[["Quên","ôn lại mai"],["Khó","1 ngày"],["Tốt","3 ngày"],["Dễ","7 ngày+"]].map(([l,d],i)=>
      `<button class="btn ${i===0?"danger":i===3?"amber":"ghost"}" onclick="rateVocab(${i})">${l}<br><small>${d}</small></button>`).join("")}
  </div>`
  :`<div class="card" style="margin-top:1rem"><h3>🎉 Hết hàng đợi hôm nay</h3>
     <p class="muted">Đã ôn xong các từ đến hạn. Mai quay lại để giữ streak nhé.</p></div>`}
  <h2 style="margin-top:1.6rem">Giỏ từ của bạn</h2>
  <div class="card">${S.basket.length?S.basket.map(w=>{
      const v=allVocab().find(x=>x[0]===w);
      return `<div class="row"><strong>${esc(w)}</strong><span class="muted">${v?esc(v[3]):""}</span>
        <span class="spacer"></span><button class="linklike" onclick="removeBasket('${esc(w)}')">Xóa khỏi giỏ</button></div>`;}).join("")
    :'<p class="muted">Chưa có từ nào. Thêm từ khi chữa đề hoặc từ danh sách dưới đây.</p>'}</div>
  <h2 style="margin-top:1.6rem">Danh sách từ theo chủ đề</h2>
  <div class="card"><table><tr><th>Từ</th><th>Nghĩa</th><th>Chủ đề</th><th></th></tr>
  ${allVocab().filter(v=>vocabState.topic==="Tất cả"||v[5]===vocabState.topic).map(v=>
    `<tr><td><strong>${esc(v[0])}</strong> <span class="muted small">${esc(v[2])}</span></td>
     <td>${esc(v[3])}</td><td>${esc(v[5])}</td>
     <td><button class="linklike" onclick="addBasket('${esc(v[0])}')">+ Giỏ</button></td></tr>`).join("")}
  </table></div>`;
}
window.vocabState=vocabState;
window.rateVocab=function(level){
  const cur=vocabState.queue[vocabState.idx]; if(!cur)return;
  const prev=S.vocab[cur[0]]||{ease:2.5,interval:0};
  const intervals=[1,1,3,Math.max(7,Math.round((prev.interval||3)*prev.ease))];
  const ease=Math.max(1.3,Math.min(2.8,prev.ease+(level-2)*0.15));
  const due=new Date(Date.now()+intervals[level]*864e5).toISOString().slice(0,10);
  S.vocab[cur[0]]={ease,interval:intervals[level],due,state:level===0?"learning":"review"};
  persist(); touchStreak();
  vocabState.idx++; vocabState.flipped=false;
  if(vocabState.idx>=vocabState.queue.length){vocabState.queue=[];toast("Hoàn thành buổi ôn từ vựng!");}
  viewVocab();
};
window.removeBasket=function(w){ S.basket=S.basket.filter(x=>x!==w); persist(); viewVocab(); };

/* ---------- Nghe chép ---------- */
let dict={idx:0,hide:30,rate:0.9,result:null};
function viewDictation(){
  const sentence=DICTATION[dict.idx%DICTATION.length];
  const words=sentence.replace(/[.,!?]/g,"").split(" ");
  const hint=words.map((w,i)=> (i/words.length*100)<dict.hide? "•".repeat(Math.min(w.length,6)) : w).join(" ");
  app.innerHTML=`<h1>Nghe chép chính tả</h1>
  <p class="muted">Câu ${dict.idx%DICTATION.length+1}/${DICTATION.length} · Nghe TTS rồi gõ lại nguyên câu, chấm từng chữ.</p>
  <div class="card">
    <div class="row">
      <button class="btn" onclick="speak(DICTATION[${dict.idx%DICTATION.length}],${dict.rate})">▶ Nghe câu</button>
      <label>Tốc độ <select onchange="dict.rate=+this.value;viewDictation()">
        ${[0.7,0.85,1,1.15].map(r=>`<option value="${r}" ${dict.rate===r?"selected":""}>${r}x</option>`).join("")}</select></label>
      <label>Ẩn chữ <select onchange="dict.hide=+this.value;viewDictation()">
        ${[0,30,50,100].map(h=>`<option value="${h}" ${dict.hide===h?"selected":""}>${h===100?"Cả câu":h+"%"}</option>`).join("")}</select></label>
    </div>
    <p class="passage" style="margin-top:1rem">${esc(hint)}</p>
    <label>Câu bạn nghe được
      <input type="text" id="dictInput" autocomplete="off" placeholder="Gõ lại câu tiếng Anh…"
        onkeydown="if(event.key==='Enter')checkDictation()"></label>
    <p class="row"><button class="btn amber" onclick="checkDictation()">Chấm bài</button>
    <button class="btn ghost" onclick="dict.idx++;dict.result=null;viewDictation()">Câu tiếp →</button></p>
    ${dict.result?`<div class="explain"><strong>Độ chính xác: ${dict.result.pct}%</strong>
      <p>${dict.result.html}</p><p class="muted">Đáp án: ${esc(sentence)}</p></div>`:""}
  </div>`;
}
window.dict=dict;
window.checkDictation=function(){
  const sentence=DICTATION[dict.idx%DICTATION.length];
  const norm=s=>s.toLowerCase().replace(/[^a-z0-9' ]/g,"").split(/\s+/).filter(Boolean);
  const target=norm(sentence), typed=norm($("#dictInput").value);
  let ok=0;
  const html=target.map((w,i)=>{
    const match=typed[i]===w; if(match)ok++;
    return `<span class="${match?"diff-ok":"diff-bad"}">${esc(typed[i]||"___")}</span>`;
  }).join(" ");
  const pct=target.length?Math.round(ok/target.length*100):0;
  dict.result={pct,html};
  const key=String(dict.idx%DICTATION.length);
  S.dictBest[key]=Math.max(S.dictBest[key]||0,pct); persist(); touchStreak();
  viewDictation();
  const input=$("#dictInput"); if(input)input.value=typed.join(" ");
};

/* ---------- Speaking / Writing mock ---------- */
let sw={tab:"speaking",part:1,idx:0,result:null,seconds:0};
let swTimer=null, recorder=null, audioChunks=[], audioUrl=null;
function viewSpeaking(){
  const list=sw.tab==="speaking"?SPEAKING.filter(p=>p.part===sw.part):WRITING.filter(p=>p.part===sw.part);
  const item=list[sw.idx%list.length];
  const maxPart=sw.tab==="speaking"?5:3;
  app.innerHTML=`<h1>Nói & Viết — chấm mô phỏng</h1>
  <p class="muted">Chấm rule-based tại máy (độ dài, đa dạng từ, cấu trúc), <strong>không phải AI thật</strong>
  và không giả vờ nghe hiểu. Speaking có ghi âm/nghe lại nếu trình duyệt hỗ trợ.</p>
  <div class="row">
    <button class="btn ${sw.tab==="speaking"?"":"ghost"}" onclick="sw.tab='speaking';sw.part=1;sw.idx=0;sw.result=null;viewSpeaking()">Speaking</button>
    <button class="btn ${sw.tab==="writing"?"":"ghost"}" onclick="sw.tab='writing';sw.part=1;sw.idx=0;sw.result=null;viewSpeaking()">Writing</button>
    ${Array.from({length:maxPart},(_,i)=>i+1).map(p=>
      `<button class="btn ${sw.part===p?"amber":"ghost"}" onclick="sw.part=${p};sw.idx=0;sw.result=null;viewSpeaking()">Part ${p}</button>`).join("")}
  </div>
  <div class="card" style="margin-top:1rem">
    <span class="chip">${sw.tab==="speaking"?"Speaking":"Writing"} Part ${item.part}</span>
    <h3>${esc(item.prompt)}</h3><p class="muted">💡 ${esc(item.tip)}</p>
    ${sw.tab==="speaking"?`<div class="row">
      <button class="btn ghost" onclick="speak(${JSON.stringify(item.prompt.replace(/^Read aloud: /,"").replace(/'/g,""))})">🔊 Nghe đề mẫu</button>
      <button class="btn ghost" id="recBtn" onclick="toggleRecord()">● Ghi âm</button>
      <span class="timer" id="swTimer">00:00</span>
      ${audioUrl?`<audio controls src="${audioUrl}"></audio>`:""}
    </div><p class="small muted">Shadowing: nghe đề mẫu → ghi âm đọc theo → nghe lại so sánh.</p>`:""}
    <label>${sw.tab==="speaking"?"Transcript / nội dung bạn nói (gõ lại hoặc dùng nhận dạng giọng nói của trình duyệt nếu có)":"Bài viết của bạn"}
      <textarea id="swText" placeholder="Viết/nói bằng tiếng Anh…"></textarea></label>
    <p class="row"><button class="btn amber" onclick="gradeSW()">Chấm mô phỏng</button>
    <button class="btn ghost" onclick="sw.idx++;sw.result=null;viewSpeaking()">Đề tiếp →</button></p>
    ${sw.result?`<div class="explain"><strong>Điểm mô phỏng: ${sw.result.score}/10</strong>
      <ul>${sw.result.notes.map(n=>`<li>${esc(n)}</li>`).join("")}</ul>
      <p><strong>Gợi ý viết lại/nói lại:</strong> ${esc(sw.result.rewrite)}</p></div>`:""}
  </div>`;
}
window.sw=sw;
window.toggleRecord=async function(){
  const btn=$("#recBtn");
  if(recorder&&recorder.state==="recording"){recorder.stop();return;}
  if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==="undefined"){
    toast("Trình duyệt không hỗ trợ ghi âm — hãy gõ transcript.");return;}
  try{
    const stream=await navigator.mediaDevices.getUserMedia({audio:true});
    audioChunks=[]; recorder=new MediaRecorder(stream);
    recorder.ondataavailable=e=>audioChunks.push(e.data);
    recorder.onstop=()=>{
      stream.getTracks().forEach(t=>t.stop());
      audioUrl=URL.createObjectURL(new Blob(audioChunks,{type:"audio/webm"}));
      clearInterval(swTimer); viewSpeaking();
    };
    recorder.start(); btn.textContent="■ Dừng ghi";
    sw.seconds=0; clearInterval(swTimer);
    swTimer=setInterval(()=>{sw.seconds++;const el=$("#swTimer");
      if(el)el.textContent=fmtTime(sw.seconds);},1000);
  }catch{ toast("Không truy cập được micro."); }
};
window.gradeSW=function(){
  const text=$("#swText").value.trim();
  const words=text.split(/\s+/).filter(Boolean);
  const unique=new Set(words.map(w=>w.toLowerCase().replace(/[^a-z']/g,"")));
  const sentences=text.split(/[.!?]+/).filter(s=>s.trim().length>2);
  const connectors=["because","however","first","second","finally","for example","in addition","therefore","although"]
    .filter(c=>text.toLowerCase().includes(c));
  let score=0; const notes=[];
  const target=sw.tab==="writing"?(sw.part===3?150:sw.part===2?80:8):40;
  if(words.length>=target){score+=3;notes.push(`Độ dài tốt: ${words.length} từ.`);}
  else if(words.length>=target*0.5){score+=2;notes.push(`Hơi ngắn: ${words.length}/${target} từ mục tiêu.`);}
  else{score+=words.length?1:0;notes.push(`Quá ngắn: ${words.length} từ, mục tiêu khoảng ${target}.`);}
  const diversity=words.length?unique.size/words.length:0;
  if(diversity>0.65){score+=2;notes.push("Từ vựng đa dạng, ít lặp.");}
  else if(diversity>0.45){score+=1;notes.push("Từ vựng tạm ổn, tránh lặp từ.");}
  else notes.push("Lặp từ nhiều — thay bằng từ đồng nghĩa.");
  if(sentences.length>=3){score+=2;notes.push(`Cấu trúc ${sentences.length} câu rõ ràng.`);}
  else if(sentences.length>=1){score+=1;notes.push("Nên tách ý thành nhiều câu hơn.");}
  if(connectors.length>=2){score+=2;notes.push(`Dùng liên từ tốt: ${connectors.join(", ")}.`);}
  else if(connectors.length===1){score+=1;notes.push("Thêm liên từ: however, for example, finally…");}
  else notes.push("Thiếu liên từ nối ý.");
  if(/^[A-Z]/.test(text)&&/[.!?]$/.test(text)){score+=1;notes.push("Viết hoa đầu câu và dấu câu cuối ổn.");}
  else notes.push("Kiểm tra viết hoa đầu câu và dấu chấm cuối.");
  const rewrite=sentences.length
    ? "Mở đầu trực tiếp vào ý chính, mỗi câu một ý, thêm ví dụ cụ thể sau lý do, kết bằng một câu tóm tắt."
    : "Bắt đầu bằng một câu trả lời trực tiếp, rồi thêm lý do và ví dụ.";
  sw.result={score:Math.min(10,score),notes,rewrite};
  persist(); touchStreak(); viewSpeaking();
  $("#swText").value=text;
};

/* ---------- Dashboard / lộ trình ---------- */
function viewDashboard(){
  const acc=partAccuracy();
  const weak=[1,2,3,4,5,6,7].map(p=>({p,a:acc[p]}))
    .filter(x=>x.a&&x.a.t>=3).sort((x,y)=>x.a.c/x.a.t-y.a.c/y.a.t)[0];
  app.innerHTML=`<h1>Tiến độ & lộ trình</h1>
  <div class="grid cols-3">
    <div class="card"><div class="stat-num">${S.streak.count||0}</div><div class="muted">Streak ngày học</div></div>
    <div class="card"><div class="stat-num">${Object.keys(S.vocab).length}/${allVocab().length}</div><div class="muted">Từ đã vào SRS</div></div>
    <div class="card"><div class="stat-num">${S.attempts.length?S.attempts[S.attempts.length-1].total:"—"}</div>
      <div class="muted">Điểm ước lượng gần nhất</div></div>
  </div>
  <div class="card" style="margin-top:1rem"><h3>Mục tiêu học</h3>
    <div class="grid cols-4">
      <label>Điểm mục tiêu<input type="text" id="goalScore" value="${S.goal.score}"></label>
      <label>Ngày thi dự kiến<input type="text" id="goalDate" placeholder="2027-03-15" value="${esc(S.goal.date||"")}"></label>
      <label>Phút mỗi ngày<input type="text" id="goalMins" value="${S.goal.mins}"></label>
      <label>Từ mới/ngày<input type="text" id="goalNew" value="${S.goal.newPerDay}"></label>
    </div><p><button class="btn" onclick="saveGoal()">Lưu mục tiêu</button></p></div>
  <div class="card" style="margin-top:1rem"><h3>Bước lộ trình theo Part (mốc qua: 30 câu gần nhất ≥67%)</h3>
    ${[1,2,3,4,5,6,7].map(p=>{const r=recentPartRate(p);
      const pct=r?Math.round(r.rate*100):0;
      return `<div class="row"><span style="min-width:190px">${partName(p)}</span>
        <span class="progress" style="flex:1"><i style="width:${pct}%"></i></span>
        <strong>${r?`${pct}% (${r.n} câu)`:"chưa luyện"}</strong>
        ${r&&r.n>=30&&r.rate>=0.67?'<span class="chip teal">Qua mốc</span>':""}
        <button class="linklike" onclick="nav('practice',${p})">Luyện</button></div>`;}).join("")}
    ${weak?`<p>Ưu tiên tuần này: <strong>${partName(weak.p)}</strong> đang yếu nhất.</p>`:""}
  </div>
  <div class="card" style="margin-top:1rem"><h3>Lịch sử làm đề</h3>
    ${S.attempts.length?`<table><tr><th>Ngày</th><th>Đề</th><th>Chế độ</th><th>Nghe</th><th>Đọc</th><th>Tổng</th></tr>
      ${S.attempts.slice().reverse().map(a=>`<tr><td>${esc(a.date.slice(0,10))}</td><td>${esc(a.title)}</td>
        <td>${esc(a.mode)}</td><td>${a.listening||"—"}</td><td>${a.reading||"—"}</td><td><strong>${a.total}</strong></td></tr>`).join("")}</table>`
    :'<p class="muted">Chưa làm đề nào. <button class="linklike" data-nav="tests">Làm đề đầu tiên</button></p>'}
  </div>`;
}
window.saveGoal=function(){
  S.goal={score:+$("#goalScore").value||650,date:$("#goalDate").value.trim(),
    mins:+$("#goalMins").value||60,newPerDay:+$("#goalNew").value||20};
  persist(); toast("Đã lưu mục tiêu."); viewDashboard();
};

/* ---------- Blog ---------- */
function viewBlog(idx){
  if(idx!=null&&BLOG[idx]){
    const b=BLOG[idx];
    app.innerHTML=`<button class="linklike" data-nav="blog">← Tất cả bài viết</button>
    <span class="chip">${esc(b.tag)}</span><h1>${esc(b.title)}</h1>
    <p class="muted">${b.mins} phút đọc · Bài viết tự biên soạn cho TOEIC Sprint</p>
    <div class="card"><p style="font-size:1.05rem">${esc(b.body)}</p></div>`;
    return;
  }
  app.innerHTML=`<h1>Lộ trình & tài liệu TOEIC</h1>
  <div class="grid cols-2">${BLOG.map((b,i)=>`<div class="card">
    <span class="chip">${esc(b.tag)}</span><h3>${esc(b.title)}</h3>
    <p class="muted">${esc(b.body.slice(0,110))}…</p>
    <button class="btn ghost" onclick="viewBlog(${i})">Đọc bài (${b.mins} phút)</button></div>`).join("")}
  </div>`;
}
window.viewBlog=viewBlog;

/* ---------- Admin local ---------- */
function viewAdmin(){
  const acc=partAccuracy();
  app.innerHTML=`<h1>Quản trị (bản local)</h1>
  <p class="muted">Mức cơ bản cho bản chạy máy cá nhân: thống kê, export/import dữ liệu học,
  thêm từ vựng bằng JSON/CSV có xem trước. Phân quyền đầy đủ (admin/editor/reviewer/support)
  thuộc bản server nhiều người dùng.</p>
  <div class="grid cols-3">
    <div class="card"><div class="stat-num">${TESTS.length}</div><div class="muted">Đề mini (${TESTS.reduce((n,t)=>n+t.questions.length,0)} câu)</div></div>
    <div class="card"><div class="stat-num">${Object.values(PRACTICE).flat().length}</div><div class="muted">Câu luyện Part</div></div>
    <div class="card"><div class="stat-num">${allVocab().length}</div><div class="muted">Từ vựng (${(S.customVocab||[]).length} tự thêm)</div></div>
  </div>
  <div class="card" style="margin-top:1rem"><h3>Thống kê đúng theo Part</h3>
    ${[1,2,3,4,5,6,7].map(p=>{const a=acc[p];
      return `<div class="row"><span style="min-width:190px">${partName(p)}</span>
      <strong>${a&&a.t?Math.round(a.c/a.t*100)+"% ("+a.c+"/"+a.t+")":"—"}</strong></div>`;}).join("")}</div>
  <div class="card" style="margin-top:1rem"><h3>Export / Import</h3>
    <p class="row"><button class="btn" onclick="exportData()">Export JSON tiến độ + từ tự thêm</button></p>
    <label>Import từ vựng — JSON mảng [word,pos,ipa,meaning,example,topic] hoặc CSV word,meaning,example
      <textarea id="importText" placeholder='[["deadline","n","","hạn chót","The deadline is Friday.","Công việc"]]'></textarea></label>
    <p class="row"><button class="btn ghost" onclick="previewImport()">Xem trước</button>
    <button class="btn amber" onclick="applyImport()">Ghi vào kho từ</button></p>
    <div id="importPreview"></div></div>
  <div class="card" style="margin-top:1rem"><h3>Audit log (local)</h3>
    ${(S.audit||[]).slice(-10).reverse().map(a=>`<p class="small">${esc(a)}</p>`).join("")||'<p class="muted">Chưa có thao tác quản trị.</p>'}
  </div>`;
}
function audit(msg){ S.audit=S.audit||[]; S.audit.push(new Date().toISOString()+" "+msg); persist(); }
window.exportData=function(){
  const blob=new Blob([JSON.stringify({attempts:S.attempts,vocab:S.vocab,basket:S.basket,
    customVocab:S.customVocab,goal:S.goal},null,2)],{type:"application/json"});
  const a=document.createElement("a"); a.href=URL.createObjectURL(blob);
  a.download="toeic-sprint-export.json"; a.click(); audit("export JSON");
};
function parseImport(){
  const raw=$("#importText").value.trim(); if(!raw)return[];
  try{ const data=JSON.parse(raw);
    return data.filter(r=>Array.isArray(r)&&r[0]&&r[3])
      .map(r=>[String(r[0]).toLowerCase(),r[1]||"n",r[2]||"",String(r[3]),r[4]||"",r[5]||"Tự thêm"]);
  }catch{
    return raw.split(/\n+/).map(line=>line.split(",").map(s=>s.trim()))
      .filter(c=>c[0]&&c[1]).map(c=>[c[0].toLowerCase(),"n","",c[1],c[2]||"","Tự thêm"]);
  }
}
window.previewImport=function(){
  const rows=parseImport();
  $("#importPreview").innerHTML=rows.length
    ?`<p>Sẽ thêm <strong>${rows.length}</strong> từ: ${rows.slice(0,10).map(r=>esc(r[0])).join(", ")}${rows.length>10?"…":""}</p>`
    :'<p class="muted">Không đọc được dữ liệu hợp lệ.</p>';
};
window.applyImport=function(){
  const rows=parseImport(); if(!rows.length){toast("Không có dữ liệu hợp lệ.");return;}
  const existing=new Set(allVocab().map(v=>v[0]));
  const fresh=rows.filter(r=>!existing.has(r[0]));
  S.customVocab=(S.customVocab||[]).concat(fresh);
  audit(`import ${fresh.length} từ vựng`); persist();
  toast(`Đã thêm ${fresh.length} từ mới.`); viewAdmin();
};

renderStreak();
nav("home");
