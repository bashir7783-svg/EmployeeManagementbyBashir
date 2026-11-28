/* ============ CONFIG ============ */
const KEY = "employees_data_v2";
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad = (n,l=2) => String(n).padStart(l,"0");

const SOCIALS = [["facebook","f","Facebook"],["linkedin","in","LinkedIn"],["twitter","𝕏","Twitter / X"],["instagram","ig","Instagram"]];
const SAL = ["basic","houseRent","medical","conveyance"];

/* [id, label, input type, placeholder, required?] — rows are drawn in pairs, like the original form */
const ROWS_EMP = [
  ["name","Employee Name","text","Full name",1], ["designation","Designation","text","e.g. Manager"],
  ["department","Department","text","e.g. Accounts"], ["joinDate","Date of Joining","date","",1],
  ["phone","Contact No","tel","01XXXXXXXXX"], ["email","Email Id","email","name@example.com"],
  ["education","Education","text","e.g. BSc CSE, MBA",1], ["photo"],
  ["facebook","Facebook URL","text","https://facebook.com/..."], ["linkedin","LinkedIn URL","text","https://linkedin.com/in/..."],
  ["twitter","Twitter / X URL","text","https://x.com/..."], ["instagram","Instagram URL","text","https://instagram.com/..."]
];
const ROWS_SAL = [
  ["basic","Basic Salary","number","0"], ["houseRent","House Rent","number","0"],
  ["medical","Medical Allowance","number","0"], ["conveyance","Conveyance","number","0"],
  ["total","Total Salary","text","0"]
];
const ERR = {
  name:"Please enter the employee name.", education:"Please enter the education.", joinDate:"Please choose the date of joining.",
  email:"Enter a valid email address.", phone:"Enter a valid contact number.",
  url:"Enter a valid link, e.g. https://example.com/username", amount:"Enter a valid amount (0 or more)."
};

/* ============ DEMO DATA (10 employees, first run only) ============ */
const DEMO = [
  ["Md. Rahim Uddin","Manager","Administration","2019-03-15","MBA",55000,22000,5000,3000,"flt"],
  ["Nasrin Akter","HR Executive","Human Resources","2020-07-01","BBA",38000,15000,3500,2000,"fl"],
  ["Abdul Karim","Senior Accountant","Accounts","2018-11-20","M.Com",48000,19000,4500,2500,"l"],
  ["Farhana Yeasmin","Software Engineer","IT","2021-02-10","BSc CSE",60000,24000,5000,3000,"fli"],
  ["Sabbir Hossain","Sales Executive","Sales","2022-05-18","BBA Marketing",32000,12000,3000,2500,"fi"],
  ["Tahmina Sultana","Marketing Officer","Marketing","2021-09-05","MBA",42000,16000,3500,2500,"flti"],
  ["Jahid Hasan","Network Engineer","IT","2020-12-12","BSc EEE",52000,20000,4500,3000,"lt"],
  ["Mitu Rahman","Office Assistant","Administration","2023-01-09","HSC",22000,8000,2000,1500,"f"],
  ["Imran Khan","Store Keeper","Logistics","2019-08-25","BA",26000,10000,2500,1500,""],
  ["Shamima Nasrin","Customer Support Officer","Support","2022-10-03","BSS",30000,11000,3000,2000,"fi"]
].map((d,i) => {
  const h = d[0].toLowerCase().replace(/[^a-z]+/g,".").replace(/\.$/,"");
  const urls = {f:["facebook","https://facebook.com/"+h], l:["linkedin","https://linkedin.com/in/"+h], t:["twitter","https://x.com/"+h], i:["instagram","https://instagram.com/"+h]};
  const social = {}; d[9].split("").forEach(c => { if(urls[c]) social[urls[c][0]] = urls[c][1]; });
  return {id:"demo"+i, empId:"EMP-"+pad(i+1,3), name:d[0], designation:d[1], department:d[2], joinDate:d[3], education:d[4],
    basic:d[5], houseRent:d[6], medical:d[7], conveyance:d[8], phone:"017110000"+pad(i+1), email:h.replace(/\./g,"")+"@example.com", social, photo:""};
});

