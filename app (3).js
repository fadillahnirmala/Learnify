// 1. Ganti nilai di bawah dengan konfigurasi dari Firebase Console:
//    Project settings > General > Your apps > Web app > SDK setup and configuration (Config).
//    Nilai ini aman berada di frontend. Keamanan data diatur oleh firestore.rules.
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCyDUjvLkIc6oTC-HbADzQnHIU7G-z2S1A",
  authDomain: "learnify-584f5.firebaseapp.com",
  projectId: "learnify-584f5",
  storageBucket: "learnify-584f5.firebasestorage.app",
  messagingSenderId: "836169144482",
  appId: "1:836169144482:web:4da79b6c034de7562d1ffb"
};

const SUBJECTS = [
  ["Matematika","📐"],["Bahasa Indonesia","📖"],["Bahasa Inggris","🔤"],["IPA","🔬"],["IPS","🌏"],
  ["Informatika","💻"],["Pendidikan Pancasila","🇮🇩"],["Pendidikan Agama dan Budi Pekerti","🕌"],
  ["PJOK","⚽"],["Seni Budaya","🎨"],["Prakarya","🧵"]
];
let auth = null, db = null, currentUser = null, currentProfile = null, authMode = "login", signingUp = false;
let activeQuiz = [], quizIndex = 0, quizAnswers = [];

