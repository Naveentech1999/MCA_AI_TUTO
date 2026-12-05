// ---- Backend client: replaces the Claude artifact runtime ("sample" and "downloads") ----
async function callApi(body){
  const r=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw {code:d.code||r.status,message:d.error||"Request failed ("+r.status+")"};
  return d;
}
const sampleApi=Object.assign(
  async(input,opts={})=>{
    const messages=typeof input==="string"?[{role:"user",content:input}]:input;
    const d=await callApi({messages});
    if(opts.onText)opts.onText({text:d.text,delta:d.text});
    return{text:d.text,truncated:!!d.truncated};
  },
  {json:async(input)=>{
    const messages=typeof input==="string"?[{role:"user",content:input}]:input;
    return (await callApi({messages,json:true})).json;
  }}
);
async function getSample(){return sampleApi}
const downloadsShim={save:async({filename,data})=>{
  const blob=data instanceof Blob?data:new Blob([data],{type:"text/html"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=filename;
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}};

const UNITS=[
["I","Introduction to AI","Foundations and history of AI; state of the art; intelligent agents; agents and environments; rationality; nature of environments; structure of agents"],
["II","Solving Problems by Searching","Problem-solving agents; uninformed search; informed/heuristic search; heuristic functions; local search and optimization; CSPs; adversarial search; minimax; alpha-beta pruning"],
["III","Logical Agents","Propositional logic and theorem proving; first-order logic; forward and backward chaining; resolution; knowledge representation; ontological engineering; categories and objects"],
["IV","Quantifying Uncertainty","Acting under uncertainty; probability notation; Bayes' rule; naive Bayes; Bayesian networks; exact inference; time and uncertainty; HMMs"],
["V","Making Decisions","Decision networks; value of information; MDPs; bandit problems; POMDP algorithms; multi-agent decision making; properties of multi-agent environments"]];
let S=null,paper=null,prog={};try{prog=JSON.parse(localStorage.getItem("ouprog")||"{}")}catch(e){}
const $=s=>document.querySelector(s),esc=t=>String(t).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function save(){try{localStorage.setItem("ouprog",JSON.stringify(prog))}catch(e){}}
async function ai(p){if(!S)S=await getSample();if(!S)throw new Error("AI is unavailable in this view.");return S(p)}
async function aiJson(p){if(!S)S=await getSample();if(!S)throw new Error("AI is unavailable in this view.");return S.json(p+"\nReturn only JSON.")}
const V={tutor,units,imp,prev,gen,mock,notes,progress};
const NAMES={tutor:"AI Tutor Chat",units:"Five Units",imp:"Important Questions",prev:"Previous Papers",gen:"SEE Model Paper",mock:"Mock Exam",notes:"Notes & Revision",progress:"Progress"};
Object.keys(NAMES).forEach(k=>{const b=document.createElement("button");b.textContent=NAMES[k];b.id="n_"+k;b.onclick=()=>go(k);$("#nav").appendChild(b)});
let timer=null;
function go(k,arg){clearInterval(timer);document.querySelectorAll("nav button").forEach(b=>b.classList.toggle("on",b.id=="n_"+k));V[k](arg);scrollTo(0,0)}
function head(t,s){return `<h2>${t}</h2><div class="sub">${s}</div>`}
function out(el,t){el.textContent=t}
function wire(btn,el,fn){btn.onclick=async()=>{btn.disabled=true;el.textContent="Thinking…";try{el.textContent=await fn()}catch(e){el.textContent="Could not complete: "+(e.message||e.code||e)}btn.disabled=false}}
const unitSel=(id)=>`<select id="${id}">${UNITS.map((u,i)=>`<option value="${i}">Unit ${u[0]} – ${u[1]}</option>`).join("")}</select>`;
function tutor(pre){
 $("#main").innerHTML=head("AI Tutor","Ask anything from the five units. Answers follow the syllabus and Russell & Norvig (4th Ed.).")+`<div class="card"><div class="chat" id="chat"><div class="m a">Hello! I'm your AI professor. Try: “Explain A* search with an example” or “Solve a Bayes' rule problem step by step”.</div></div><div class="row"><textarea id="q" rows="2" placeholder="Type your doubt…"></textarea><button class="btn" id="send">Send</button></div></div>`;
 const hist=[];const chat=$("#chat");
 async function send(){const q=$("#q").value.trim();if(!q)return;$("#q").value="";add("u",q);const a=add("a","Thinking…");$("#send").disabled=true;
  try{if(!S)S=await getSample();
   const m=[];hist.forEach(h=>{m.push({role:"user",content:h.q},{role:"assistant",content:h.a})});m.push({role:"user",content:q});
   
   const r=await S(m,{onText:({text})=>{a.textContent=text;chat.scrollTop=chat.scrollHeight}});a.textContent=r.text;hist.push({q,a:r.text});prog.chats=(prog.chats||0)+1;save()}
  catch(e){a.textContent="Could not answer: "+(e.message||e.code||e)}$("#send").disabled=false}
 function add(c,t){const d=document.createElement("div");d.className="m "+c;d.textContent=t;chat.appendChild(d);chat.scrollTop=chat.scrollHeight;return d}
 $("#send").onclick=send;$("#q").onkeydown=e=>{if(e.key=="Enter"&&!e.shiftKey){e.preventDefault();send()}};
 if(pre){$("#q").value=pre;send()}}
function units(){
 $("#main").innerHTML=head("Five Units","Official 2026–27 syllabus topics. Click a topic to learn it.")+`<input id="srch" placeholder="Search syllabus topics…" class="noprint" style="margin-bottom:12px"><div class="grid" id="ug"></div>`;
 const draw=f=>{$("#ug").innerHTML=UNITS.map((u,i)=>{const t=u[2].split(/;\s*/).filter(x=>x.toLowerCase().includes(f));return t.length?`<div class="card"><span class="tag">Unit ${u[0]}</span><h3 style="margin:6px 0">${u[1]}</h3>${t.map(x=>`<div><a href="#" data-t="${esc(x)}" data-u="${u[0]}" style="color:var(--pri);text-decoration:none">▸ ${esc(x)}</a></div>`).join("")}</div>`:""}).join("")||"<div class='sub'>No match.</div>";
  document.querySelectorAll("#ug a").forEach(a=>a.onclick=e=>{e.preventDefault();go("tutor","Teach me from the basics: "+a.dataset.t+" (Unit "+a.dataset.u+"), with an example and exam points.")})};
 draw("");$("#srch").oninput=e=>draw(e.target.value.toLowerCase())}
function imp(){
 $("#main").innerHTML=head("Important Questions","Generate a question bank for any unit.")+`<div class="card">${unitSel("iu")}<div class="row" style="margin-top:8px"><select id="ik"><option value="2-mark Part A questions">Part A (2 marks)</option><option value="10-mark descriptive Part B questions, theory">Part B theory</option><option value="10-mark Part B theory/problem questions including numerical and algorithm-based problems">Part B theory/problem</option><option value="high-priority revision questions">High-priority revision</option></select><button class="btn" id="ig">Generate</button></div><div class="warn">These are AI-suggested practice questions based on the syllabus and textbook. They are <b>not</b> verified previous-year questions and are not guaranteed to appear. Repeated-question statistics need verified papers.</div><div id="io" class="m a" style="white-space:pre-wrap;max-width:100%">Pick a unit and generate.</div></div>`;
 wire($("#ig"),$("#io"),async()=>{const u=UNITS[$("#iu").value];return (await ai("Give 8 important "+$("#ik").value+" for Unit "+u[0]+" ("+u[1]+"). Label the list 'AI-predicted practice questions'. Number them.")).text})}
function prev(){
 $("#main").innerHTML=head("Previous Question Papers","Upload PDFs to view them. Treat only uploaded, genuine papers as university questions.")+`<div class="card"><input type="file" id="pf" accept="application/pdf" multiple><div id="pl" style="margin-top:10px"></div><div class="warn">Automatic extraction, cross-year repeat detection and storage need a server or PDF parser, which this hosted page doesn't have. Paste questions from a paper below for unit tagging and answers. The Sept 2025 paper is a historical source only, not the current pattern.</div><textarea id="pt" rows="5" placeholder="Paste questions from a paper (one per line)…"></textarea><div class="row" style="margin:8px 0"><button class="btn" id="pa">Tag units</button><button class="btn o" id="pb">Answer them</button></div><div id="po" class="m a" style="white-space:pre-wrap;max-width:100%">Results appear here.</div></div>`;
 $("#pf").onchange=e=>{$("#pl").innerHTML="";[...e.target.files].forEach(f=>{const u=URL.createObjectURL(f);$("#pl").insertAdjacentHTML("beforeend",`<div class="card"><b>${esc(f.name)}</b> <a class="btn o" style="text-decoration:none" target="_blank" href="${u}">Open</a><embed src="${u}" type="application/pdf" style="width:100%;height:380px;margin-top:8px"></div>`)})};
 wire($("#pa"),$("#po"),async()=>(await ai("For each question below give: unit (I–V), Part A/B guess, topic. Do not claim repeats.\n"+$("#pt").value)).text);
 wire($("#pb"),$("#po"),async()=>(await ai("Answer each question appropriately for its marks:\n"+$("#pt").value)).text)}
const PROMPT="Create a new, different SEE model question paper for OU MCA Artificial Intelligence. JSON: {\"partA\":[10 strings],\"partB\":[[a,b,a,b],[a,b,a,b],[a,b,a,b],[a,b,a,b],[a,b,a,b]]}. partA: 2-mark short questions, items 0-1 Unit I, 2-3 Unit II, 4-5 Unit III, 6-7 Unit IV, 8-9 Unit V. partB[i] is Unit i+1: [first alternative (a) theory, (b) theory/problem, second alternative (a) theory, (b) theory/problem]. Cover varied topics. Do not claim these are real university questions.";
async function makePaper(){const r=await aiJson(PROMPT+" Seed:"+Math.random());if(!r.partA||r.partA.length!=10||!r.partB||r.partB.length!=5)throw new Error("Malformed paper, try again.");paper=r;return r}
function paperHtml(p){const L=["a","b","c","d","e","f","g","h","i","j"];let h=`<div class="c"><h3>OSMANIA UNIVERSITY – MCA (SEE 2026–27)</h3><h3>ARTIFICIAL INTELLIGENCE</h3><p>Time: 3 Hours &nbsp;&nbsp; Max. Marks: 70</p><p><i>AI-generated model paper, not an official university paper.</i></p></div><h3>PART – A (20 Marks)</h3><p>Answer all questions. Each question carries 2 marks.</p>`;
 p.partA.forEach((q,i)=>h+=`<div class="q">1(${L[i]}) ${esc(q)} <span style="float:right">[2]</span></div>`);
 h+=`<h3>PART – B (50 Marks)</h3><p>Answer any five questions, choosing one from each unit. Each question carries 10 marks.</p>`;
 p.partB.forEach((u,i)=>{h+=`<p><b>UNIT – ${UNITS[i][0]}</b></p>`;[0,1].forEach(k=>{const n=2+i*2+k;h+=`<div class="q"><b>${n}.</b> (a) ${esc(u[k*2])}<br>&nbsp;&nbsp;&nbsp;&nbsp;(b) ${esc(u[k*2+1])} <span style="float:right">[10]</span></div>`+(k==0?`<p class="c"><b>OR</b></p>`:"")})});return h}
function gen(){
 $("#main").innerHTML=head("SEE Model Question Paper","3 Hours · 70 Marks · Part A 10×2 · Part B 5×10 with OR")+`<div class="card noprint"><div class="row"><button class="btn" id="gb">Generate SEE Model Question Paper</button><button class="btn o" id="gd">Download</button><button class="btn o" id="gpr">Print / Save as PDF</button></div><div class="sub" id="gs"></div></div><div class="paper" id="gp">Click generate.</div>`;
 if(paper)$("#gp").innerHTML=paperHtml(paper);
 $("#gpr").onclick=()=>{if(paper)window.print();else $("#gs").textContent="Generate a paper first."};
 $("#gb").onclick=async()=>{$("#gb").disabled=true;$("#gs").textContent="Generating…";try{await makePaper();$("#gp").innerHTML=paperHtml(paper);$("#gs").textContent="Done."}catch(e){$("#gs").textContent="Failed: "+(e.message||e.code||e)}$("#gb").disabled=false};
 $("#gd").onclick=async()=>{if(!paper)return;try{const d=downloadsShim;if(!d)throw 0;await d.save({filename:"SEE_Model_Paper.html",data:"<!DOCTYPE html><meta charset=utf-8><title>SEE Model Paper</title><body style='font-family:Georgia,serif;max-width:800px;margin:auto'>"+paperHtml(paper)+"</body>"});$("#gs").textContent="Saved. Open it and use Print → Save as PDF."}catch(e){$("#gs").textContent="Download failed. Use the Print / PDF button instead."}}}
async function mock(){
 $("#main").innerHTML=head("Mock Examination","Full 70-mark SEE simulator with 3-hour timer.")+`<div class="card"><button class="btn" id="ms">Start mock exam</button><div class="sub" id="mst"></div></div><div id="mq"></div>`;
 $("#ms").onclick=async()=>{$("#ms").disabled=true;$("#mst").textContent="Preparing paper…";try{await makePaper();run()}catch(e){$("#mst").textContent="Failed: "+(e.message||e.code||e);$("#ms").disabled=false}}}
function run(){const p=paper;let end=Date.now()+3*3600*1000;
 let h=`<div class="card" style="position:sticky;top:0;z-index:5"><b>Time left: <span id="tm"></span></b></div>`;
 h+=`<div class="card"><h3>Part A</h3>${p.partA.map((q,i)=>`<div class="q">1(${"abcdefghij"[i]}) ${esc(q)} [2]<textarea rows="2" id="a${i}"></textarea></div>`).join("")}</div>`;
 p.partB.forEach((u,i)=>{h+=`<div class="card"><h3>Unit ${UNITS[i][0]} – choose one</h3>${[0,1].map(k=>`<label class="q"><input type="radio" name="u${i}" value="${k}" style="width:auto" ${k==0?"checked":""}> <b>${2+i*2+k}.</b> (a) ${esc(u[k*2])}<br>&nbsp;&nbsp;&nbsp;&nbsp;(b) ${esc(u[k*2+1])}</label>`).join("")}<textarea rows="6" id="b${i}" placeholder="Your answer"></textarea></div>`});
 h+=`<button class="btn" id="sub">Submit for AI evaluation</button><div id="res" class="card hide"></div>`;$("#mq").innerHTML=h;
 const tick=()=>{const s=Math.max(0,Math.floor((end-Date.now())/1000));$("#tm").textContent=[s/3600|0,(s/60|0)%60,s%60].map(x=>String(x).padStart(2,"0")).join(":");if(!s){clearInterval(timer);$("#sub").click()}};tick();timer=setInterval(tick,1000);
 $("#sub").onclick=async()=>{clearInterval(timer);$("#sub").disabled=true;const r=$("#res");r.classList.remove("hide");r.textContent="Evaluating…";
  const items=p.partA.map((q,i)=>({id:"A"+(i+1),unit:UNITS[(i/2)|0][0],max:2,q,ans:$("#a"+i).value}));
  p.partB.forEach((u,i)=>{const k=+document.querySelector(`input[name=u${i}]:checked`).value;items.push({id:"B"+(2+i*2+k),unit:UNITS[i][0],max:10,q:"(a) "+u[k*2]+" (b) "+u[k*2+1],ans:$("#b"+i).value})});
  try{const ev=await aiJson("Evaluate these student answers. Return {\"results\":[{\"id\":,\"marks\":number,\"feedback\":short,\"model\":concise correct answer}]}. Blank answers get 0. Marks are only an AI estimate.\n"+JSON.stringify(items));
   let tot=0,w={};const rows=ev.results.map(x=>{const it=items.find(i=>i.id==x.id)||{max:0,unit:"?"};const m=Math.min(+x.marks||0,it.max);tot+=m;w[it.unit]=(w[it.unit]||0)+(it.max-m);return `<div class="q"><b>${esc(x.id)}</b> ${m}/${it.max} – ${esc(x.feedback)}<br><i>Model answer:</i> ${esc(x.model)}</div>`}).join("");
   const weak=Object.entries(w).sort((a,b)=>b[1]-a[1])[0];
   r.innerHTML=`<h3>AI-estimated score: ${tot}/70</h3><div class="warn">Estimated by AI, not an official marking scheme.</div>${weak?`<p>Weakest area: Unit ${weak[0]}</p>`:""}${rows}`;
   (prog.mocks=prog.mocks||[]).push({t:Date.now(),s:tot,w:weak?weak[0]:null});save()}catch(e){r.textContent="Evaluation failed: "+(e.message||e.code||e)}}}
function notes(){
 $("#main").innerHTML=head("Notes & Revision","Generate quick revision notes for a unit.")+`<div class="card">${unitSel("nu")}<div class="row" style="margin:8px 0"><button class="btn" id="nb">Generate notes</button></div><div id="no" class="m a" style="white-space:pre-wrap;max-width:100%">Notes appear here.</div></div>`;
 wire($("#nb"),$("#no"),async()=>{const u=UNITS[$("#nu").value];const t=(await ai("Write concise revision notes for Unit "+u[0]+" ("+u[1]+"): key definitions, formulas, algorithms, comparisons, exam points.")).text;(prog.notes=prog.notes||{})[u[0]]=1;save();return t})}
function progress(){
 const n=Object.keys(prog.notes||{}).length,m=prog.mocks||[];
 $("#main").innerHTML=head("Progress Tracking","Stored in this browser only.")+`<div class="card">Tutor questions asked: <b>${prog.chats||0}</b><br>Unit notes generated: <b>${n}/5</b><div class="bar"><i style="width:${n*20}%"></i></div></div><div class="card"><h3>Mock exams</h3>${m.length?m.map(x=>`${new Date(x.t).toLocaleString()} – ${x.s}/70 (AI estimate)${x.w?", weakest: Unit "+x.w:""}<br>`).join(""):"None yet."}</div>`}
go("tutor");