/* ============ STATE ============ */
let employees = [], photoData = "", dupConfirmed = false, newestId = null, delId = null, cardPhotoId = null, editId = null;

function load(){
  try{ const d = JSON.parse(localStorage.getItem(KEY)); if(Array.isArray(d)) return d; }catch(e){}
  return DEMO.slice();
}
function save(){ try{ localStorage.setItem(KEY, JSON.stringify(employees)); }catch(e){ alert("Could not save data in this browser."); } }

/* ============ HELPERS ============ */
const money = n => "৳ " + Number(n||0).toLocaleString("en-US");
const totalOf = e => SAL.reduce((a,k) => a + (+e[k]||0), 0);
const today = () => { const d = new Date(); return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()); };
function fmtDate(v){ const d = new Date(v+"T00:00:00"); return v && !isNaN(d) ? d.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"}) : "Not provided"; }
function nextId(){
  const n = Math.max(0, ...employees.map(e => parseInt(String(e.empId||"").replace(/\D/g,""))||0)) + 1;
  return "EMP-" + pad(n,3);
}
/* Accept http(s) links (adds https:// if missing). "" = empty, null = invalid */
function cleanUrl(v){
  v = v.trim(); if(!v) return "";
  if(!/^https?:\/\//i.test(v)) v = "https://" + v;
  try{ const u = new URL(v); return u.hostname.includes(".") ? u.href : null; }catch(e){ return null; }
}
function setErr(id,msg){
  const r = $("r-"+id); r.classList.toggle("invalid", !!msg);
  const e = r.querySelector(".error"); if(msg && e) e.textContent = msg;
  return !!msg;
}

/* ============ EDIT HISTORY HELPERS ============ */
const LABELS = {}; [...ROWS_EMP,...ROWS_SAL].forEach(r => { if(r[1]) LABELS[r[0]] = r[1]; });
const TRACK = ["name","designation","department","joinDate","education","phone","email",...SAL];
function fmtVal(k,v){
  if(k === "joinDate") return v ? fmtDate(v) : "—";
  if(SAL.includes(k)) return money(v);
  return v || "—";
}
/* List what changed between the saved employee (old) and the form data (nw) */
function diffOf(old,nw){
  const out = [];
  TRACK.forEach(k => {
    const a = old[k] ?? (SAL.includes(k) ? 0 : ""), b = nw[k];
    if(String(a) !== String(b)) out.push({label:LABELS[k], from:fmtVal(k,a), to:fmtVal(k,b)});
  });
  SOCIALS.forEach(([k]) => {
    const a = (old.social||{})[k] || "", b = nw.social[k] || "";
    if(a !== b) out.push({label:LABELS[k], from:a||"—", to:b||"—"});
  });
  if((old.photo||"") !== (nw.photo||"")) out.push({label:"Photo", from:old.photo?"Photo set":"No photo", to:nw.photo?"Photo set":"No photo"});
  return out;
}
function addHistory(emp,changes,note){
  emp.history = emp.history || [];
  emp.history.push({at:new Date().toISOString(), changes, note:note||""});
}
const showWarn = msg => { $("dupWarn").textContent = msg; $("dupWarn").classList.add("show"); };

/* ============ BUILD FORM ROWS ============ */
function rowHTML([id,label,type,ph,req]){
  if(id === "photo") return `<div class="row" id="r-photo"><label>Photo</label><div class="ctl"><div class="photo">
    <div class="pv" id="pv">📷</div><button type="button" class="btn sm" id="pickPhoto">Choose photo</button>
    <button type="button" class="btn sm" id="clearPhoto" hidden>Remove</button></div>
    <input id="photoInput" type="file" accept="image/*" hidden><div class="error">Please choose a valid image file (JPG, PNG, WEBP).</div></div></div>`;
  const extra = id==="total" ? " readonly" : type==="number" ? ' min="0" step="any" inputmode="decimal"' : "";
  return `<div class="row" id="r-${id}"><label for="${id}">${label}${req?" *":""}</label><div class="ctl">
    <input id="${id}" type="${type}" placeholder="${ph||""}"${extra} autocomplete="off"><div class="error"></div></div></div>`;
}
$("gridEmp").innerHTML = ROWS_EMP.map(rowHTML).join("");
$("gridSal").innerHTML = ROWS_SAL.map(rowHTML).join("");

/* ============ TABS ============ */
function showTab(n){
  ["emp","sal","list"].forEach(t => {
    $("tab-"+t).hidden = t !== n;
    $("btn-"+t).classList.toggle("active", t === n);
    $("btn-"+t).setAttribute("aria-selected", t === n);
  });
}
document.querySelectorAll(".tab").forEach(b => b.addEventListener("click", () => showTab(b.dataset.tab)));

/* ============ PHOTO ============ */
/* Crop to square, shrink to 240x240 JPEG (small enough for localStorage; works with phone photos) */
function resizeImage(file){
  return new Promise((ok,fail) => {
    if(!file || !file.type.startsWith("image/")) return fail();
    const fr = new FileReader();
    fr.onerror = fail;
    fr.onload = () => {
      const img = new Image();
      img.onerror = fail;
      img.onload = () => {
        const s = Math.min(img.width,img.height), c = document.createElement("canvas");
        c.width = c.height = 240;
        c.getContext("2d").drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,240,240);
        ok(c.toDataURL("image/jpeg",0.82));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
function updatePv(){
  const box = $("pv"); box.textContent = "";
  if(photoData){ const im = document.createElement("img"); im.src = photoData; im.alt = "Selected photo"; box.appendChild(im); }
  else box.textContent = "📷";
  $("clearPhoto").hidden = !photoData;
  $("pickPhoto").textContent = photoData ? "Change" : "Choose photo";
}
$("pickPhoto").addEventListener("click", () => $("photoInput").click());
$("clearPhoto").addEventListener("click", () => { photoData = ""; $("photoInput").value = ""; updatePv(); });
$("photoInput").addEventListener("change", async ev => {
  const f = ev.target.files[0]; if(!f) return;
  try{ photoData = await resizeImage(f); setErr("photo",""); }catch(e){ photoData = ""; setErr("photo","x"); }
  updatePv(); ev.target.value = "";
});
$("cardPhotoInput").addEventListener("change", async ev => {
  const f = ev.target.files[0], emp = employees.find(e => e.id === cardPhotoId);
  ev.target.value = ""; if(!f || !emp) return;
  try{ const old = emp.photo; emp.photo = await resizeImage(f); addHistory(emp,[{label:"Photo", from:old?"Photo set":"No photo", to:"Photo set"}]); save(); render(); }
  catch(e){ alert("Please choose a valid image file (JPG, PNG, WEBP)."); }
});

/* ============ FORM ============ */
function resetForm(){
  editId = null;
  $("form").reset();
  document.querySelectorAll(".row").forEach(r => r.classList.remove("invalid"));
  photoData = ""; updatePv();
  $("joinDate").value = today();
  $("total").value = money(0);
  dupConfirmed = false; $("dupWarn").classList.remove("show");
  $("empId").value = nextId();
  syncEditUI();
}

/* Show / hide the "Editing ..." bar and rename the save buttons */
function syncEditUI(){
  const e = employees.find(x => x.id === editId);
  $("editBar").hidden = !e;
  if(e) $("editText").textContent = `Editing ${e.name} (${e.empId||""})`;
  document.querySelectorAll(".saveBtn").forEach(b => b.textContent = e ? "Update Employee" : "Save Employee");
}
/* Load an employee into the form for editing */
function startEdit(id){
  const e = employees.find(x => x.id === id); if(!e) return;
  resetForm(); editId = id;
  [...TRACK].forEach(k => $(k).value = e[k] ?? "");
  SOCIALS.forEach(([k]) => $(k).value = (e.social||{})[k] || "");
  photoData = e.photo || ""; updatePv();
  $("total").value = money(totalOf(e)); $("empId").value = e.empId || "";
  syncEditUI(); showTab("emp"); window.scrollTo({top:0, behavior:"smooth"});
}
/* Show the change log of one employee */
function showHistory(id){
  const e = employees.find(x => x.id === id); if(!e) return;
  $("histTitle").textContent = "Edit history: " + e.name;
  const items = (e.history||[]).slice().reverse();
  $("histBody").innerHTML = items.length ? items.map(h => `<div class="hist-item">
      <div class="hist-time">${esc(new Date(h.at).toLocaleString("en-GB",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"}))}</div>
      ${h.note ? `<div class="chg">${esc(h.note)}</div>` : ""}
      ${h.changes.map(c => `<div class="chg"><b>${esc(c.label)}:</b> <del>${esc(c.from)}</del> → <ins>${esc(c.to)}</ins></div>`).join("")}
    </div>`).join("") : "<p>No edits recorded yet for this employee.</p>";
  $("histOverlay").classList.add("open");
}
$("cancelEdit").addEventListener("click", resetForm);
$("closeHist").addEventListener("click", () => $("histOverlay").classList.remove("open"));
$("histOverlay").addEventListener("click", ev => { if(ev.target.id === "histOverlay") $("histOverlay").classList.remove("open"); });
$("form").addEventListener("input", () => $("dupWarn").classList.remove("show"));
$("gridSal").addEventListener("input", () => { $("total").value = money(SAL.reduce((a,k) => a + (+$(k).value||0), 0)); });
$("name").addEventListener("input", () => { dupConfirmed = false; $("dupWarn").classList.remove("show"); });
$("clearBtn").addEventListener("click", resetForm);

$("form").addEventListener("submit", ev => {
  ev.preventDefault();
  const v = id => $(id).value.trim();
  const d = {name:v("name"), designation:v("designation"), department:v("department"), joinDate:v("joinDate"),
             education:v("education"), phone:v("phone"), email:v("email"), social:{}, photo:photoData};
  let bad = false;

  // Required fields
  bad = setErr("name", d.name ? "" : ERR.name) || bad;
  bad = setErr("education", d.education ? "" : ERR.education) || bad;
  bad = setErr("joinDate", d.joinDate ? "" : ERR.joinDate) || bad;
  // Optional fields: only checked when filled in
  bad = setErr("phone", d.phone && !/^[0-9+\-\s]{6,15}$/.test(d.phone) ? ERR.phone : "") || bad;
  bad = setErr("email", d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email) ? ERR.email : "") || bad;
  SOCIALS.forEach(([k]) => {
    const u = cleanUrl(v(k));
    bad = setErr(k, u === null ? ERR.url : "") || bad;
    if(u) d.social[k] = u;
  });
  SAL.forEach(k => {
    const raw = v(k), n = raw === "" ? 0 : Number(raw), ng = isNaN(n) || n < 0;
    bad = setErr(k, ng ? ERR.amount : "") || bad;
    d[k] = ng ? 0 : n;
  });

  if(bad){ // jump to the tab holding the first error
    const first = document.querySelector(".row.invalid");
    showTab(first.closest(".tabpanel").id.replace("tab-",""));
    const inp = first.querySelector("input:not([type=file])"); if(inp) inp.focus();
    return;
  }
  // Duplicate names are allowed, but ask once
  if(!dupConfirmed && employees.some(e => e.id !== editId && e.name.trim().toLowerCase() === d.name.toLowerCase())){
    showTab("emp"); showWarn("An employee with this name already exists. Press the save button again to continue anyway."); dupConfirmed = true; return;
  }
  if(editId){ // EDIT MODE: save the changes and log them in the history
    const old = employees.find(e => e.id === editId), changes = diffOf(old, d);
    if(!changes.length){ showWarn("Nothing was changed, so there is nothing to save."); return; }
    Object.assign(old, d); addHistory(old, changes); save(); newestId = old.id;
    resetForm(); $("search").value = ""; showTab("list"); render(); return;
  }
  const emp = Object.assign({id:"e"+Date.now()+Math.random().toString(36).slice(2,6), empId:nextId()}, d);
  addHistory(emp, [], "Employee added");
  employees.push(emp); save(); newestId = emp.id;
  resetForm(); $("search").value = ""; showTab("list"); render();
});

/* ============ LIST ============ */
function render(){
  $("count").textContent = employees.length;
  $("empId").value = $("empId").value || nextId();
  const L = $("search").value.trim().toLowerCase();
  const list = employees.filter(e => !L || e.name.trim().toLowerCase().startsWith(L)).sort((a,b) => a.name.localeCompare(b.name));
  $("note").textContent = L ? `${list.length} found for "${L.toUpperCase()}"` : `Showing all ${list.length}`;

  if(!list.length){
    $("cards").innerHTML = `<div class="empty"><div class="big">🔍</div><p>No employee found${L ? ` whose name starts with "${esc(L.toUpperCase())}"` : ""}.</p><p>Try another letter or add a new employee.</p></div>`;
    return;
  }
  $("cards").innerHTML = list.map(e => {
    const links = SOCIALS.filter(([k]) => e.social && e.social[k]).map(([k,i,l]) =>
      `<a href="${esc(e.social[k])}" target="_blank" rel="noopener noreferrer" title="${l}" aria-label="${l} profile of ${esc(e.name)}">${i}</a>`).join("");
    return `<article class="card ${e.id===newestId?"new":""}">
      <div class="avatar">${e.photo ? `<img src="${esc(e.photo)}" alt="Photo of ${esc(e.name)}">` : `<span aria-hidden="true">${esc(e.name.trim().charAt(0).toUpperCase())}</span>`}</div>
      <h3>${esc(e.name)}</h3>
      <div class="sub">${esc(e.empId||"")}${e.designation ? " · "+esc(e.designation) : ""}</div>
      ${e.department ? `<div class="line">🏢 ${esc(e.department)}</div>` : ""}
      <div class="line">🎓 ${esc(e.education)}</div>
      <div class="line">📅 Joined: ${fmtDate(e.joinDate)}</div>
      ${e.phone ? `<div class="line">📞 ${esc(e.phone)}</div>` : ""}
      ${e.email ? `<div class="line">✉️ ${esc(e.email)}</div>` : ""}
      <div class="line">💰 Salary: ${money(totalOf(e))}</div>
      <div class="social">${links || '<span class="none">No social links</span>'}</div>
      <div class="btn-row">
        <button class="btn" data-edit="${esc(e.id)}">✏️ Edit</button>
        <button class="btn" data-hist="${esc(e.id)}">🕘 History (${(e.history||[]).filter(h => h.changes.length).length})</button>
        <button class="btn" data-photo="${esc(e.id)}">📷 Photo</button>
        <button class="btn danger" data-del="${esc(e.id)}">Remove</button></div>
    </article>`;
  }).join("");
  newestId = null;
}
$("search").addEventListener("input", render);

$("cards").addEventListener("click", ev => {
  const ed = ev.target.closest("[data-edit]");
  if(ed){ startEdit(ed.dataset.edit); return; }
  const hi = ev.target.closest("[data-hist]");
  if(hi){ showHistory(hi.dataset.hist); return; }
  const p = ev.target.closest("[data-photo]");
  if(p){ cardPhotoId = p.dataset.photo; $("cardPhotoInput").click(); return; }
  const b = ev.target.closest("[data-del]"); if(!b) return;
  const emp = employees.find(e => e.id === b.dataset.del); if(!emp) return;
  delId = emp.id;
  $("delText").textContent = `Do you want to remove ${emp.name}? This cannot be undone.`;
  $("delOverlay").classList.add("open");
});
$("confirmDel").addEventListener("click", () => {
  const wasEditing = editId === delId;
  employees = employees.filter(e => e.id !== delId); save(); delId = null;
  $("delOverlay").classList.remove("open");
  if(wasEditing) resetForm(); else if(!editId) $("empId").value = nextId();
  render();
});
const closeDel = () => { delId = null; $("delOverlay").classList.remove("open"); };
$("cancelDel").addEventListener("click", closeDel);
$("delOverlay").addEventListener("click", ev => { if(ev.target.id === "delOverlay") closeDel(); });
document.addEventListener("keydown", ev => { if(ev.key === "Escape"){ closeDel(); $("histOverlay").classList.remove("open"); } });

/* ============ START ============ */
employees = load(); save();
resetForm(); render(); showTab("emp");