function firebaseReady(){return !!db}
function initFirebase(){
  if(!window.firebase || FIREBASE_CONFIG.apiKey.startsWith("ISI_")) return;
  firebase.initializeApp(FIREBASE_CONFIG);
  auth = firebase.auth();
  db = firebase.firestore();
  auth.onAuthStateChanged(user=>{
    if(user){ if(!signingUp) loadUser(user); }
    else { currentUser=null; currentProfile=null; updateNav(); }
  });
}
function ts(){return firebase.firestore.FieldValue.serverTimestamp()}
function toDate(v){return v&&v.toDate?v.toDate():new Date()}
function authMessage(err){
  const map={
    "auth/invalid-email":"Format email tidak valid.",
    "auth/missing-password":"Password belum diisi.",
    "auth/weak-password":"Password minimal 6 karakter.",
    "auth/email-already-in-use":"Email ini sudah terdaftar. Silakan masuk.",
    "auth/invalid-credential":"Email atau password salah.",
    "auth/user-not-found":"Email atau password salah.",
    "auth/wrong-password":"Email atau password salah.",
    "auth/too-many-requests":"Terlalu banyak percobaan. Coba lagi beberapa menit lagi.",
    "auth/network-request-failed":"Koneksi internet bermasalah.",
    "auth/operation-not-allowed":"Login Email/Password belum diaktifkan di Firebase Authentication."
  };
  return map[err.code]||err.message;
}
function toast(message){const el=document.getElementById("toast");el.textContent=message;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),3300)}
function showPage(name){
  document.querySelectorAll(".page").forEach(p=>p.classList.remove("active"));
  const page=document.getElementById(name+"Page"); if(page) page.classList.add("active");
  document.querySelector(".main-nav").classList.remove("open");
  window.scrollTo({top:0,behavior:"smooth"});
  if(name==="courses") loadCourses(); if(name==="materials") loadMaterials(); if(name==="dashboard") loadDashboard();
}
function renderSubjects(){
  const html=SUBJECTS.map(([name,icon])=>`<div class="subject-chip"><div class="subject-icon">${icon}</div><b>${name}</b></div>`).join("");
  document.getElementById("homeSubjects").innerHTML=html;
  ["materialSubject","quizSubject"].forEach(id=>{const el=document.getElementById(id);el.innerHTML=(id==="materialSubject"?'<option value="">Semua mata pelajaran</option>':"")+SUBJECTS.map(([n])=>`<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join("");});
}
function escapeHtml(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function selectGrade(grade){document.getElementById("gradeFilter").value=grade;showPage("courses")}
function updateNav(){
  const box=document.getElementById("navActions");
  if(currentUser){box.innerHTML=`<button class="btn btn-ghost" onclick="showPage('dashboard')">Dashboard</button><button class="btn btn-primary" onclick="logout()">Keluar</button>`;}
  else box.innerHTML=`<button class="btn btn-ghost" onclick="openAuth('login')">Masuk</button><button class="btn btn-primary" onclick="openAuth('signup')">Daftar Gratis</button>`;
}
async function loadUser(user){
  if(!firebaseReady())return;
  currentUser=user;
  try{
    const snap=await db.collection("users").doc(user.uid).get();
    currentProfile=snap.exists?{id:user.uid,...snap.data()}:{id:user.uid,full_name:user.displayName||"Siswa",grade:7,role:"student"};
  }catch(error){console.error(error);toast("Profil belum dapat dimuat.");currentProfile={id:user.uid,full_name:"Siswa",grade:7,role:"student"}}
  updateNav();
}
function openAuth(mode){authMode=mode;updateAuthModal();document.getElementById("authModal").classList.add("show")}
function closeAuth(){document.getElementById("authModal").classList.remove("show")}
function toggleAuthMode(){authMode=authMode==="login"?"signup":"login";updateAuthModal()}
function updateAuthModal(){
  const signup=authMode==="signup";
  document.getElementById("authTitle").textContent=signup?"Buat akun Learnify":"Masuk ke akunmu";
  document.getElementById("authDescription").textContent=signup?"Daftar gratis dan mulai perjalanan belajarmu.":"Lanjutkan perjalanan belajarmu.";
  document.getElementById("signupFields").classList.toggle("hidden",!signup);
  document.getElementById("authName").required=signup;
  document.getElementById("authSwitchText").textContent=signup?"Sudah punya akun?":"Belum punya akun?";
  document.getElementById("authSwitchButton").textContent=signup?"Masuk":"Daftar sekarang";
  document.getElementById("authSubmit").textContent=signup?"Daftar":"Masuk";
}
async function submitAuth(event){
  event.preventDefault();
  if(!firebaseReady()){toast("Isi konfigurasi Firebase di app.js terlebih dahulu.");return}
  const email=document.getElementById("authEmail").value.trim(),password=document.getElementById("authPassword").value;
  try{
    if(authMode==="signup"){
      const full_name=document.getElementById("authName").value.trim(),grade=Number(document.getElementById("authGrade").value);
      signingUp=true;
      const cred=await auth.createUserWithEmailAndPassword(email,password);
      await cred.user.updateProfile({displayName:full_name});
      await db.collection("users").doc(cred.user.uid).set({full_name,grade,role:"student",created_at:ts()});
      signingUp=false;
      await loadUser(cred.user);
    }else{
      const cred=await auth.signInWithEmailAndPassword(email,password);
      await loadUser(cred.user);
    }
  }catch(error){signingUp=false;toast(authMessage(error));return}
  closeAuth();toast(authMode==="signup"?"Akun berhasil dibuat!":"Berhasil masuk.");showPage("dashboard");
}
async function logout(){if(auth)await auth.signOut();currentUser=null;currentProfile=null;updateNav();showPage("home");toast("Kamu sudah keluar.")}
function requireLogin(){if(!currentUser){openAuth("login");toast("Masuk terlebih dahulu untuk menggunakan fitur ini.");return false}return true}

async function loadCourses(){
  const grade=Number(document.getElementById("gradeFilter").value);
  document.getElementById("courseGrid").innerHTML=SUBJECTS.map(([name,icon])=>`<button class="course-card" onclick="openSubject('${encodeURIComponent(name)}',${grade})"><span class="course-icon">${icon}</span><b>${name}</b><small>Kelas ${grade} SMP · Lihat materi dan latihan →</small></button>`).join("");
}
async function openSubject(encoded,grade){
  const subject=decodeURIComponent(encoded);document.getElementById("materialGrade").value=grade;document.getElementById("materialSubject").value=subject;showPage("materials");
}

// Data bawaan: dipakai otomatis kalau Firestore belum berisi materi/soal, supaya siswa langsung bisa belajar.
function builtinMaterials(grade,subject){
  return SEED_MATERIALS.map(([subj,summary,content],i)=>({id:`seed-${i}-${grade}`,grade,subject:subj,chapter:"Bab 1 · Pengantar",title:`${subj} Kelas ${grade} — Pengantar`,summary,content:content+"\n\nCatatan belajar:\nBacalah materi, tuliskan istilah penting, lalu diskusikan contoh penerapannya dengan guru."})).filter(m=>!subject||m.subject===subject);
}
function builtinQuestions(grade,subject){
  return SEED_QUESTIONS.filter(r=>r[0]===grade&&r[1]===subject).map(([g,subj,q,a,b,c,d,correct,explain],i)=>({id:`seed-${g}-${i}`,grade:g,subject:subj,question_text:q,option_a:a,option_b:b,option_c:c,option_d:d,correct_option:correct,explanation:explain,is_active:true}));
}
async function loadMaterials(){
  const list=document.getElementById("materialList");
  if(!firebaseReady()){list.innerHTML='<div class="empty-state">Hubungkan Firebase di app.js dan publikasikan firestore.rules untuk menampilkan materi.</div>';return}
  const grade=Number(document.getElementById("materialGrade").value),subject=document.getElementById("materialSubject").value;
  let query=db.collection("materials").where("grade","==",grade);
  if(subject)query=query.where("subject","==",subject);
  let data;
  try{const snap=await query.get();data=snap.docs.map(d=>({id:d.id,...d.data()}))}
  catch(error){console.warn(error);data=[]}
  if(!data.length)data=builtinMaterials(grade,subject);
  data.sort((a,b)=>a.subject.localeCompare(b.subject)||String(a.chapter).localeCompare(String(b.chapter)));
  if(!data.length){list.innerHTML='<div class="empty-state">Belum ada materi untuk pilihan ini. Guru dapat menambahkan materi melalui dashboard guru.</div>';return}
  list.innerHTML=data.map(m=>`<article class="material-card"><div class="material-icon">📘</div><div><h3>${escapeHtml(m.title)}</h3><p>${escapeHtml(m.subject)} · Kelas ${m.grade} · ${escapeHtml(m.chapter||"Materi")}</p><p>${escapeHtml(m.summary||"Pelajari materi berikut.")}</p><button class="text-link" onclick="readMaterial('${m.id}')">Baca materi →</button></div></article>`).join("");
}
async function readMaterial(id){
  let data;
  if(String(id).startsWith("seed-")){const [,i,g]=id.split("-");data=builtinMaterials(Number(g),"")[Number(i)]}
  else{
    try{const snap=await db.collection("materials").doc(id).get();if(!snap.exists){toast("Materi tidak ditemukan.");return}data=snap.data()}
    catch(error){toast(error.message);return}
  }
  if(!data){toast("Materi tidak ditemukan.");return}
  document.getElementById("contentModalBody").innerHTML=`<div class="eyebrow">${escapeHtml(data.subject)} · KELAS ${data.grade}</div><h2>${escapeHtml(data.title)}</h2><p style="color:#8a91a1;font-size:12px">${escapeHtml(data.chapter||"")}</p><div class="content-body">${escapeHtml(data.content||data.summary||"Materi belum memiliki isi.")}</div>`;
  document.getElementById("contentModal").classList.add("show");
}
function closeContent(){document.getElementById("contentModal").classList.remove("show")}

async function startQuiz(){
  if(!requireLogin())return;
  const grade=Number(document.getElementById("quizGrade").value),subject=document.getElementById("quizSubject").value;
  const area=document.getElementById("quizArea");area.innerHTML='<div class="empty-state">Memuat soal...</div>';
  let data;
  try{
    const snap=await db.collection("questions").where("grade","==",grade).where("subject","==",subject).where("is_active","==",true).get();
    data=snap.docs.map(d=>({id:d.id,...d.data()}));
  }catch(error){console.warn(error);data=[]}
  if(!data.length)data=builtinQuestions(grade,subject);
  if(!data.length){area.innerHTML='<div class="empty-state">Belum ada soal untuk mata pelajaran ini. Guru dapat menambahkan soal melalui dashboard guru.</div>';return}
  for(let i=data.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[data[i],data[j]]=[data[j],data[i]]}
  activeQuiz=data.slice(0,10);quizIndex=0;quizAnswers=Array(activeQuiz.length).fill(null);renderQuestion();
}
function renderQuestion(){
  const q=activeQuiz[quizIndex],letters=["a","b","c","d"],progress=(quizIndex/activeQuiz.length)*100;
  document.getElementById("quizArea").innerHTML=`<div class="panel quiz-card"><div style="display:flex;justify-content:space-between;font-size:12px;color:#7a8496"><b>${escapeHtml(q.subject||"Latihan Soal")}</b><span>Soal ${quizIndex+1} dari ${activeQuiz.length}</span></div><div class="quiz-progress"><span style="width:${progress}%"></span></div><div class="quiz-question">${escapeHtml(q.question_text)}</div>${letters.map(l=>`<button class="answer-option ${quizAnswers[quizIndex]===l.toUpperCase()?"selected":""}" onclick="chooseAnswer('${l.toUpperCase()}')"><b style="color:#6547e8;margin-right:10px">${l.toUpperCase()}.</b>${escapeHtml(q["option_"+l])}</button>`).join("")}<div style="display:flex;justify-content:flex-end;margin-top:20px"><button class="btn btn-primary" onclick="nextQuestion()">${quizIndex===activeQuiz.length-1?"Selesai & Lihat Nilai":"Soal Berikutnya →"}</button></div></div>`;
}
function chooseAnswer(letter){quizAnswers[quizIndex]=letter;renderQuestion()}
async function nextQuestion(){
  if(!quizAnswers[quizIndex]){toast("Pilih salah satu jawaban terlebih dahulu.");return}
  if(quizIndex<activeQuiz.length-1){quizIndex++;renderQuestion();return}
  const grade=Number(document.getElementById("quizGrade").value),subject=document.getElementById("quizSubject").value;
  const review=activeQuiz.map((q,i)=>({question_text:q.question_text,userAnswer:quizAnswers[i],correct_option:q.correct_option,explanation:q.explanation}));
  const total=review.length,correct=review.filter(r=>r.userAnswer===r.correct_option).length,score=Math.round(correct/total*100);
  try{
    await db.collection("quiz_results").add({student_id:currentUser.uid,grade,subject,score,total_questions:total,correct_answers:correct,created_at:ts()});
  }catch(error){toast("Nilai gagal disimpan: "+error.message);return}
  document.getElementById("quizArea").innerHTML=`<div class="panel quiz-card" style="text-align:center"><div style="font-size:42px">🎉</div><div class="eyebrow">KUIS SELESAI</div><div class="result-score">${score}</div><h2>Nilai kamu</h2><p style="color:#7a8496">${correct} dari ${total} jawaban benar.</p><button class="btn btn-primary" onclick="showQuizReview()">Lihat Pembahasan</button> <button class="btn btn-light" onclick="startQuiz()">Coba Lagi</button></div>`;
  window.lastQuizReview=review;
}
function showQuizReview(){
  const rows=window.lastQuizReview||[];
  document.getElementById("quizArea").innerHTML=`<div class="panel quiz-card"><h2>Pembahasan jawaban</h2>${rows.map((q,i)=>`<div style="padding:15px 0;border-bottom:1px solid #eee"><b>${i+1}. ${escapeHtml(q.question_text)}</b><p style="font-size:12px">Jawaban kamu: ${escapeHtml(q.userAnswer||"-")} · Kunci: ${escapeHtml(q.correct_option)}</p><p style="font-size:12px;color:#718096">${escapeHtml(q.explanation||"Terus berlatih agar semakin paham.")}</p></div>`).join("")}<button class="btn btn-light" style="margin-top:15px" onclick="showPage('dashboard')">Lihat dashboard</button></div>`;
}
async function loadDashboard(){
  const title=document.getElementById("dashboardTitle"),sub=document.getElementById("dashboardSubtitle"),box=document.getElementById("dashboardContent");
  if(!requireLogin()){box.innerHTML="";return}
  const isTeacher=currentProfile?.role==="teacher";
  title.textContent=isTeacher?"Dashboard Guru":`Halo, ${currentProfile?.full_name||"Siswa"}!`;
  sub.textContent=isTeacher?"Kelola materi, soal, dan pantau hasil belajar.":"Terus tingkatkan progres belajarmu hari ini.";
  if(isTeacher){
    box.innerHTML=`<div class="teacher-tools"><button class="btn btn-primary" onclick="openAddMaterial()">＋ Tambah Materi</button><button class="btn btn-light" onclick="openAddQuestion()">＋ Tambah Soal</button><button class="btn btn-light" onclick="seedSampleData()">Isi data contoh</button></div><div class="panel"><h3>Materi yang tersedia</h3><div id="teacherMaterials">Memuat...</div></div><div class="panel" style="margin-top:18px"><h3>Hasil kuis siswa</h3><div id="teacherResults">Memuat...</div></div>`;
    loadTeacherData();
  }else{
    let results=[];
    try{
      const snap=await db.collection("quiz_results").where("student_id","==",currentUser.uid).get();
      results=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>toDate(b.created_at)-toDate(a.created_at)).slice(0,20);
    }catch(error){toast(error.message)}
    const count=results.length,avg=count?Math.round(results.reduce((s,r)=>s+r.score,0)/count):0,best=count?Math.max(...results.map(r=>r.score)):0;
    box.innerHTML=`<div class="dashboard-grid"><div class="metric"><span>Kuis dikerjakan</span><b>${count}</b></div><div class="metric"><span>Rata-rata nilai</span><b>${avg}</b></div><div class="metric"><span>Nilai tertinggi</span><b>${best}</b></div></div><div class="panel"><h3>Riwayat kuis</h3>${count?`<div class="table-wrap"><table class="result-table"><thead><tr><th>Mata pelajaran</th><th>Kelas</th><th>Nilai</th><th>Tanggal</th></tr></thead><tbody>${results.map(r=>`<tr><td>${escapeHtml(r.subject)}</td><td>${r.grade}</td><td><b>${r.score}</b></td><td>${toDate(r.created_at).toLocaleDateString("id-ID")}</td></tr>`).join("")}</tbody></table></div>`:'<div class="empty-state">Belum ada hasil kuis. Yuk mulai latihan!</div>'}</div><div class="teacher-tools"><button class="btn btn-primary" onclick="showPage('materials')">Pelajari Materi</button><button class="btn btn-light" onclick="showPage('quiz')">Kerjakan Kuis</button></div>`;
  }
}
async function loadTeacherData(){
  let materials=[],results=[];
  try{
    const [mSnap,rSnap]=await Promise.all([db.collection("materials").get(),db.collection("quiz_results").get()]);
    materials=mSnap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>toDate(b.created_at)-toDate(a.created_at)).slice(0,30);
    results=rSnap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>toDate(b.created_at)-toDate(a.created_at)).slice(0,30);
  }catch(error){toast(error.message)}
  const m=document.getElementById("teacherMaterials"),r=document.getElementById("teacherResults");
  if(m)m.innerHTML=materials.length?`<div class="table-wrap"><table class="result-table"><tr><th>Materi</th><th>Mapel</th><th>Kelas</th><th></th></tr>${materials.map(x=>`<tr><td>${escapeHtml(x.title)}</td><td>${escapeHtml(x.subject)}</td><td>${x.grade}</td><td><button class="text-link" onclick="deleteMaterial('${x.id}')">Hapus</button></td></tr>`).join("")}</table></div>`:'<div class="empty-state">Belum ada materi. Klik "Isi data contoh" untuk mengisi materi dan soal awal.</div>';
  if(r)r.innerHTML=results.length?`<div class="table-wrap"><table class="result-table"><tr><th>ID siswa</th><th>Mapel</th><th>Kelas</th><th>Nilai</th></tr>${results.map(x=>`<tr><td>${escapeHtml(String(x.student_id).slice(0,8))}…</td><td>${escapeHtml(x.subject)}</td><td>${x.grade}</td><td>${x.score}</td></tr>`).join("")}</table></div>`:'<div class="empty-state">Belum ada hasil kuis.</div>';
}
function teacherOnly(){if(!requireLogin())return false;if(currentProfile?.role!=="teacher"){toast("Fitur ini hanya untuk akun guru.");return false}return true}
async function openAddMaterial(){
  if(!teacherOnly())return;
  document.getElementById("contentModalBody").innerHTML=`<h2>Tambah materi</h2><form onsubmit="saveMaterial(event)"><div class="field"><label>Kelas</label><select id="newMatGrade"><option>7</option><option>8</option><option>9</option></select></div><div class="field"><label>Mata pelajaran</label><select id="newMatSubject">${SUBJECTS.map(([n])=>`<option>${escapeHtml(n)}</option>`).join("")}</select></div><div class="field"><label>Bab / topik</label><input id="newMatChapter" required></div><div class="field"><label>Judul materi</label><input id="newMatTitle" required></div><div class="field"><label>Ringkasan</label><textarea id="newMatSummary" rows="2" style="width:100%;padding:12px;border:1px solid #e9ecf4;border-radius:10px"></textarea></div><div class="field"><label>Isi materi</label><textarea id="newMatContent" rows="7" required style="width:100%;padding:12px;border:1px solid #e9ecf4;border-radius:10px"></textarea></div><button class="btn btn-primary btn-full">Simpan materi</button></form>`;
  document.getElementById("contentModal").classList.add("show");
}
async function saveMaterial(e){
  e.preventDefault();if(!teacherOnly())return;
  const row={grade:Number(document.getElementById("newMatGrade").value),subject:document.getElementById("newMatSubject").value,chapter:document.getElementById("newMatChapter").value,title:document.getElementById("newMatTitle").value,summary:document.getElementById("newMatSummary").value,content:document.getElementById("newMatContent").value,created_by:currentUser.uid,created_at:ts()};
  try{await db.collection("materials").add(row)}catch(error){toast(error.message);return}
  closeContent();toast("Materi berhasil ditambahkan.");loadDashboard();
}
async function openAddQuestion(){
  if(!teacherOnly())return;
  document.getElementById("contentModalBody").innerHTML=`<h2>Tambah soal kuis</h2><form onsubmit="saveQuestion(event)"><div class="field"><label>Kelas</label><select id="newQGrade"><option>7</option><option>8</option><option>9</option></select></div><div class="field"><label>Mata pelajaran</label><select id="newQSubject">${SUBJECTS.map(([n])=>`<option>${escapeHtml(n)}</option>`).join("")}</select></div><div class="field"><label>Pertanyaan</label><textarea id="newQText" rows="3" required style="width:100%;padding:12px;border:1px solid #e9ecf4;border-radius:10px"></textarea></div>${["A","B","C","D"].map(l=>`<div class="field"><label>Opsi ${l}</label><input id="newQ${l}" required></div>`).join("")}<div class="field"><label>Kunci jawaban</label><select id="newQAnswer"><option>A</option><option>B</option><option>C</option><option>D</option></select></div><div class="field"><label>Pembahasan</label><textarea id="newQExplanation" rows="2" style="width:100%;padding:12px;border:1px solid #e9ecf4;border-radius:10px"></textarea></div><button class="btn btn-primary btn-full">Simpan soal</button></form>`;
  document.getElementById("contentModal").classList.add("show");
}
async function saveQuestion(e){
  e.preventDefault();if(!teacherOnly())return;
  const row={grade:Number(document.getElementById("newQGrade").value),subject:document.getElementById("newQSubject").value,question_text:document.getElementById("newQText").value,option_a:document.getElementById("newQA").value,option_b:document.getElementById("newQB").value,option_c:document.getElementById("newQC").value,option_d:document.getElementById("newQD").value,correct_option:document.getElementById("newQAnswer").value,explanation:document.getElementById("newQExplanation").value,is_active:true,created_by:currentUser.uid,created_at:ts()};
  try{await db.collection("questions").add(row)}catch(error){toast(error.message);return}
  closeContent();toast("Soal berhasil ditambahkan.");
}
async function deleteMaterial(id){
  if(!teacherOnly())return;
  if(!window.confirm("Hapus materi ini?"))return;
  try{await db.collection("materials").doc(id).delete()}catch(error){toast(error.message);return}
  toast("Materi dihapus.");loadDashboard();
}

// Data contoh: 1 materi per mata pelajaran untuk tiap kelas (33 materi) dan bank soal 10 soal per mapel per kelas (330 soal).
const SEED_MATERIALS=[
  ["Matematika","Bilangan, pola, dan pemecahan masalah","Matematika membantu kita mengenali pola, menghitung, mengukur, dan menyelesaikan masalah secara logis. Mulailah dengan memahami informasi yang diketahui, menentukan hal yang ditanyakan, memilih strategi, lalu memeriksa hasil."],
  ["Bahasa Indonesia","Memahami teks dan menyampaikan gagasan","Bahasa Indonesia digunakan untuk memahami informasi dan menyampaikan gagasan secara lisan maupun tulisan. Perhatikan tujuan teks, gagasan utama, informasi pendukung, pilihan kata, serta struktur paragraf."],
  ["Bahasa Inggris","Vocabulary and simple communication","Bahasa Inggris dipelajari untuk memahami dan menyampaikan pesan sederhana. Mulailah dengan kosakata sehari-hari, ungkapan salam, perkenalan, instruksi, dan kalimat sesuai konteks."],
  ["IPA","Mengamati alam dan melakukan penyelidikan","Ilmu Pengetahuan Alam mempelajari makhluk hidup, benda, energi, bumi, dan gejala alam. Penyelidikan ilmiah dilakukan melalui pengamatan, pertanyaan, dugaan, percobaan yang aman, pencatatan data, dan kesimpulan."],
  ["IPS","Memahami masyarakat dan lingkungan","Ilmu Pengetahuan Sosial membantu memahami hubungan manusia dengan lingkungan dan masyarakat. Topiknya dapat mencakup ruang, sejarah, kegiatan ekonomi, interaksi sosial, serta perubahan dalam kehidupan."],
  ["Informatika","Berpikir komputasional dan teknologi digital","Informatika mempelajari cara menyelesaikan masalah secara terstruktur serta memahami sistem komputer dan teknologi digital. Gunakan teknologi secara aman, bertanggung jawab, dan kritis."],
  ["Pendidikan Pancasila","Pancasila dan kehidupan berbangsa","Pendidikan Pancasila mengajak peserta didik memahami nilai Pancasila, aturan, hak dan kewajiban, keberagaman, serta kehidupan demokratis. Terapkan sikap saling menghormati dalam keseharian."],
  ["Pendidikan Agama dan Budi Pekerti","Nilai kebaikan dan perilaku terpuji","Pembelajaran agama dan budi pekerti menumbuhkan pemahaman nilai spiritual, tanggung jawab, kejujuran, kepedulian, dan sikap menghargai sesama sesuai agama dan keyakinan masing-masing."],
  ["PJOK","Kebugaran dan pola hidup sehat","PJOK mengembangkan pengetahuan dan keterampilan gerak, kebugaran, kerja sama, serta kebiasaan hidup sehat. Lakukan aktivitas fisik sesuai kemampuan dan arahan guru dengan memperhatikan keselamatan."],
  ["Seni Budaya","Apresiasi dan ekspresi seni","Seni Budaya mengajak peserta didik mengamati, mengapresiasi, dan mengekspresikan ide melalui karya seni. Kenali unsur, teknik, proses berkarya, serta keragaman seni di lingkungan sekitar."],
  ["Prakarya","Kreativitas dan proses berkarya","Prakarya melatih kreativitas melalui perencanaan, pemilihan bahan, proses pembuatan, evaluasi, dan penyajian produk. Utamakan keselamatan dan pemanfaatan bahan secara bijak."]
];
// Bank soal lengkap: 10 soal per mata pelajaran untuk setiap kelas (7, 8, 9) = 330 soal.
// Format tiap soal: [pertanyaan, opsi A, opsi B, opsi C, opsi D, kunci, pembahasan]
const QUESTION_BANK={
  7:{
    "Matematika":[
      ["Hasil dari -8 + 15 - (-3) adalah...","4","10","20","-10","B","-8 + 15 = 7, lalu 7 - (-3) = 7 + 3 = 10."],
      ["Suhu di suatu tempat -5°C, kemudian naik 12°C. Suhu sekarang adalah...","-17°C","-7°C","7°C","17°C","C","-5 + 12 = 7, jadi suhunya 7°C."],
      ["Bentuk paling sederhana dari 18/24 adalah...","3/4","2/3","6/8","9/12","A","FPB dari 18 dan 24 adalah 6, sehingga 18/24 = 3/4."],
      ["Hasil dari 2/3 × 3/5 adalah...","5/8","6/8","1/3","2/5","D","2/3 × 3/5 = 6/15 = 2/5."],
      ["Bilangan desimal 0,25 jika diubah ke persen menjadi...","2,5%","25%","0,25%","250%","B","0,25 × 100% = 25%."],
      ["Penyelesaian dari persamaan 3x + 5 = 20 adalah...","x = 3","x = 4","x = 5","x = 6","C","3x = 20 - 5 = 15, sehingga x = 15 : 3 = 5."],
      ["Bentuk sederhana dari 4a + 3b - 2a + b adalah...","2a + 4b","6a + 4b","2a + 2b","6a + 2b","A","Kelompokkan suku sejenis: (4a - 2a) + (3b + b) = 2a + 4b."],
      ["Perbandingan uang Ani dan Budi adalah 2 : 3. Jika jumlah uang mereka Rp50.000, uang Ani adalah...","Rp15.000","Rp20.000","Rp25.000","Rp30.000","B","Uang Ani = 2/5 × Rp50.000 = Rp20.000."],
      ["Pelurus (suplemen) dari sudut 65° adalah...","25°","35°","90°","115°","D","Sudut berpelurus berjumlah 180°, jadi 180° - 65° = 115°."],
      ["Jumlah besar sudut dalam sebuah segitiga adalah...","90°","120°","180°","360°","C","Jumlah ketiga sudut dalam segitiga selalu 180°."]
    ],
    "Bahasa Indonesia":[
      ["Teks yang menggambarkan suatu objek secara rinci sehingga pembaca seolah-olah melihat langsung disebut teks...","narasi","prosedur","deskripsi","eksposisi","C","Teks deskripsi melukiskan objek secara detail agar pembaca dapat membayangkannya."],
      ["Ciri kebahasaan yang menonjol dalam teks prosedur adalah...","menggunakan kalimat perintah","menggunakan majas","berisi dialog tokoh","berisi rima","A","Teks prosedur banyak memakai kalimat perintah seperti “potonglah” dan “campurkan”."],
      ["Ciri khas cerita fantasi adalah...","berdasarkan fakta ilmiah","mengandung hal-hal ajaib atau di luar nalar","berisi langkah kerja","berisi data statistik","B","Cerita fantasi memuat keajaiban, tokoh, atau peristiwa yang tidak ada di dunia nyata."],
      ["Paragraf yang kalimat utamanya terletak di awal paragraf disebut paragraf...","induktif","campuran","naratif","deduktif","D","Paragraf deduktif dimulai dengan gagasan utama, lalu diikuti penjelasan."],
      ["Majas pada kalimat “Angin berbisik di telingaku” adalah...","personifikasi","hiperbola","metafora","litotes","A","Personifikasi memberi sifat manusia (berbisik) pada benda mati (angin)."],
      ["Struktur cerita fantasi yang tepat adalah...","tesis – argumen – penegasan","orientasi – komplikasi – resolusi","tujuan – langkah – penutup","judul – isi – salam","B","Cerita fantasi diawali pengenalan, lalu konflik, dan diakhiri penyelesaian."],
      ["Sinonim (persamaan kata) dari “cerdas” adalah...","bodoh","rajin","pandai","malas","C","Cerdas bermakna sama dengan pandai."],
      ["Penulisan kata baku yang benar adalah...","aktifitas","praktek","resiko","aktivitas","D","Bentuk baku menurut KBBI adalah aktivitas, praktik, dan risiko."],
      ["Surat pribadi umumnya ditujukan kepada...","keluarga atau teman dengan bahasa akrab","instansi pemerintah dengan bahasa resmi","perusahaan untuk melamar kerja","kepala sekolah untuk izin resmi","A","Surat pribadi ditulis untuk orang dekat dengan bahasa yang santai dan akrab."],
      ["Puisi lama yang terdiri atas sampiran dan isi dengan rima a-b-a-b disebut...","syair","pantun","gurindam","puisi bebas","B","Pantun memiliki dua baris sampiran dan dua baris isi berima a-b-a-b."]
    ],
    "Bahasa Inggris":[
      ["The correct response to “Nice to meet you” is...","Good night","See you later","Nice to meet you too","I am sorry","C","We usually reply “Nice to meet you too”."],
      ["The day after Monday is...","Tuesday","Sunday","Thursday","Friday","A","The order is Monday, Tuesday, Wednesday, and so on."],
      ["My father's mother is my...","aunt","grandmother","sister","cousin","B","The mother of your father is your grandmother."],
      ["She ___ to school every day.","go","going","gone","goes","D","In simple present, subject “she” uses verb + s/es: goes."],
      ["“Lima belas” in English is...","fifteen","fifty","five","fiveteen","A","15 = fifteen, while 50 = fifty."],
      ["It is 07.30. In English we say it is...","seven o'clock","half past six","half past seven","a quarter to eight","C","07.30 is thirty minutes past seven: half past seven."],
      ["The opposite of “tall” is...","big","short","long","fat","B","Tall is the opposite of short."],
      ["Rina is my sister. ___ is a student.","She","He","They","We","A","We use “she” for a female person."],
      ["We borrow books at the...","canteen","hospital","market","library","D","A library is a place to read and borrow books."],
      ["I ___ a student of SMP Harapan.","is","am","are","be","B","The subject “I” uses “am”."]
    ],
    "IPA":[
      ["Satuan Internasional (SI) untuk besaran panjang adalah...","meter","kilogram","sekon","kelvin","A","Satuan SI untuk panjang adalah meter (m)."],
      ["Alat yang digunakan untuk mengukur massa benda adalah...","termometer","mistar","neraca","stopwatch","C","Massa diukur dengan neraca (timbangan)."],
      ["Perubahan wujud zat dari cair menjadi gas disebut...","membeku","menguap","mencair","mengembun","B","Menguap adalah perubahan wujud dari cair menjadi gas."],
      ["Contoh perubahan kimia adalah...","es mencair","air mendidih","gelas pecah","kertas terbakar","D","Kertas terbakar menghasilkan zat baru (abu dan gas), sehingga termasuk perubahan kimia."],
      ["Suhu 100°C jika dinyatakan dalam kelvin adalah...","373 K","273 K","100 K","212 K","A","K = °C + 273 = 100 + 273 = 373 K."],
      ["Unit struktural dan fungsional terkecil penyusun makhluk hidup adalah...","jaringan","sel","organ","sistem organ","B","Sel adalah unit terkecil kehidupan."],
      ["Organel yang hanya dimiliki sel tumbuhan dan tidak dimiliki sel hewan adalah...","inti sel dan mitokondria","membran sel dan ribosom","dinding sel dan kloroplas","sitoplasma dan vakuola kecil","C","Dinding sel dan kloroplas khas dimiliki sel tumbuhan."],
      ["Dalam rantai makanan, tumbuhan hijau berperan sebagai...","produsen","konsumen I","konsumen puncak","pengurai","A","Tumbuhan hijau membuat makanannya sendiri melalui fotosintesis sehingga disebut produsen."],
      ["Planet yang letaknya paling dekat dengan Matahari adalah...","Venus","Bumi","Mars","Merkurius","D","Urutan planet dari Matahari dimulai dari Merkurius."],
      ["Perpindahan kalor tanpa memerlukan zat perantara disebut...","konduksi","radiasi","konveksi","isolasi","B","Radiasi, contohnya panas Matahari sampai ke Bumi melalui ruang hampa."]
    ],
    "IPS":[
      ["Secara astronomis, Indonesia terletak di antara...","6° LU – 11° LS dan 95° BT – 141° BT","6° LS – 11° LU dan 95° BB – 141° BB","11° LU – 6° LS dan 90° BT – 145° BT","0° – 11° LS dan 100° BT – 141° BT","A","Indonesia terletak antara 6° LU – 11° LS dan 95° BT – 141° BT."],
      ["Akibat letak Indonesia yang dilalui garis khatulistiwa adalah...","memiliki empat musim","beriklim subtropis","beriklim tropis","bersalju sepanjang tahun","C","Wilayah di sekitar khatulistiwa beriklim tropis dengan panas sepanjang tahun."],
      ["Interaksi sosial yang mengarah pada persatuan, seperti kerja sama, disebut interaksi...","disosiatif","asosiatif","kontravensi","persaingan","B","Proses asosiatif (kerja sama, akomodasi, asimilasi) mendorong persatuan."],
      ["Fosil Pithecanthropus erectus di Trinil ditemukan oleh...","von Koenigswald","Ralph Mosley","Mohammad Hatta","Eugene Dubois","D","Eugene Dubois menemukan fosil Pithecanthropus erectus di Trinil, Ngawi, pada 1891."],
      ["Kegiatan menyalurkan barang dari produsen ke konsumen disebut...","distribusi","produksi","konsumsi","investasi","A","Distribusi adalah kegiatan menyalurkan barang atau jasa kepada konsumen."],
      ["Contoh kebutuhan sekunder adalah...","makanan","pakaian","televisi","rumah","C","Televisi melengkapi kebutuhan pokok sehingga termasuk kebutuhan sekunder."],
      ["Masa praaksara adalah masa ketika manusia belum mengenal...","api","tulisan","alat batu","bercocok tanam","B","Praaksara berarti masa sebelum manusia mengenal tulisan."],
      ["Pada peta berskala 1 : 100.000, jarak dua kota 5 cm. Jarak sebenarnya adalah...","500 m","50 km","0,5 km","5 km","D","5 cm × 100.000 = 500.000 cm = 5 km."],
      ["Contoh sumber daya alam yang dapat diperbarui adalah...","hutan","minyak bumi","batu bara","emas","A","Hutan dapat dipulihkan melalui penanaman kembali."],
      ["Kelangkaan terjadi karena...","barang tersedia melimpah","kebutuhan manusia terbatas","kebutuhan manusia tidak terbatas, sedangkan alat pemuasnya terbatas","semua orang memiliki uang","C","Ketidakseimbangan antara kebutuhan yang tak terbatas dan sumber daya yang terbatas menimbulkan kelangkaan."]
    ],
    "Informatika":[
      ["Memecah masalah besar menjadi bagian-bagian kecil yang lebih mudah diselesaikan disebut...","dekomposisi","abstraksi","algoritma","debugging","A","Dekomposisi adalah salah satu fondasi berpikir komputasional."],
      ["Mengabaikan detail yang tidak penting dan fokus pada informasi utama disebut...","pengenalan pola","dekomposisi","abstraksi","enkripsi","C","Abstraksi menyaring informasi yang relevan saja."],
      ["Contoh perangkat output adalah...","keyboard","printer","mouse","scanner","B","Printer mengeluarkan hasil olahan data dalam bentuk cetakan."],
      ["Ekstensi file dokumen yang dibuat dengan Microsoft Word adalah...",".xlsx",".pptx",".jpg",".docx","D",".docx adalah format dokumen pengolah kata Word."],
      ["1 byte sama dengan...","8 bit","2 bit","10 bit","1.024 bit","A","1 byte terdiri atas 8 bit."],
      ["Tombol pintas (shortcut) untuk menyalin teks adalah...","Ctrl + V","Ctrl + X","Ctrl + C","Ctrl + Z","C","Ctrl + C = copy, Ctrl + V = paste, Ctrl + X = cut, Ctrl + Z = undo."],
      ["Simbol diagram alir (flowchart) untuk keputusan berbentuk...","persegi panjang","belah ketupat","oval","jajar genjang","B","Belah ketupat menyatakan percabangan atau keputusan (ya/tidak)."],
      ["Contoh aplikasi peramban web (browser) adalah...","Microsoft Excel","Paint","Notepad","Google Chrome","D","Google Chrome digunakan untuk menjelajah internet."],
      ["Tindakan merundung atau mengejek orang lain di dunia maya disebut...","cyberbullying","browsing","download","streaming","A","Cyberbullying adalah perundungan melalui media digital dan harus dihindari."],
      ["Contoh perangkat lunak sistem operasi adalah...","Microsoft Word","Windows","Photoshop","WhatsApp","B","Windows adalah sistem operasi yang mengelola perangkat keras dan aplikasi."]
    ],
    "Pendidikan Pancasila":[
      ["Ketua BPUPKI adalah...","dr. K.R.T. Radjiman Wedyodiningrat","Ir. Soekarno","Drs. Mohammad Hatta","Mr. Soepomo","A","BPUPKI diketuai oleh dr. Radjiman Wedyodiningrat."],
      ["Hari Lahir Pancasila diperingati setiap tanggal...","17 Agustus","18 Agustus","1 Juni","1 Oktober","C","1 Juni merujuk pada pidato Soekarno tentang dasar negara pada 1 Juni 1945."],
      ["Piagam Jakarta dirumuskan oleh Panitia Sembilan pada tanggal...","1 Juni 1945","22 Juni 1945","17 Agustus 1945","18 Agustus 1945","B","Panitia Sembilan menghasilkan Piagam Jakarta pada 22 Juni 1945."],
      ["Norma yang bersumber dari hati nurani manusia disebut norma...","hukum","agama","kesopanan","kesusilaan","D","Norma kesusilaan berasal dari hati nurani tentang baik dan buruk."],
      ["Pancasila disahkan sebagai dasar negara oleh PPKI pada tanggal...","18 Agustus 1945","17 Agustus 1945","22 Juni 1945","1 Juni 1945","A","PPKI mengesahkan UUD 1945 yang memuat Pancasila pada 18 Agustus 1945."],
      ["Lambang sila kedua Pancasila adalah...","bintang","rantai","pohon beringin","padi dan kapas","B","Sila kedua, Kemanusiaan yang adil dan beradab, berlambang rantai."],
      ["Semboyan Bhinneka Tunggal Ika berarti...","bersatu kita teguh","maju terus pantang mundur","berbeda-beda tetapi tetap satu","rakyat adalah raja","C","Bhinneka Tunggal Ika berarti berbeda-beda tetapi tetap satu jua."],
      ["Sanksi pelanggaran norma hukum bersifat...","berupa rasa bersalah","berupa cemoohan","dosa","tegas dan memaksa","D","Norma hukum dibuat lembaga berwenang dan sanksinya tegas serta memaksa."],
      ["Contoh pengamalan sila kelima Pancasila adalah...","bersikap adil terhadap sesama","beribadah tepat waktu","mencintai produk dalam negeri","bermusyawarah di kelas","A","Sila kelima menekankan keadilan sosial bagi seluruh rakyat."],
      ["Bentuk negara Indonesia adalah...","federasi","kesatuan yang berbentuk republik","kerajaan","serikat","B","Pasal 1 ayat (1) UUD 1945: Negara Indonesia ialah negara kesatuan yang berbentuk republik."]
    ],
    "Pendidikan Agama dan Budi Pekerti":[
      ["Sikap yang tepat ketika menemukan dompet milik orang lain adalah...","menyimpannya sendiri","mengembalikan kepada pemiliknya","membuangnya","membagikan isinya","B","Mengembalikan barang temuan menunjukkan kejujuran."],
      ["Wujud berbakti kepada orang tua adalah...","membantah nasihatnya","mengabaikan permintaannya","menghormati dan membantu pekerjaannya","pergi tanpa pamit","C","Berbakti ditunjukkan dengan menghormati dan membantu orang tua."],
      ["Orang yang selalu menepati janji dan menjaga titipan disebut...","amanah","boros","pemarah","pelit","A","Amanah berarti dapat dipercaya."],
      ["Ketika teman yang berbeda agama sedang beribadah, sikap kita sebaiknya...","membuat keributan","mengajaknya bermain","menertawakannya","menghormati dan tidak mengganggu","D","Toleransi berarti menghormati ibadah orang lain."],
      ["Sikap yang tepat ketika mengalami musibah adalah...","marah kepada semua orang","bersabar dan tetap berusaha","menyalahkan Tuhan","berputus asa","B","Sabar dan tetap berusaha adalah sikap terpuji ketika menghadapi cobaan."],
      ["Contoh menjaga kebersihan lingkungan sekolah adalah...","mencoret-coret dinding","membuang sampah ke sungai","membuang sampah pada tempatnya","membiarkan kelas kotor","C","Membuang sampah pada tempatnya menjaga lingkungan tetap bersih dan sehat."],
      ["Lawan dari sikap rendah hati adalah...","sopan","jujur","peduli","sombong","D","Sombong adalah sikap merasa lebih dari orang lain, lawan dari rendah hati."],
      ["Berdoa sebelum belajar merupakan wujud...","memohon pertolongan dan bersyukur kepada Tuhan","kebiasaan tanpa makna","ingin dipuji teman","paksaan guru","A","Berdoa menunjukkan kesadaran bahwa segala kemampuan berasal dari Tuhan."],
      ["Sikap yang benar kepada guru adalah...","berbicara kasar","menghormati dan mendengarkan penjelasannya","tidur saat pelajaran","mengabaikan tugas","B","Menghormati guru adalah bagian dari budi pekerti luhur."],
      ["Jika teman meminta maaf atas kesalahannya, kita sebaiknya...","membalas kesalahannya","menjauhinya selamanya","menceritakan kesalahannya ke semua orang","memaafkannya dengan ikhlas","D","Memaafkan menjaga persahabatan dan kedamaian hati."]
    ],
    "PJOK":[
      ["Jumlah pemain inti satu tim sepak bola di lapangan adalah...","9 orang","11 orang","7 orang","6 orang","B","Satu tim sepak bola terdiri atas 11 pemain termasuk penjaga gawang."],
      ["Teknik memainkan bola menggunakan kepala dalam sepak bola disebut...","heading","dribbling","passing","shooting","A","Heading adalah menyundul bola dengan kepala."],
      ["Jumlah pemain satu tim bola voli di lapangan adalah...","5 orang","11 orang","6 orang","7 orang","C","Satu tim bola voli bermain dengan 6 orang."],
      ["Servis bola voli dengan memukul bola dari bawah setinggi pinggang disebut...","smash","block","servis atas","servis bawah","D","Servis bawah adalah teknik servis paling dasar dalam bola voli."],
      ["Start yang digunakan dalam lari jarak pendek (sprint) adalah...","start jongkok","start berdiri","start melayang","start duduk","A","Lari jarak pendek menggunakan start jongkok agar tolakan maksimal."],
      ["Gerakan berguling ke depan dalam senam lantai disebut...","kayang","sikap lilin","roll depan","handstand","C","Roll depan adalah gerakan mengguling ke depan melalui tengkuk dan punggung."],
      ["Gaya renang yang dikenal paling cepat adalah...","gaya dada","gaya bebas","gaya punggung","gaya kupu-kupu","B","Gaya bebas (crawl) umumnya merupakan gaya tercepat."],
      ["Jumlah pemain bola basket satu tim di lapangan adalah...","6 orang","7 orang","4 orang","5 orang","D","Satu tim bola basket bermain dengan 5 orang."],
      ["Latihan sit and reach bertujuan mengukur...","kelenturan","kecepatan","kekuatan lengan","daya tahan","A","Sit and reach mengukur kelenturan otot punggung dan paha belakang."],
      ["Contoh makanan sumber karbohidrat adalah...","ikan","nasi","sayur bayam","telur","B","Nasi merupakan sumber karbohidrat utama untuk energi."]
    ],
    "Seni Budaya":[
      ["Unsur seni rupa yang paling dasar adalah...","titik","bidang","warna","tekstur","A","Titik adalah unsur terkecil; kumpulan titik membentuk garis dan bidang."],
      ["Lagu daerah “Ampar-Ampar Pisang” berasal dari...","Sumatra Barat","Jawa Tengah","Kalimantan Selatan","Papua","C","Ampar-Ampar Pisang adalah lagu daerah Kalimantan Selatan."],
      ["Penamaan nada do, re, mi, fa, sol, la, si disebut...","notasi angka","solmisasi","tempo","dinamika","B","Solmisasi adalah penamaan nada dengan suku kata do-re-mi."],
      ["Tiga unsur utama dalam seni tari adalah...","nada, irama, tempo","garis, warna, bidang","naskah, aktor, panggung","wiraga, wirama, wirasa","D","Wiraga (gerak), wirama (irama), dan wirasa (penghayatan) adalah unsur utama tari."],
      ["Teknik memberi kesan gelap terang pada gambar dengan garis-garis disebut...","arsir","dussel","pointilis","blok","A","Teknik arsir menggunakan garis sejajar atau bersilang."],
      ["Alat musik Sasando berasal dari daerah...","Jawa Barat","Nusa Tenggara Timur","Kalimantan Barat","Sumatra Utara","B","Sasando berasal dari Pulau Rote, NTT."],
      ["Campuran warna merah dan kuning menghasilkan warna...","hijau","ungu","oranye","cokelat","C","Merah + kuning = oranye (warna sekunder)."],
      ["Tari Saman berasal dari daerah...","Bali","Jawa Timur","Sulawesi Selatan","Aceh","D","Tari Saman berasal dari suku Gayo, Aceh."],
      ["Istilah tempo cepat dalam musik adalah...","allegro","largo","adagio","andante","A","Allegro berarti cepat; largo dan adagio lambat; andante sedang."],
      ["Teater tradisional khas Betawi adalah...","ketoprak","ludruk","lenong","randai","C","Lenong berasal dari Betawi; ketoprak dari Jawa Tengah, ludruk Jawa Timur, randai Sumatra Barat."]
    ],
    "Prakarya":[
      ["Contoh bahan alam yang dapat dibuat menjadi kerajinan adalah...","bambu","plastik","kaleng","styrofoam","A","Bambu adalah bahan alam yang mudah dibentuk menjadi kerajinan."],
      ["Teknik membuat kerajinan dengan cara menyilangkan bahan secara bergantian disebut...","membatik","memahat","menganyam","menjahit","C","Menganyam dilakukan dengan menumpang-tindihkan bahan secara bergantian."],
      ["Cara bercocok tanam tanpa menggunakan media tanah disebut...","tumpang sari","hidroponik","stek","cangkok","B","Hidroponik memanfaatkan air bernutrisi sebagai media tanam."],
      ["Contoh sayuran daun adalah...","wortel","tomat","kentang","bayam","D","Bayam dimanfaatkan daunnya; wortel dan kentang umbi, tomat buah."],
      ["Minuman dari buah segar yang dihaluskan disebut...","jus","manisan","selai","keripik","A","Jus dibuat dengan menghaluskan buah segar."],
      ["Manisan buah dibuat dengan cara merendam buah dalam larutan...","garam","gula","cuka","air kapur saja","B","Larutan gula memberi rasa manis sekaligus mengawetkan buah."],
      ["Menumbuhkan benih di tempat khusus sebelum dipindahkan ke lahan disebut...","pemupukan","pemanenan","penyemaian","penyiangan","C","Penyemaian menyiapkan bibit yang kuat sebelum ditanam."],
      ["Alat untuk menyiram tanaman adalah...","cangkul","sekop","garpu tanah","gembor","D","Gembor digunakan untuk menyiram tanaman."],
      ["Kerajinan yang dibuat dari tanah liat disebut...","gerabah","anyaman","batik","ukiran","A","Gerabah adalah kerajinan dari tanah liat yang dibakar."],
      ["Bahan yang umum digunakan untuk membuat penjernih air sederhana adalah...","gula, garam, cuka","pasir, ijuk, arang, kerikil","kertas, plastik, karet","kapas, minyak, sabun","B","Pasir, ijuk, arang, dan kerikil menyaring kotoran dari air."]
    ]
  },
  8:{
    "Matematika":[
      ["Suku ke-10 dari barisan 2, 5, 8, 11, ... adalah...","27","29","30","32","B","Rumus Un = 3n - 1, sehingga U10 = 30 - 1 = 29."],
      ["Titik A(-3, 4) terletak pada kuadran...","I","II","III","IV","B","Absis negatif dan ordinat positif berada di kuadran II."],
      ["Diketahui f(x) = 2x - 3. Nilai f(5) adalah...","7","10","13","2","A","f(5) = 2(5) - 3 = 10 - 3 = 7."],
      ["Gradien garis yang melalui titik (1, 2) dan (3, 8) adalah...","2","6","3","4","C","m = (8 - 2)/(3 - 1) = 6/2 = 3."],
      ["Gradien garis y = -4x + 7 adalah...","7","4","-7","-4","D","Pada y = mx + c, gradien m = -4."],
      ["Penyelesaian sistem persamaan x + y = 10 dan x - y = 4 adalah...","x = 7, y = 3","x = 6, y = 4","x = 3, y = 7","x = 8, y = 2","A","Jumlahkan kedua persamaan: 2x = 14, x = 7; maka y = 10 - 7 = 3."],
      ["Segitiga siku-siku memiliki sisi siku-siku 6 cm dan 8 cm. Panjang sisi miringnya adalah...","12 cm","10 cm","14 cm","9 cm","B","c = √(6² + 8²) = √(36 + 64) = √100 = 10 cm."],
      ["Luas lingkaran dengan jari-jari 7 cm (π = 22/7) adalah...","44 cm²","88 cm²","154 cm²","616 cm²","C","L = πr² = 22/7 × 7 × 7 = 154 cm²."],
      ["Volume kubus dengan panjang rusuk 5 cm adalah...","125 cm³","25 cm³","150 cm³","75 cm³","A","V = s³ = 5 × 5 × 5 = 125 cm³."],
      ["Peluang muncul mata dadu bilangan genap pada pelemparan sebuah dadu adalah...","1/6","1/3","2/3","1/2","D","Mata genap: 2, 4, 6 (3 kemungkinan) dari 6, jadi 3/6 = 1/2."]
    ],
    "Bahasa Indonesia":[
      ["Unsur-unsur berita yang dikenal dengan rumus 5W + 1H adalah...","apa, siapa, kapan, di mana, mengapa, bagaimana","judul, isi, penutup, sumber, tanggal, penulis","orientasi, komplikasi, resolusi, koda, evaluasi, reorientasi","tesis, argumen, penegasan, fakta, opini, data","A","Unsur berita adalah what, who, when, where, why, dan how."],
      ["Bagian berita yang memuat informasi paling penting adalah...","ekor berita","tubuh berita","teras berita","penutup berita","C","Teras berita (lead) berisi inti informasi terpenting."],
      ["Tujuan utama iklan adalah...","menghibur pembaca dengan cerita","membujuk atau menawarkan produk/jasa kepada masyarakat","menjelaskan proses alam","melaporkan hasil percobaan","B","Iklan bersifat persuasif untuk menarik minat masyarakat."],
      ["Struktur teks eksposisi yang benar adalah...","orientasi – komplikasi – resolusi","judul – langkah – penutup","pernyataan umum – deretan penjelas","tesis – rangkaian argumen – penegasan ulang","D","Teks eksposisi dibuka dengan tesis, diperkuat argumen, dan ditutup penegasan ulang."],
      ["Teks eksplanasi berisi penjelasan tentang...","proses terjadinya suatu fenomena","langkah membuat makanan","pengalaman pribadi penulis","ajakan membeli produk","A","Teks eksplanasi menjelaskan bagaimana dan mengapa suatu fenomena terjadi."],
      ["Teks yang berisi penilaian terhadap kelebihan dan kekurangan suatu karya disebut teks...","berita","prosedur","ulasan","deskripsi","C","Teks ulasan (resensi) menilai sebuah karya seperti buku atau film."],
      ["Kata ajakan yang sering digunakan dalam teks persuasi adalah...","kemarin, tadi","ayo, mari","karena, sebab","pertama, kedua","B","Teks persuasi mengajak pembaca dengan kata seperti ayo, mari, dan hendaknya."],
      ["Petunjuk lakuan bagi pemeran dalam naskah drama disebut...","prolog","epilog","monolog","kramagung","D","Kramagung adalah petunjuk gerak atau tindakan tokoh dalam naskah drama."],
      ["Konjungsi yang menyatakan hubungan sebab akibat adalah...","karena","dan","atau","tetapi","A","Karena menyatakan hubungan kausalitas (sebab)."],
      ["Kalimat berikut yang merupakan fakta adalah...","Pantai itu adalah pantai terindah di dunia.","Indonesia memproklamasikan kemerdekaannya pada 17 Agustus 1945.","Film itu pasti disukai semua orang.","Sebaiknya kamu membaca buku setiap hari.","B","Fakta dapat dibuktikan kebenarannya, berbeda dengan opini."]
    ],
    "Bahasa Inggris":[
      ["“Can you swim?” “Yes, I ___.”","can","do","am","will","A","A short answer for “Can you...?” is “Yes, I can.”"],
      ["The comparative form of “big” is...","more big","biggest","bigger","bigest","C","Big → bigger (double the last consonant + er)."],
      ["The superlative form of “beautiful” is...","beautifuller","the most beautiful","more beautiful","the beautifullest","B","Long adjectives use “the most” for superlative."],
      ["The past tense form of “go” is...","goed","gone","going","went","D","Go is an irregular verb: go – went – gone."],
      ["Look! The children ___ in the garden.","are playing","play","played","plays","A","“Look!” shows an action happening now (present continuous)."],
      ["Yesterday, I ___ my homework.","do","does","did","doing","C","“Yesterday” requires simple past tense: did."],
      ["A recount text tells about...","how to make something","a general description of animals","past events or experiences","an advertisement","C","A recount text retells past events in chronological order."],
      ["The best way to accept an invitation is...","Sure, I'd love to.","Sorry, I can't.","No way.","I'm busy.","A","“Sure, I'd love to” is a polite way to accept."],
      ["“Would you like some tea?” A polite way to refuse is...","Give me now!","I hate tea.","Go away.","No, thank you.","D","“No, thank you” politely refuses an offer."],
      ["There ___ many books on the table.","is","are","am","was","B","“Many books” is plural, so we use “are”."]
    ],
    "IPA":[
      ["Organ yang menghasilkan cairan empedu adalah...","lambung","pankreas","hati","usus besar","C","Empedu dihasilkan oleh hati dan disimpan di kantong empedu."],
      ["Hukum I Newton dikenal juga sebagai hukum...","kelembaman (inersia)","aksi-reaksi","gravitasi","kekekalan energi","A","Benda cenderung mempertahankan keadaannya (diam atau bergerak lurus beraturan)."],
      ["Benda bermassa 2 kg diberi percepatan 3 m/s². Besar gaya yang bekerja adalah...","5 N","6 N","1,5 N","9 N","B","F = m × a = 2 × 3 = 6 N."],
      ["Sel darah yang berperan dalam proses pembekuan darah adalah...","eritrosit","leukosit","plasma","trombosit","D","Trombosit (keping darah) membantu pembekuan darah."],
      ["Pertukaran oksigen dan karbon dioksida di paru-paru terjadi di...","alveolus","trakea","bronkus","laring","A","Alveolus adalah gelembung paru-paru tempat pertukaran gas."],
      ["Gaya 100 N bekerja pada bidang seluas 2 m². Tekanan yang dihasilkan adalah...","200 Pa","102 Pa","50 Pa","98 Pa","C","P = F/A = 100/2 = 50 Pa."],
      ["Bunyi tidak dapat merambat melalui...","air","ruang hampa","udara","besi","B","Bunyi memerlukan medium; di ruang hampa tidak ada medium."],
      ["Cermin yang digunakan sebagai kaca spion kendaraan adalah...","cermin datar","cermin cekung","lensa cekung","cermin cembung","D","Cermin cembung memberikan bidang pandang yang luas."],
      ["Contoh alat yang menerapkan prinsip tuas (pengungkit) adalah...","katrol","bidang miring","gunting","roda gigi","C","Gunting merupakan tuas jenis pertama."],
      ["Sebuah benda bergetar 20 kali dalam 4 sekon. Frekuensinya adalah...","80 Hz","5 Hz","0,2 Hz","24 Hz","B","f = n/t = 20/4 = 5 Hz."]
    ],
    "IPS":[
      ["Kerajaan Hindu tertua di Indonesia adalah...","Kutai","Tarumanegara","Majapahit","Sriwijaya","A","Kerajaan Kutai di Kalimantan Timur diketahui dari prasasti Yupa (abad ke-4)."],
      ["Candi Borobudur dibangun pada masa Dinasti...","Sanjaya","Syailendra","Rajasa","Isyana","B","Borobudur adalah candi Buddha peninggalan Dinasti Syailendra."],
      ["Kerajaan Islam pertama di Indonesia adalah...","Demak","Mataram Islam","Samudra Pasai","Banten","C","Samudra Pasai di Aceh dikenal sebagai kerajaan Islam pertama di Nusantara."],
      ["VOC didirikan pada tahun...","1596","1799","1811","1602","D","VOC (persekutuan dagang Belanda) didirikan pada 1602."],
      ["ASEAN didirikan pada 8 Agustus 1967 di kota...","Bangkok","Jakarta","Kuala Lumpur","Manila","A","ASEAN lahir melalui Deklarasi Bangkok."],
      ["Pasar yang hanya memiliki satu penjual disebut pasar...","oligopoli","monopoli","persaingan sempurna","monopsoni","B","Monopoli adalah pasar dengan satu penjual yang menguasai harga."],
      ["Contoh mobilitas sosial vertikal naik adalah...","pindah rumah ke kota lain","pegawai dipindah ke bagian lain yang setara","guru diangkat menjadi kepala sekolah","pedagang bangkrut","C","Kenaikan jabatan menaikkan kedudukan sosial seseorang."],
      ["Sumpah Pemuda diikrarkan pada tanggal...","20 Mei 1908","17 Agustus 1945","10 November 1945","28 Oktober 1928","D","Sumpah Pemuda diikrarkan pada Kongres Pemuda II, 28 Oktober 1928."],
      ["Pelaku ekonomi yang menghasilkan barang dan jasa disebut...","produsen","konsumen","distributor","pemerintah saja","A","Produsen (rumah tangga produksi) menghasilkan barang dan jasa."],
      ["Sistem tanam paksa (cultuurstelsel) diperkenalkan oleh...","Daendels","Johannes van den Bosch","Raffles","Cornelis de Houtman","B","Van den Bosch menerapkan tanam paksa mulai 1830."]
    ],
    "Informatika":[
      ["Jaringan komputer yang mencakup area kecil seperti sekolah atau kantor disebut...","LAN","WAN","MAN","Internet","A","LAN (Local Area Network) mencakup area terbatas."],
      ["Fungsi SUM pada aplikasi lembar kerja digunakan untuk...","mencari nilai terbesar","menghitung rata-rata","menjumlahkan data","menghitung banyak data","C","SUM menjumlahkan nilai pada sel yang dipilih."],
      ["Alamat unik yang dimiliki setiap perangkat dalam jaringan disebut...","password","IP address","username","domain email","B","IP address membedakan setiap perangkat di jaringan."],
      ["Struktur percabangan dalam pemrograman ditulis dengan perintah...","for","while","print","if-else","D","If-else memilih instruksi berdasarkan kondisi."],
      ["Fungsi AVERAGE pada lembar kerja digunakan untuk...","menghitung rata-rata","menjumlahkan data","mencari nilai terkecil","mengurutkan data","A","AVERAGE menghitung nilai rata-rata."],
      ["Instruksi yang dijalankan berulang kali dalam program disebut...","percabangan","variabel","perulangan (loop)","komentar","C","Loop seperti for dan while mengulang instruksi."],
      ["Phishing adalah...","teknik memancing ikan secara online","upaya penipuan untuk mencuri data pribadi","aplikasi pengolah kata","alat jaringan","B","Phishing memancing korban memberikan data seperti kata sandi melalui pesan palsu."],
      ["Lisensi yang mengizinkan karya digital digunakan bebas dengan syarat tertentu disebut...","paten","merek dagang","hak monopoli","Creative Commons","D","Creative Commons memberi izin penggunaan dengan syarat, misalnya mencantumkan sumber."],
      ["Variabel dalam pemrograman berfungsi sebagai...","tempat menyimpan data atau nilai","perangkat keras","jenis jaringan","alat cetak","A","Variabel menyimpan nilai yang dapat digunakan dan diubah dalam program."],
      ["Komponen komputer yang menyimpan data sementara saat komputer menyala adalah...","hard disk","flashdisk","RAM","DVD","C","RAM menyimpan data sementara dan datanya hilang ketika komputer dimatikan."]
    ],
    "Pendidikan Pancasila":[
      ["UUD 1945 telah diamandemen sebanyak...","2 kali","4 kali","3 kali","5 kali","B","Amandemen dilakukan empat kali, yaitu pada 1999, 2000, 2001, dan 2002."],
      ["Lembaga negara yang berwenang mengubah dan menetapkan UUD adalah...","MPR","DPR","Presiden","Mahkamah Agung","A","Pasal 3 ayat (1) UUD 1945 memberi wewenang ini kepada MPR."],
      ["Dalam hierarki peraturan perundang-undangan Indonesia, yang tertinggi adalah...","Undang-Undang","Peraturan Pemerintah","UUD NRI Tahun 1945","Peraturan Daerah","C","Menurut UU No. 12 Tahun 2011, UUD 1945 menempati urutan tertinggi."],
      ["Isi Sumpah Pemuda menegaskan satu...","agama, suku, budaya","pulau, provinsi, kota","pemimpin, partai, ideologi","tanah air, bangsa, dan bahasa","D","Sumpah Pemuda: bertumpah darah satu, berbangsa satu, menjunjung bahasa persatuan Indonesia."],
      ["Lembaga yang memegang kekuasaan membentuk undang-undang adalah...","DPR","MA","BPK","KY","A","Pasal 20 ayat (1) UUD 1945: DPR memegang kekuasaan membentuk undang-undang."],
      ["Ketentuan tentang hak asasi manusia dalam UUD 1945 diatur pada Bab...","X","XA","XI","XII","B","Bab XA (Pasal 28A–28J) mengatur hak asasi manusia."],
      ["“Kedaulatan berada di tangan rakyat dan dilaksanakan menurut Undang-Undang Dasar” tercantum dalam pasal...","1 ayat (1)","2 ayat (1)","1 ayat (2)","3 ayat (1)","C","Pasal 1 ayat (2) UUD 1945 mengatur kedaulatan rakyat."],
      ["Pasal yang menyatakan Indonesia adalah negara hukum adalah...","Pasal 1 ayat (1)","Pasal 27 ayat (1)","Pasal 30","Pasal 1 ayat (3)","D","Pasal 1 ayat (3): Negara Indonesia adalah negara hukum."],
      ["Lagu kebangsaan Indonesia adalah...","Indonesia Raya","Garuda Pancasila","Bagimu Negeri","Tanah Airku","A","Indonesia Raya ciptaan W.R. Supratman adalah lagu kebangsaan."],
      ["Contoh sikap bela negara bagi pelajar adalah...","bolos sekolah","ikut tawuran","belajar dengan sungguh-sungguh","merusak fasilitas umum","C","Belajar sungguh-sungguh adalah wujud bela negara sesuai peran pelajar."]
    ],
    "Pendidikan Agama dan Budi Pekerti":[
      ["Sikap yang tepat ketika kita berbuat salah kepada teman adalah...","pura-pura tidak tahu","segera meminta maaf","menyalahkan teman","menghindarinya","B","Meminta maaf menunjukkan tanggung jawab dan kerendahan hati."],
      ["Ketika menerima berita yang belum jelas kebenarannya, kita sebaiknya...","langsung menyebarkannya","menambahkan cerita","memeriksa kebenarannya terlebih dahulu","mempercayainya begitu saja","C","Memeriksa kebenaran berita mencegah fitnah dan hoaks."],
      ["Sikap yang baik terhadap rezeki yang diperoleh adalah...","bersyukur dan mau berbagi","menghabiskannya untuk berfoya-foya","menyombongkannya","menyembunyikannya dari orang tua","A","Bersyukur dan berbagi adalah sikap terpuji terhadap rezeki."],
      ["Menggunakan uang jajan sesuai kebutuhan menunjukkan sikap...","boros","pelit","serakah","hemat","D","Hemat berarti menggunakan sesuatu secukupnya dan tidak berlebihan."],
      ["Belajar tekun dan tidak mudah menyerah menunjukkan sikap...","malas","kerja keras","putus asa","iri hati","B","Kerja keras membuat seseorang terus berusaha mencapai tujuan."],
      ["Ikut merasakan kesedihan teman yang tertimpa musibah disebut...","empati","egois","antipati","apatis","A","Empati adalah kemampuan merasakan apa yang dirasakan orang lain."],
      ["Contoh menjaga lisan adalah...","mengejek teman","menyebarkan gosip","berkata kasar","berbicara sopan dan tidak menyakiti","D","Menjaga lisan berarti berkata baik dan tidak menyakiti orang lain."],
      ["Ketua kelas yang membagi tugas sesuai kemampuan anggota tanpa pilih kasih bersikap...","curang","sombong","adil","malas","C","Adil berarti memperlakukan orang lain secara seimbang tanpa memihak."],
      ["Cara terbaik mengambil keputusan bersama di kelas adalah...","diputuskan oleh siswa terkuat","musyawarah","ditentukan satu orang tanpa diskusi","tidak usah diputuskan","B","Musyawarah menghargai pendapat semua anggota."],
      ["Menolong orang lain tanpa mengharapkan imbalan disebut...","pamrih","riya","sombong","ikhlas","D","Ikhlas berarti melakukan kebaikan tanpa mengharap balasan."]
    ],
    "PJOK":[
      ["Teknik mengoper bola basket dari depan dada disebut...","chest pass","bounce pass","overhead pass","lay-up","A","Chest pass adalah operan dari depan dada langsung ke teman."],
      ["Berikut ini yang bukan gaya dalam lompat jauh adalah...","gaya jongkok","gaya menggantung","gaya punggung","gaya berjalan di udara","C","Gaya lompat jauh: jongkok, menggantung, dan berjalan di udara."],
      ["Pukulan keras menukik dalam bulu tangkis untuk mematikan lawan disebut...","lob","smash","dropshot","drive","B","Smash adalah pukulan keras dan tajam ke bawah."],
      ["Lama satu babak pertandingan sepak bola adalah...","30 menit","40 menit","60 menit","45 menit","D","Satu pertandingan terdiri atas 2 × 45 menit."],
      ["Pencak silat adalah seni bela diri yang berasal dari...","Indonesia","Jepang","Korea","Tiongkok","A","Pencak silat adalah warisan budaya Indonesia dan diakui UNESCO."],
      ["Kebiasaan merokok terutama merusak organ...","kulit","tulang","paru-paru","telinga","C","Zat dalam rokok merusak paru-paru dan saluran pernapasan."],
      ["Sikap tubuh melenting ke belakang dengan tangan dan kaki sebagai tumpuan disebut...","roll depan","kayang","sikap lilin","split","B","Kayang membentuk tubuh seperti busur."],
      ["Latihan push-up terutama melatih kekuatan otot...","perut","tungkai","leher","lengan dan dada","D","Push-up melatih otot lengan, bahu, dan dada."],
      ["Gerakan melempar dalam tolak peluru dilakukan dengan cara...","didorong dari bahu","dilempar dari bawah","diayun memutar seperti martil","dilempar dari belakang kepala","A","Peluru ditolak (didorong) dari bahu, bukan dilempar."],
      ["Permainan kasti termasuk permainan bola...","besar","sedang","kecil","lonjong","C","Kasti, rounders, dan softball termasuk permainan bola kecil."]
    ],
    "Seni Budaya":[
      ["Motif ragam hias yang berbentuk tumbuhan disebut ragam hias...","fauna","flora","geometris","figuratif","B","Ragam hias flora mengambil bentuk daun, bunga, dan sulur."],
      ["Alat musik yang tidak bernada dan berfungsi mengatur irama disebut alat musik...","ritmis","melodis","harmonis","elektronik","A","Alat musik ritmis contohnya drum dan gendang."],
      ["Tari Kecak berasal dari daerah...","Jawa Barat","Aceh","Bali","Papua","C","Tari Kecak adalah tari khas Bali."],
      ["Poster bertujuan untuk...","menceritakan kisah panjang","mencatat data keuangan","menyimpan foto keluarga","menyampaikan pesan melalui gambar dan tulisan singkat","D","Poster menarik perhatian dan menyampaikan pesan secara singkat."],
      ["Kelompok penyanyi yang bernyanyi dengan beberapa jenis suara disebut...","paduan suara","solo","duet saja","orkestra","A","Paduan suara terdiri atas suara sopran, alto, tenor, dan bas."],
      ["Cerita yang disajikan dalam rangkaian gambar disebut...","poster","komik","patung","kaligrafi","B","Komik menyampaikan cerita melalui gambar berurutan."],
      ["Contoh alat musik melodis adalah...","drum","rebana","pianika","tamborin","C","Pianika dapat memainkan melodi (nada)."],
      ["Pola lantai garis lengkung dalam tari memberi kesan...","kuat","tegas","kaku","lembut","D","Garis lengkung berkesan lembut, sedangkan garis lurus berkesan tegas."],
      ["Wayang kulit merupakan seni pertunjukan yang terkenal berasal dari...","Jawa","Sumatra Barat","Maluku","Kalimantan Timur","A","Wayang kulit berkembang terutama di Jawa dan diakui UNESCO."],
      ["Tangga nada dengan susunan interval 1 – 1 – ½ – 1 – 1 – 1 – ½ disebut tangga nada...","minor","mayor","pentatonis","kromatis","B","Tangga nada mayor berkesan gembira dengan pola interval tersebut."]
    ],
    "Prakarya":[
      ["Contoh bahan buatan untuk kerajinan adalah...","plastik","rotan","kayu","daun pandan","A","Plastik dibuat melalui proses kimia sehingga termasuk bahan buatan."],
      ["Contoh ikan konsumsi air tawar adalah...","tongkol","kakap","lele","tuna","C","Lele hidup dan dibudidayakan di air tawar."],
      ["Contoh makanan olahan dari singkong adalah...","nasi goreng","keripik singkong","roti gandum","bubur kacang","B","Singkong dapat diolah menjadi keripik, tiwul, dan getuk."],
      ["Contoh bahan pangan serealia adalah...","singkong","talas","kentang","jagung","D","Serealia adalah biji-bijian seperti beras, jagung, dan gandum."],
      ["Pakan ikan buatan yang berbentuk butiran disebut...","pelet","cacing","lumut","plankton","A","Pelet adalah pakan buatan bernutrisi untuk ikan."],
      ["Memasak bahan pangan dengan uap air panas disebut...","menggoreng","mengukus","memanggang","menumis","B","Mengukus memanfaatkan uap air panas."],
      ["Fungsi utama kemasan produk adalah...","membuat produk mahal","menyembunyikan isi","melindungi produk dan menarik pembeli","menambah berat produk","C","Kemasan melindungi produk sekaligus memberi informasi dan daya tarik."],
      ["Fiberglass termasuk bahan...","alam hewani","alam nabati","mineral alami","buatan","D","Fiberglass dibuat dari serat kaca dan resin."],
      ["Penggantian air kolam ikan secara berkala bertujuan agar...","kualitas air tetap terjaga","ikan cepat mati","air menjadi keruh","pakan cepat habis","A","Air bersih menjaga kesehatan dan pertumbuhan ikan."],
      ["Dinamo pada produk rekayasa berfungsi mengubah energi...","listrik menjadi panas","cahaya menjadi listrik","gerak menjadi listrik","kimia menjadi gerak","C","Dinamo atau generator mengubah energi gerak menjadi energi listrik."]
    ]
  },
  9:{
    "Matematika":[
      ["Hasil dari 2³ × 2⁴ adalah...","2¹²","2⁷","4⁷","2¹","B","aᵐ × aⁿ = aᵐ⁺ⁿ, sehingga 2³ × 2⁴ = 2⁷ = 128."],
      ["Bentuk sederhana dari √50 adalah...","5√2","2√5","25√2","10√5","A","√50 = √(25 × 2) = 5√2."],
      ["Nilai dari 5⁰ adalah...","0","5","1","tidak terdefinisi","C","Setiap bilangan bukan nol dipangkatkan nol hasilnya 1."],
      ["Akar-akar persamaan x² - 5x + 6 = 0 adalah...","-2 dan -3","1 dan 6","-1 dan -6","2 dan 3","D","x² - 5x + 6 = (x - 2)(x - 3) = 0, maka x = 2 atau x = 3."],
      ["Sumbu simetri grafik fungsi y = x² - 4x + 3 adalah...","x = -2","x = 2","x = 4","x = 3","B","x = -b/2a = -(-4)/(2 × 1) = 2."],
      ["Titik (2, 5) ditranslasikan oleh (3, -1). Bayangannya adalah...","(5, 4)","(-1, 6)","(5, 6)","(6, -5)","A","(2 + 3, 5 + (-1)) = (5, 4)."],
      ["Bayangan titik (4, -3) jika dicerminkan terhadap sumbu X adalah...","(-4, -3)","(-4, 3)","(4, 3)","(3, 4)","C","Pencerminan terhadap sumbu X: (x, y) → (x, -y)."],
      ["Dua segitiga sebangun. Segitiga pertama bersisi 3 cm dan 4 cm, sisi yang bersesuaian pada segitiga kedua 6 cm dan x cm. Nilai x adalah...","6","8","10","12","B","3/6 = 4/x, maka x = 8."],
      ["Volume tabung dengan jari-jari 7 cm dan tinggi 10 cm (π = 22/7) adalah...","440 cm³","770 cm³","1.078 cm³","1.540 cm³","D","V = πr²t = 22/7 × 49 × 10 = 1.540 cm³."],
      ["Persamaan x² + 4x + 4 = 0 memiliki...","dua akar real kembar","dua akar real berbeda","tidak memiliki akar real","tiga akar real","A","D = b² - 4ac = 16 - 16 = 0, sehingga akarnya kembar (x = -2)."]
    ],
    "Bahasa Indonesia":[
      ["Struktur laporan percobaan yang tepat adalah...","orientasi – komplikasi – resolusi","pembukaan – isi – penutup saja","tujuan – alat dan bahan – langkah – hasil – simpulan","tesis – argumen – penegasan","C","Laporan percobaan memuat tujuan, alat bahan, langkah kerja, hasil, dan simpulan."],
      ["Tujuan pidato persuasif adalah...","mengajak atau membujuk pendengar","menghibur dengan lelucon","menceritakan pengalaman","menjelaskan cara membuat sesuatu","A","Pidato persuasif berusaha memengaruhi pendengar agar melakukan sesuatu."],
      ["Bagian cerpen ketika konflik mencapai puncaknya disebut...","orientasi","klimaks","resolusi","koda","B","Klimaks adalah puncak masalah dalam cerita."],
      ["Teks tanggapan berisi...","langkah-langkah membuat sesuatu","daftar alat dan bahan","cerita fantasi","kritik atau pujian terhadap suatu hal","D","Teks tanggapan memuat penilaian berupa kritik, saran, atau pujian."],
      ["Teks diskusi menyajikan...","satu pendapat saja","cerita imajinatif","pendapat yang pro dan kontra terhadap suatu isu","langkah percobaan","C","Teks diskusi memaparkan dua sudut pandang lalu memberi simpulan."],
      ["Sudut pandang orang pertama dalam cerita ditandai dengan penggunaan kata...","aku atau saya","dia atau ia","mereka","kamu","A","Pencerita orang pertama menggunakan kata aku atau saya."],
      ["Pesan moral yang ingin disampaikan pengarang melalui cerita disebut...","tema","amanat","alur","latar","B","Amanat adalah pesan yang dapat diambil dari cerita."],
      ["Salam pembuka dalam pidato terletak pada bagian...","isi","penutup","simpulan","pembukaan","D","Pidato diawali salam pembuka, penghormatan, dan ucapan syukur."],
      ["Contoh kata serapan dari bahasa asing adalah...","rumah","makan","televisi","pergi","C","Televisi diserap dari bahasa Inggris television."],
      ["Cerita inspiratif bertujuan untuk...","melaporkan hasil percobaan","memberi semangat dan motivasi kepada pembaca","menawarkan produk","menjelaskan fenomena alam","B","Cerita inspiratif menggugah semangat pembaca."]
    ],
    "Bahasa Inggris":[
      ["The purpose of a procedure text is to...","tell how to make or do something","describe a person","tell a funny story","report past events","A","Procedure texts give steps to make or do something."],
      ["The passive form of “She writes a letter” is...","A letter was written by her.","A letter written by her.","A letter is written by her.","A letter is wrote by her.","C","Simple present passive: is/are + past participle."],
      ["I ___ finished my work. Now I can play.","has","have","had been","having","B","Present perfect uses have/has + past participle; “I” uses “have”."],
      ["The generic structure of a narrative text is...","goal – materials – steps","general classification – description","identification – description","orientation – complication – resolution","D","A narrative text has orientation, complication, and resolution."],
      ["A report text describes...","things in general based on facts","how to make a cake","a personal experience","an invitation","A","A report text presents general factual information about things."],
      ["You have a fever. You ___ see a doctor.","must not","don't","should","shouldn't","C","“Should” is used to give advice."],
      ["I have lived in this town ___ 2020.","for","since","at","on","B","“Since” is used with a starting point of time."],
      ["The past participle form of “eat” is...","ate","eated","eating","eaten","D","Eat – ate – eaten."],
      ["The label “Keep refrigerated” means...","store it in a refrigerator","heat it before use","keep it in a sunny place","throw it away","A","Refrigerated means stored in a cold place like a fridge."],
      ["First, ___ the water until it is hot.","boils","boiled","boil","boiling","C","Procedure texts use imperative sentences with the base form of the verb."]
    ],
    "IPA":[
      ["Unit terkecil pembawa sifat keturunan adalah...","gen","sel darah","jaringan","organ","A","Gen terletak pada kromosom dan membawa sifat keturunan."],
      ["Persilangan dua tanaman bergenotipe Tt × Tt menghasilkan perbandingan fenotipe tinggi : pendek sebesar...","1 : 1","1 : 2 : 1","3 : 1","2 : 1","C","Hasilnya TT, Tt, Tt, tt; tinggi (T dominan) 3 dan pendek 1."],
      ["Contoh produk bioteknologi konvensional adalah...","tanaman transgenik","tempe","insulin rekayasa genetika","kloning domba","B","Tempe dibuat dengan bantuan jamur Rhizopus tanpa rekayasa genetika."],
      ["Dua benda bermuatan listrik sejenis akan...","tarik-menarik","diam saja","bergabung","tolak-menolak","D","Muatan sejenis tolak-menolak, sedangkan muatan tidak sejenis tarik-menarik."],
      ["Kuat arus 2 A mengalir pada hambatan 6 Ω. Besar tegangannya adalah...","12 V","3 V","8 V","4 V","A","V = I × R = 2 × 6 = 12 V."],
      ["Dua resistor 4 Ω dan 6 Ω dirangkai seri. Hambatan totalnya adalah...","2,4 Ω","10 Ω","24 Ω","2 Ω","B","Pada rangkaian seri, Rtotal = 4 + 6 = 10 Ω."],
      ["Alat yang digunakan untuk menaikkan atau menurunkan tegangan listrik AC adalah...","generator","amperemeter","transformator","baterai","C","Transformator (trafo) mengubah besar tegangan arus bolak-balik."],
      ["Lampu 100 W menyala selama 5 jam. Energi listrik yang digunakan adalah...","20 kWh","5 kWh","50 kWh","0,5 kWh","D","W = P × t = 100 W × 5 h = 500 Wh = 0,5 kWh."],
      ["Hormon yang memengaruhi munculnya ciri kelamin sekunder pada laki-laki adalah...","testosteron","estrogen","progesteron","insulin","A","Testosteron dihasilkan testis dan memicu ciri kelamin sekunder pria."],
      ["Lapisan tanah paling atas yang subur dan banyak mengandung humus disebut...","batuan induk","lapisan tanah atas (topsoil)","lapisan tanah bawah","bahan induk","B","Topsoil kaya bahan organik sehingga subur untuk tanaman."]
    ],
    "IPS":[
      ["Benua terluas di dunia adalah...","Asia","Afrika","Amerika","Eropa","A","Asia adalah benua terluas dan terpadat penduduknya."],
      ["Negara anggota ASEAN yang tidak pernah dijajah bangsa Barat adalah...","Filipina","Vietnam","Thailand","Malaysia","C","Thailand tidak pernah dijajah oleh bangsa Barat."],
      ["Perumus teks proklamasi kemerdekaan Indonesia adalah...","Sukarni, Wikana, Chaerul Saleh","Soekarno, Mohammad Hatta, Ahmad Soebardjo","Soepomo, Yamin, Soekarno","Sayuti Melik, B.M. Diah, Sudiro","B","Teks proklamasi dirumuskan di rumah Laksamana Maeda oleh Soekarno, Hatta, dan Ahmad Soebardjo."],
      ["Kegiatan ekspor adalah...","membeli barang dari luar negeri","memproduksi barang di dalam negeri","menyimpan barang di gudang","menjual barang ke luar negeri","D","Ekspor adalah menjual barang ke luar negeri; impor adalah membeli dari luar negeri."],
      ["Lembaga yang berwenang menetapkan kebijakan moneter di Indonesia adalah...","Bank Indonesia","Kementerian Perdagangan","Bank swasta","Koperasi","A","Bank Indonesia adalah bank sentral yang mengatur kebijakan moneter."],
      ["Contoh dampak positif globalisasi adalah...","lunturnya budaya lokal","kemudahan memperoleh informasi","meningkatnya sikap konsumtif","masuknya budaya negatif","B","Teknologi global memudahkan akses informasi dan komunikasi."],
      ["Peristiwa Rengasdengklok terjadi pada tanggal...","17 Agustus 1945","15 Agustus 1945","16 Agustus 1945","18 Agustus 1945","C","Golongan muda membawa Soekarno-Hatta ke Rengasdengklok pada 16 Agustus 1945."],
      ["Konferensi yang menghasilkan pengakuan kedaulatan Indonesia oleh Belanda pada 1949 adalah...","Perjanjian Linggarjati","Perjanjian Renville","Perjanjian Roem-Royen","Konferensi Meja Bundar (KMB)","D","KMB di Den Haag berujung pada pengakuan kedaulatan pada 27 Desember 1949."],
      ["Fungsi asli uang adalah sebagai...","alat tukar","barang koleksi","perhiasan","alat ukur panjang","A","Fungsi asli uang adalah alat tukar dan satuan hitung."],
      ["Organisasi internasional yang bertujuan menjaga perdamaian dunia adalah...","OPEC","PBB","APEC","WHO","B","PBB (Perserikatan Bangsa-Bangsa) didirikan untuk menjaga perdamaian dan keamanan dunia."]
    ],
    "Informatika":[
      ["Proses menyusun data menurut urutan tertentu disebut...","sorting","searching","coding","hacking","A","Sorting mengurutkan data, misalnya dari terkecil ke terbesar."],
      ["Algoritma pencarian yang membagi data terurut menjadi dua bagian secara berulang disebut...","linear search","binary search","bubble sort","selection sort","B","Binary search membandingkan nilai tengah lalu mempersempit pencarian setengahnya."],
      ["Kepanjangan dari AI adalah...","Automatic Internet","Advanced Input","Artificial Intelligence","Application Interface","C","AI adalah kecerdasan buatan (Artificial Intelligence)."],
      ["Layanan menyimpan dan mengakses data melalui server di internet disebut...","hardware","LAN","flashdisk","cloud computing","D","Cloud computing menyimpan data di server internet yang bisa diakses dari mana saja."],
      ["Bilangan biner 1011 jika diubah ke desimal adalah...","11","13","9","10","A","1×8 + 0×4 + 1×2 + 1×1 = 11."],
      ["Perangkat yang menghubungkan dua jaringan berbeda dan menentukan jalur data adalah...","monitor","router","speaker","scanner","B","Router meneruskan paket data antarjaringan."],
      ["Enkripsi adalah...","menghapus data","mencetak data","mengubah data menjadi kode rahasia agar aman","menyalin data ke flashdisk","C","Enkripsi melindungi data agar tidak dapat dibaca pihak yang tidak berhak."],
      ["HTML adalah bahasa yang digunakan untuk...","mengolah angka","mengedit foto","membuat sistem operasi","menyusun struktur halaman web","D","HTML (HyperText Markup Language) menyusun struktur halaman web."],
      ["Jejak digital adalah...","rekaman aktivitas seseorang di internet","kerusakan pada komputer","jenis virus","perangkat keras jaringan","A","Setiap aktivitas daring meninggalkan jejak digital sehingga perlu bijak di internet."],
      ["Bilangan desimal 13 jika diubah ke biner adalah...","1011","1110","1101","1001","C","13 = 8 + 4 + 1 = 1101₂."]
    ],
    "Pendidikan Pancasila":[
      ["Pancasila sebagai pandangan hidup bangsa berarti Pancasila menjadi...","pedoman dalam bersikap dan bertingkah laku","lambang negara","lagu kebangsaan","bahasa resmi","A","Sebagai pandangan hidup, nilai Pancasila menjadi pedoman sehari-hari."],
      ["Lembaga yang berwenang menguji undang-undang terhadap UUD 1945 adalah...","Mahkamah Agung","Mahkamah Konstitusi","Komisi Yudisial","DPR","B","Pasal 24C UUD 1945 memberi wewenang ini kepada Mahkamah Konstitusi."],
      ["Otonomi daerah adalah...","kewenangan pusat atas seluruh daerah","pemisahan daerah dari negara","hak dan kewenangan daerah untuk mengatur urusan pemerintahannya sendiri","penghapusan pemerintah daerah","C","Otonomi daerah memberi daerah wewenang mengatur rumah tangganya sesuai undang-undang."],
      ["Wawasan Nusantara adalah...","peta wilayah Indonesia","nama pulau terbesar","sistem pertahanan militer saja","cara pandang bangsa Indonesia tentang diri dan lingkungannya","D","Wawasan Nusantara mengutamakan persatuan wilayah dan bangsa."],
      ["Lembaga negara yang bertugas memeriksa pengelolaan keuangan negara adalah...","BPK","KPU","MK","DPD","A","BPK (Badan Pemeriksa Keuangan) memeriksa pengelolaan dan tanggung jawab keuangan negara."],
      ["Contoh ancaman nonmiliter di bidang ideologi adalah...","serangan pasukan asing","penyebaran paham radikal yang bertentangan dengan Pancasila","bencana banjir","pelanggaran wilayah udara","B","Paham yang bertentangan dengan Pancasila mengancam ideologi negara."],
      ["Pemilihan umum di Indonesia dilaksanakan setiap...","2 tahun sekali","4 tahun sekali","5 tahun sekali","10 tahun sekali","C","Pasal 22E UUD 1945: pemilu dilaksanakan setiap lima tahun sekali."],
      ["Huruf R dalam asas pemilu LUBER JURDIL berarti...","resmi","rakyat","ramai","rahasia","D","LUBER: langsung, umum, bebas, rahasia; JURDIL: jujur dan adil."],
      ["Kepala daerah provinsi disebut...","gubernur","bupati","wali kota","camat","A","Provinsi dipimpin gubernur; kabupaten oleh bupati; kota oleh wali kota."],
      ["Deklarasi Djuanda tahun 1957 berkaitan dengan...","pembentukan provinsi baru","batas wilayah laut Indonesia","pemilihan presiden","pembentukan ASEAN","B","Deklarasi Djuanda menegaskan laut di antara pulau-pulau sebagai wilayah Indonesia."]
    ],
    "Pendidikan Agama dan Budi Pekerti":[
      ["Sikap optimis ditunjukkan dengan...","mudah menyerah","yakin dapat berhasil dan terus berusaha","menyalahkan keadaan","malas belajar","B","Optimis berarti berpikir positif dan yakin akan hasil usaha."],
      ["Mengerjakan tugas kelompok sesuai bagian yang diberikan menunjukkan sikap...","acuh","egois","tanggung jawab","curang","C","Tanggung jawab berarti menyelesaikan kewajiban dengan baik."],
      ["Cara menjaga kerukunan antarumat beragama adalah...","saling menghormati dan bekerja sama","memaksakan keyakinan","mengejek ajaran lain","menghindari teman berbeda agama","A","Rasa hormat dan kerja sama menjaga kerukunan."],
      ["Sikap bijak dalam bermedia sosial adalah...","mengunggah data pribadi teman tanpa izin","menyebarkan konten yang menghina","membuat komentar kasar","berkomentar sopan dan tidak menyebar hoaks","D","Bijak bermedia sosial berarti santun, jujur, dan bertanggung jawab."],
      ["Sikap yang tepat kepada orang yang lebih tua adalah...","berbicara dengan sopan dan santun","memotong pembicaraannya","membentaknya","tidak mempedulikannya","A","Menghormati orang yang lebih tua adalah akhlak terpuji."],
      ["Cara menghindari bahaya narkoba adalah...","mencoba sedikit saja","memilih pergaulan yang baik dan menolak tawaran narkoba","menyimpan narkoba milik teman","mengikuti ajakan teman tanpa berpikir","B","Pergaulan yang sehat dan berani menolak melindungi diri dari narkoba."],
      ["Sebagai ciptaan Tuhan, lingkungan alam sebaiknya...","dieksploitasi tanpa batas","dibiarkan rusak","dijaga dan dilestarikan","dicemari","C","Menjaga lingkungan adalah wujud syukur dan tanggung jawab manusia."],
      ["Bersikap jujur dan konsisten antara perkataan dan perbuatan disebut...","munafik","plin-plan","manipulatif","integritas","D","Integritas berarti satu kata dengan perbuatan."],
      ["Ciri pemimpin yang baik adalah...","adil dan amanah","sewenang-wenang","mementingkan diri sendiri","mudah marah","A","Pemimpin yang baik bersikap adil dan dapat dipercaya."],
      ["Ketika berhasil meraih prestasi, kita sebaiknya...","menyombongkan diri","bersyukur dan tetap rendah hati","meremehkan teman","berhenti belajar","B","Bersyukur dan rendah hati menjaga kita tetap berkembang."]
    ],
    "PJOK":[
      ["Pemain sepak bola yang melakukan pelanggaran sangat berat akan diberi...","kartu merah","kartu kuning","tendangan sudut","lemparan ke dalam","A","Kartu merah membuat pemain dikeluarkan dari pertandingan."],
      ["Dalam pertandingan bola voli sistem lima set, sebuah tim menang jika memenangkan...","2 set","3 set","4 set","5 set","B","Pertandingan best of five dimenangkan tim yang lebih dulu meraih 3 set."],
      ["Nomor lari estafet yang umum diperlombakan adalah...","2 × 50 m","3 × 200 m","4 × 100 m","5 × 1.000 m","C","Nomor estafet yang umum adalah 4 × 100 m dan 4 × 400 m."],
      ["Lay-up dalam bola basket dilakukan dengan...","menembak dari garis tengah","mengoper ke belakang","memantulkan bola di tempat","dua langkah lalu memasukkan bola ke ring","D","Lay-up adalah tembakan setelah dua langkah mendekati ring."],
      ["Dampak penyalahgunaan narkoba bagi tubuh adalah...","merusak saraf dan menimbulkan kecanduan","membuat tubuh lebih bugar","meningkatkan prestasi","menyembuhkan penyakit","A","Narkoba merusak otak, organ tubuh, dan menimbulkan ketergantungan."],
      ["Gaya lompat tinggi dengan posisi punggung melewati mistar disebut gaya...","gunting","flop (Fosbury)","straddle","jongkok","B","Gaya flop melewati mistar dengan punggung menghadap mistar."],
      ["Senam irama adalah senam yang diiringi...","peluit","aba-aba saja","musik","tepuk tangan","C","Senam irama dilakukan mengikuti iringan musik."],
      ["Kepanjangan P3K adalah...","Pertolongan Pada Penyakit Kronis","Program Pelatihan Penjaga Kesehatan","Pemeriksaan Pertama Pada Kesehatan","Pertolongan Pertama Pada Kecelakaan","D","P3K adalah tindakan awal untuk menolong korban kecelakaan."],
      ["Denyut nadi biasanya diukur pada bagian...","pergelangan tangan atau leher","lutut","telapak kaki","dahi","A","Arteri di pergelangan tangan dan leher mudah diraba untuk mengukur denyut nadi."],
      ["Latihan interval terutama bertujuan meningkatkan...","kelenturan jari","daya tahan kardiorespirasi","keseimbangan diam","kemampuan menulis","B","Latihan interval bergantian antara kerja berat dan istirahat untuk melatih jantung dan paru-paru."]
    ],
    "Seni Budaya":[
      ["Aliran seni lukis yang menggambarkan objek sesuai kenyataan disebut...","realisme","kubisme","surealisme","abstrak","A","Realisme menampilkan objek apa adanya."],
      ["Teknik membuat patung dengan cara membentuk bahan lunak seperti tanah liat disebut...","memahat","mengecor","membutsir","merakit","C","Membutsir adalah teknik menambah dan mengurangi bahan lunak."],
      ["Karya seni grafis memiliki ciri...","hanya dibuat satu kali","dapat dicetak atau diperbanyak","selalu berbentuk tiga dimensi","dibuat dari tanah liat","B","Seni grafis menghasilkan karya cetak yang bisa diperbanyak."],
      ["Aransemen musik adalah...","menciptakan alat musik baru","menghafal lirik lagu","menyanyi tanpa iringan","menata ulang lagu menjadi bentuk sajian baru","D","Aransemen mengubah atau menata lagu agar lebih menarik."],
      ["Tari kreasi adalah tari yang...","dikembangkan dari tari tradisional dengan sentuhan baru","tidak boleh diubah sama sekali","hanya ditarikan di istana","tidak menggunakan musik","A","Tari kreasi berpijak pada tari tradisi lalu dikembangkan."],
      ["Orang yang memimpin dan mengarahkan pementasan teater disebut...","penata rias","sutradara","penonton","penata lampu","B","Sutradara bertanggung jawab atas keseluruhan pementasan."],
      ["Artikulasi dalam teknik vokal berarti...","mengatur napas","tinggi rendahnya nada","pengucapan kata yang jelas","keras lembutnya suara","C","Artikulasi membuat lirik terdengar jelas."],
      ["Kegiatan menyajikan karya seni kepada masyarakat untuk diapresiasi disebut...","produksi","sketsa","kritik","pameran","D","Pameran memperkenalkan karya seni kepada publik."],
      ["Alat musik khas yang digunakan dalam musik keroncong adalah...","cuk dan cak","gamelan","angklung","sasando","A","Cuk dan cak adalah ukulele khas pemberi ciri musik keroncong."],
      ["Tari Jaipong berasal dari daerah...","Jawa Tengah","Sumatra Selatan","Jawa Barat","Bali","C","Jaipong diciptakan Gugum Gumbira di Jawa Barat."]
    ],
    "Prakarya":[
      ["Contoh limbah organik adalah...","kulit buah","kaleng bekas","botol plastik","styrofoam","A","Limbah organik berasal dari makhluk hidup dan mudah terurai."],
      ["Contoh limbah anorganik adalah...","daun kering","botol plastik","sisa sayuran","kotoran hewan","B","Limbah anorganik seperti plastik sulit terurai secara alami."],
      ["Prinsip 3R dalam pengelolaan sampah adalah...","read, review, repeat","run, rest, return","reduce, reuse, recycle","remove, repair, reset","C","Reduce (mengurangi), reuse (menggunakan ulang), recycle (mendaur ulang)."],
      ["Contoh tanaman hias daun adalah...","mawar","melati","anggrek","aglonema","D","Aglonema dinikmati keindahan daunnya."],
      ["Perbanyakan tanaman dengan memotong bagian batang lalu menanamnya disebut...","stek","cangkok","okulasi","merunduk","A","Stek dilakukan dengan menanam potongan batang, daun, atau akar."],
      ["Wirausaha adalah orang yang...","hanya bekerja sebagai karyawan","berani menciptakan dan mengelola usaha sendiri","tidak mau mengambil risiko","menunggu bantuan orang lain","B","Wirausaha kreatif melihat peluang dan berani mengambil risiko."],
      ["Pupuk kompos dibuat dari...","plastik","kaca","limbah organik","logam","C","Kompos adalah hasil penguraian bahan organik."],
      ["Biaya produksi sebuah produk Rp50.000 dan dijual Rp70.000. Keuntungannya adalah...","Rp120.000","Rp50.000","Rp70.000","Rp20.000","D","Keuntungan = harga jual - biaya = Rp70.000 - Rp50.000 = Rp20.000."],
      ["Komponen untuk memutus dan menyambung arus dalam rangkaian listrik sederhana adalah...","saklar","lampu","baterai","resistor","A","Saklar mengatur aliran arus listrik (on/off)."],
      ["Analisis kekuatan, kelemahan, peluang, dan ancaman dalam usaha disebut analisis...","BEP","SWOT","ROI","HPP","B","SWOT: strengths, weaknesses, opportunities, threats."]
    ]
  }
};
// Ubah bank soal menjadi daftar baris: [kelas, mapel, pertanyaan, A, B, C, D, kunci, pembahasan]
const SEED_QUESTIONS=Object.entries(QUESTION_BANK).flatMap(([grade,subjects])=>Object.entries(subjects).flatMap(([subject,rows])=>rows.map(r=>[Number(grade),subject,...r])));
async function seedSampleData(){
  if(!teacherOnly())return;
  const existing=await db.collection("materials").limit(1).get();
  if(!existing.empty&&!window.confirm("Data sudah ada. Tambahkan data contoh lagi?"))return;
  // Firestore membatasi 500 operasi per batch, jadi data dipecah menjadi beberapa batch.
  const writes=[];
  [7,8,9].forEach(grade=>{
    SEED_MATERIALS.forEach(([subject,summary,content])=>{
      writes.push([db.collection("materials").doc(),{grade,subject,chapter:"Bab 1 · Pengantar",title:`${subject} Kelas ${grade} — Pengantar`,summary,content:content+"\n\nCatatan belajar:\nBacalah materi, tuliskan istilah penting, lalu diskusikan contoh penerapannya dengan guru. Materi ini merupakan bahan awal yang dapat dikembangkan sesuai modul ajar sekolah.",created_by:currentUser.uid,created_at:ts()}]);
    });
  });
  SEED_QUESTIONS.forEach(([grade,subject,q,a,b,c,d,correct,explain])=>{
    writes.push([db.collection("questions").doc(),{grade,subject,question_text:q,option_a:a,option_b:b,option_c:c,option_d:d,correct_option:correct,explanation:explain,is_active:true,created_by:currentUser.uid,created_at:ts()}]);
  });
  toast("Menyimpan data contoh...");
  try{
    for(let i=0;i<writes.length;i+=400){
      const batch=db.batch();
      writes.slice(i,i+400).forEach(([ref,data])=>batch.set(ref,data));
      await batch.commit();
    }
  }catch(error){toast(error.message);return}
  toast(`Data contoh berhasil ditambahkan: ${SEED_MATERIALS.length*3} materi dan ${SEED_QUESTIONS.length} soal.`);loadDashboard();
}
document.addEventListener("DOMContentLoaded",()=>{renderSubjects();initFirebase();loadCourses();});
