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
  return SEED_QUESTIONS.filter(r=>r[0]===subject).map(([subj,q,a,b,c,d,correct,explain],i)=>({id:`seed-${i}`,grade,subject:subj,question_text:q,option_a:a,option_b:b,option_c:c,option_d:d,correct_option:correct,explanation:explain,is_active:true}));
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

// Data contoh: 1 materi dan 1 soal per mata pelajaran untuk tiap kelas (33 materi, 33 soal).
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
const SEED_QUESTIONS=[
  ["Matematika","Hasil dari 12 × 5 adalah...","50","60","65","72","B","12 × 5 = 60."],
  ["Matematika","Hasil dari 3/4 + 1/4 adalah...","1/2","1","3/8","4/8","B","3/4 + 1/4 = 4/4 = 1."],
  ["Matematika","Keliling persegi dengan panjang sisi 6 cm adalah...","12 cm","24 cm","36 cm","18 cm","B","Keliling persegi = 4 × sisi = 4 × 6 = 24 cm."],
  ["Matematika","Manakah yang merupakan bilangan prima?","9","15","17","21","C","17 hanya habis dibagi 1 dan 17."],
  ["Matematika","Luas persegi panjang dengan panjang 8 cm dan lebar 5 cm adalah...","13 cm²","26 cm²","40 cm²","45 cm²","C","Luas = panjang × lebar = 8 × 5 = 40 cm²."],
  ["Matematika","Apa langkah awal yang baik saat menyelesaikan soal cerita?","Langsung menebak jawaban","Mengidentifikasi informasi diketahui dan ditanyakan","Mengabaikan satuan","Menyalin angka tanpa membaca","B","Memahami informasi yang diketahui dan ditanyakan membantu memilih strategi penyelesaian."],
  ["Bahasa Indonesia","Gagasan utama dalam paragraf adalah...","Ide pokok yang dibahas","Kata terakhir paragraf","Nama penulis","Jumlah kalimat","A","Gagasan utama merupakan inti pembahasan paragraf."],
  ["Bahasa Indonesia","Pada kalimat “Ibu memasak di dapur.”, subjeknya adalah...","Ibu","memasak","di dapur","dapur","A","Subjek adalah pelaku dalam kalimat, yaitu Ibu."],
  ["Bahasa Indonesia","Antonim (lawan kata) dari “rajin” adalah...","malas","pintar","giat","tekun","A","Lawan kata rajin adalah malas."],
  ["Bahasa Indonesia","Teks yang berisi langkah-langkah membuat atau melakukan sesuatu disebut teks...","narasi","prosedur","deskripsi","puisi","B","Teks prosedur menjelaskan urutan langkah melakukan sesuatu."],
  ["Bahasa Indonesia","Penulisan kalimat yang benar adalah...","saya pergi ke bandung","Saya pergi ke Bandung","saya Pergi ke bandung","Saya pergi ke bandung","B","Huruf kapital dipakai di awal kalimat dan pada nama kota."],
  ["Bahasa Inggris","What is the correct response to “How are you?”","Good morning","I am fine, thank you","See you tomorrow","My name is Rani","B","“I am fine, thank you” is a common response about how someone feels."],
  ["Bahasa Inggris","What is “buku” in English?","Book","Table","Pen","Bag","A","“Buku” in English is “book”."],
  ["Bahasa Inggris","They ___ playing football.","am","is","are","be","C","The subject “they” uses “are”."],
  ["Bahasa Inggris","The plural form of “child” is...","childs","children","childes","child","B","“Children” is the irregular plural of “child”."],
  ["Bahasa Inggris","We say “Good night” when we...","go to sleep","meet in the morning","eat lunch","arrive at school","A","“Good night” is said before going to bed or when leaving at night."],
  ["IPA","Kegiatan mengamati, mengukur, dan mencatat data termasuk bagian dari...","Penyelidikan ilmiah","Mengarang cerita","Iklan produk","Permainan bahasa","A","Pengamatan dan pencatatan data merupakan bagian dari proses penyelidikan ilmiah."],
  ["IPA","Proses tumbuhan membuat makanan dengan bantuan cahaya matahari disebut...","Respirasi","Fotosintesis","Penguapan","Pembusukan","B","Fotosintesis menghasilkan makanan dan oksigen dengan bantuan cahaya."],
  ["IPA","Benda yang bentuk dan volumenya tetap berwujud...","gas","cair","padat","uap","C","Benda padat memiliki bentuk dan volume tetap."],
  ["IPA","Planet tempat kita tinggal adalah...","Mars","Venus","Jupiter","Bumi","D","Manusia tinggal di planet Bumi."],
  ["IPA","Gas yang diperlukan manusia untuk bernapas adalah...","Oksigen","Nitrogen","Karbon dioksida","Helium","A","Tubuh membutuhkan oksigen untuk respirasi."],
  ["IPS","Kegiatan manusia untuk menghasilkan barang atau jasa disebut...","Konsumsi","Distribusi","Produksi","Komunikasi","C","Produksi adalah kegiatan menghasilkan barang atau jasa."],
  ["IPS","Kebutuhan pokok manusia terdiri dari sandang, pangan, dan...","hiburan","papan","kendaraan","wisata","B","Kebutuhan pokok adalah sandang, pangan, dan papan."],
  ["IPS","Tempat bertemunya penjual dan pembeli disebut...","pasar","sekolah","perpustakaan","bandara","A","Pasar adalah tempat terjadinya jual beli."],
  ["IPS","Proklamasi kemerdekaan Indonesia dibacakan pada tahun...","1942","1945","1950","1960","B","Proklamasi dibacakan pada 17 Agustus 1945."],
  ["IPS","Indonesia terletak di antara benua Asia dan benua...","Afrika","Eropa","Australia","Amerika","C","Indonesia berada di antara benua Asia dan Australia."],
  ["Informatika","Urutan langkah logis untuk menyelesaikan masalah disebut...","Algoritma","Perangkat keras","Jaringan sosial","Kata sandi","A","Algoritma adalah urutan langkah yang logis dan terstruktur untuk menyelesaikan masalah."],
  ["Informatika","Bagian komputer yang berfungsi sebagai pusat pemrosesan data adalah...","Monitor","Printer","Prosesor (CPU)","Speaker","C","CPU memproses instruksi dan data."],
  ["Informatika","Kata sandi yang kuat sebaiknya...","memakai tanggal lahir","menggabungkan huruf, angka, dan simbol","berupa 123456","memakai nama sendiri","B","Kombinasi huruf, angka, dan simbol sulit ditebak."],
  ["Informatika","Contoh perangkat input adalah...","Monitor","Printer","Speaker","Keyboard","D","Keyboard digunakan untuk memasukkan data."],
  ["Informatika","Saat menemukan informasi di internet, sikap yang tepat adalah...","memeriksa kebenarannya sebelum membagikan","langsung membagikan","mempercayai semua berita","menyebarkan tanpa membaca","A","Informasi perlu diperiksa agar tidak menyebarkan hoaks."],
  ["Pendidikan Pancasila","Sikap yang sesuai dengan semangat persatuan dalam keberagaman adalah...","Memaksakan pendapat","Menghargai perbedaan","Mengejek budaya lain","Menolak kerja kelompok","B","Menghargai perbedaan membantu menjaga persatuan."],
  ["Pendidikan Pancasila","Sila pertama Pancasila berbunyi...","Ketuhanan Yang Maha Esa","Kemanusiaan yang adil dan beradab","Persatuan Indonesia","Keadilan sosial bagi seluruh rakyat Indonesia","A","Sila pertama adalah Ketuhanan Yang Maha Esa."],
  ["Pendidikan Pancasila","Lambang sila ketiga Pancasila adalah...","Bintang","Rantai","Pohon beringin","Kepala banteng","C","Sila ketiga, Persatuan Indonesia, berlambang pohon beringin."],
  ["Pendidikan Pancasila","Sesuatu yang harus dilaksanakan oleh seseorang disebut...","hak","wewenang","kebebasan","kewajiban","D","Kewajiban adalah sesuatu yang harus dilaksanakan."],
  ["Pendidikan Pancasila","Cara mengambil keputusan bersama yang sesuai Pancasila adalah...","musyawarah untuk mufakat","memaksakan kehendak","mengundi tanpa diskusi","mengikuti yang terkuat","A","Sila keempat menekankan musyawarah untuk mufakat."],
  ["Pendidikan Agama dan Budi Pekerti","Contoh perilaku jujur di sekolah adalah...","Menyontek saat ujian","Mengakui kesalahan","Mengambil barang teman","Menyalahkan orang lain","B","Kejujuran ditunjukkan dengan berkata dan bertindak sesuai kenyataan."],
  ["Pendidikan Agama dan Budi Pekerti","Menolong teman yang sedang kesulitan menunjukkan sikap...","acuh","egois","peduli","sombong","C","Menolong sesama menunjukkan kepedulian."],
  ["Pendidikan Agama dan Budi Pekerti","Datang ke sekolah tepat waktu merupakan contoh sikap...","disiplin","malas","boros","curang","A","Tepat waktu menunjukkan disiplin."],
  ["Pendidikan Agama dan Budi Pekerti","Mengucapkan terima kasih ketika dibantu menunjukkan sikap...","sombong","iri","malu","menghargai","D","Terima kasih adalah wujud penghargaan kepada orang lain."],
  ["Pendidikan Agama dan Budi Pekerti","Sikap terhadap teman yang berbeda agama adalah...","menjauhinya","menghormati dan bertoleransi","mengejeknya","memaksakan keyakinan","B","Toleransi dan saling menghormati menjaga kerukunan."],
  ["PJOK","Sebelum melakukan aktivitas olahraga, sebaiknya kita...","Langsung berlari cepat","Melakukan pemanasan","Tidak minum sepanjang hari","Mengabaikan instruksi","B","Pemanasan membantu mempersiapkan tubuh sebelum aktivitas fisik."],
  ["PJOK","Lari jarak jauh terutama melatih...","daya tahan jantung dan paru-paru","kemampuan menulis","kemampuan menggambar","pendengaran","A","Lari jarak jauh melatih daya tahan kardiorespirasi."],
  ["PJOK","Contoh pola hidup sehat adalah...","begadang setiap hari","jajan berlebihan","tidur cukup dan olahraga teratur","menunda makan","C","Tidur cukup dan olahraga teratur menjaga kesehatan."],
  ["PJOK","Berikut yang termasuk permainan bola besar adalah...","Kasti","Bulu tangkis","Tenis meja","Bola voli","D","Bola voli, sepak bola, dan basket termasuk permainan bola besar."],
  ["PJOK","Pendinginan setelah olahraga bertujuan untuk...","mengembalikan kondisi tubuh secara bertahap","menambah rasa lelah","menghentikan olahraga selamanya","menghindari minum","A","Pendinginan membantu tubuh kembali normal secara bertahap."],
  ["Seni Budaya","Kegiatan mengamati dan memberi penilaian terhadap karya seni disebut...","Apresiasi seni","Produksi massal","Distribusi","Pengukuran","A","Apresiasi seni adalah kegiatan memahami, menikmati, dan menilai karya seni."],
  ["Seni Budaya","Warna primer terdiri dari...","hijau, ungu, oranye","merah, kuning, biru","hitam, putih, abu-abu","merah muda, cokelat, hijau","B","Merah, kuning, dan biru adalah warna primer."],
  ["Seni Budaya","Alat musik tradisional dari Jawa Barat adalah...","Sasando","Tifa","Angklung","Sape","C","Angklung berasal dari Jawa Barat."],
  ["Seni Budaya","Seni yang menggunakan gerak tubuh yang indah disebut seni...","rupa","musik","teater boneka","tari","D","Seni tari mengungkapkan ekspresi melalui gerak tubuh."],
  ["Seni Budaya","Batik dibuat dengan menorehkan malam (lilin) pada...","kain","kayu","logam","kaca","A","Batik tradisional dibuat pada kain dengan malam."],
  ["Prakarya","Langkah awal sebelum membuat sebuah produk adalah...","Membuang bahan","Merencanakan desain dan kebutuhan","Mengabaikan keselamatan","Menjual produk","B","Perencanaan membantu menentukan tujuan, desain, alat, dan bahan yang diperlukan."],
  ["Prakarya","Botol plastik bekas dapat dimanfaatkan menjadi...","pot tanaman","bahan bakar","makanan","pakaian","A","Barang bekas dapat didaur ulang menjadi kerajinan seperti pot tanaman."],
  ["Prakarya","Alat yang digunakan untuk memotong kertas adalah...","Palu","Sendok","Gunting","Kuas","C","Gunting dipakai untuk memotong kertas."],
  ["Prakarya","Prinsip keselamatan kerja yang benar adalah...","bermain dengan alat tajam","mengabaikan petunjuk","membiarkan alat berserakan","menggunakan alat sesuai fungsinya","D","Alat harus digunakan sesuai fungsi demi keselamatan."],
  ["Prakarya","Menilai kelebihan dan kekurangan produk setelah selesai dibuat disebut...","Membuang","Evaluasi","Mengabaikan","Menunda","B","Evaluasi dilakukan untuk menilai dan memperbaiki hasil karya."]
];
async function seedSampleData(){
  if(!teacherOnly())return;
  const existing=await db.collection("materials").limit(1).get();
  if(!existing.empty&&!window.confirm("Data sudah ada. Tambahkan data contoh lagi?"))return;
  const batch=db.batch();
  [7,8,9].forEach(grade=>{
    SEED_MATERIALS.forEach(([subject,summary,content])=>{
      batch.set(db.collection("materials").doc(),{grade,subject,chapter:"Bab 1 · Pengantar",title:`${subject} Kelas ${grade} — Pengantar`,summary,content:content+"\n\nCatatan belajar:\nBacalah materi, tuliskan istilah penting, lalu diskusikan contoh penerapannya dengan guru. Materi ini merupakan bahan awal yang dapat dikembangkan sesuai modul ajar sekolah.",created_by:currentUser.uid,created_at:ts()});
    });
    SEED_QUESTIONS.forEach(([subject,q,a,b,c,d,correct,explain])=>{
      batch.set(db.collection("questions").doc(),{grade,subject,question_text:q,option_a:a,option_b:b,option_c:c,option_d:d,correct_option:correct,explanation:explain,is_active:true,created_by:currentUser.uid,created_at:ts()});
    });
  });
  try{await batch.commit()}catch(error){toast(error.message);return}
  toast("Data contoh berhasil ditambahkan.");loadDashboard();
}
document.addEventListener("DOMContentLoaded",()=>{renderSubjects();initFirebase();loadCourses();});
