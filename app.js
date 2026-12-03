const $=id=>document.getElementById(id),rp=x=>"Rp"+Math.round(x).toLocaleString("id-ID");
$("dur").innerHTML=Object.keys(DUR).map(d=>`<option${d=="4–6 jam"?" selected":""}>${d}</option>`).join("");
$("acts").innerHTML=ACT.map((a,i)=>`<label><input type="checkbox" class="act" value="${i}"${i<3?" checked":""}> ${a[0]}</label>`).join("");

function run(){
 const ang=+$("ang").value,kb=+$("kuota").value,masa=$("masa").value,dur=$("dur").value,prio=$("prio").value,mal=$("mal").checked;
 const acts=[...document.querySelectorAll(".act:checked")].map(x=>ACT[+x.value]);
 const o=$("out"),err=[];
 if(!(ang>0))err.push("Anggaran harus lebih dari 0.");
 if(kb<0)err.push("Kebutuhan kuota tidak boleh negatif.");
 if(kb<=0&&!acts.length)err.push("Pilih minimal satu aktivitas atau isi kebutuhan kuota agar dapat diestimasi.");
 if(err.length){o.innerHTML=err.map(e=>`<p class="er">${e}</p>`).join("");return}
 let kuota=kb,est="";
 if(kb<=0){
  const n=acts.length,rows=acts.map(a=>{const j=DUR[dur]/n;return[a[0],j,a[2],j*a[2]*30*FS]});
  kuota=Math.max(1,rows.reduce((s,r)=>s+r[3],0));
  est=`<p>Estimasi kebutuhan: <b>±${kuota.toFixed(1)} GB per bulan</b>. Jika kurang tepat, isi kebutuhan kuota secara manual lalu cari ulang.</p><ul>${rows.map(r=>`<li>${r[0]}: ${r[1].toFixed(2)} jam/hari × ${r[2]} GB/jam ≈ ${r[3].toFixed(2)} GB/bulan</li>`).join("")}</ul><p class="mut">Asumsi: durasi dibagi rata ke tiap aktivitas, dikali laju GB/jam, lalu dikali ${FS} (porsi yang memakai kuota seluler, sisanya Wi-Fi atau idle).</p>`;
 }else est=`<p>Memakai kebutuhan dari Anda: <b>${kuota} GB per bulan</b>.</p>`;
 const today=new Date().toISOString().slice(0,10);
 const rel=new Set(acts.map(a=>a[1]));rel.delete("umum");
 let aktif=CAT.filter(p=>p[11]>=today).map(p=>{
  const al=rel.has(p[6])?.8:.2,be=mal?.8:.3;
  return{id:p[0],op:p[1],nm:p[2],pr:p[3],main:p[4],app:p[5],tp:p[6],loc:p[7],ngt:p[8],d:p[9],jn:p[10],
   KE:p[4]+al*p[5]+be*(p[7]+p[8]),need:kuota*p[9]/30,rel:rel.has(p[6])||(mal&&p[8]>0)}});
 const expired=CAT.length-aktif.length;
 if(!aktif.length){o.innerHTML=`<p class="er">Katalog tidak memiliki paket yang berlaku. Cek aplikasi atau situs resmi operator.</p>`;return}
 const f1=aktif.filter(p=>p.pr<=ang),f2=masa=="semua"?f1:f1.filter(p=>p.jn==masa),ke=l=>l.filter(p=>p.KE>=.5*p.need);
 let cand=ke(f2),cat=[];
 if(!cand.length){
  if(f2.length){cand=f2;cat.push("Tidak ada paket dengan kuota efektif minimal 50% dari kebutuhan. Paket berikut masih dalam anggaran tetapi kuotanya kurang dari kebutuhan.")}
  else if(f1.length){cand=ke(f1).length?ke(f1):f1;cat.push(`Tidak ada paket ${masa} dalam anggaran. Filter masa aktif dilonggarkan dan jenis masa aktif lain ditampilkan.`)}
  else{let pool=masa=="semua"||!aktif.some(p=>p.jn==masa)?aktif:aktif.filter(p=>p.jn==masa);
   cand=[...pool].sort((a,b)=>a.pr-b.pr).slice(0,3);
   cat.push(`Tidak ada paket dalam anggaran ${rp(ang)}. Harga termurah yang berlaku adalah ${rp(Math.min(...aktif.map(p=>p.pr)))}. Paket terdekat berikut MELAMPAUI anggaran. Pertimbangkan masa aktif lebih pendek atau menaikkan anggaran.`)}
 }
 // SAW
 const w=W[prio],idx=m=>ORD.indexOf(m);
 cand.forEach(p=>{p.hg=p.pr/p.KE});
 const lo=Math.min(...cand.map(p=>p.hg)),hi=Math.max(...cand.map(p=>p.hg));
 cand.forEach(p=>{const r=p.KE/p.need;
  p.sk=Math.max(0,Math.min(r,1)-Math.min(.2,Math.max(0,(r-1.5)*.05)));
  p.sh=hi==lo?1:1-(p.hg-lo)/(hi-lo);
  p.sm=masa=="semua"?1:({0:1,1:.5}[Math.abs(idx(p.jn)-idx(masa))]||0);
  p.sb=p.rel?1:.5;
  p.skor=w[0]*p.sk+w[1]*p.sh+w[2]*p.sm+w[3]*p.sb});
 cand.sort((a,b)=>b.skor-a.skor||a.pr-b.pr);
 const top=cand.slice(0,3),maxP=Math.max(...top.map(p=>p.pr));
 const cards=top.map((p,i)=>{
  const L=[`Kuota efektif ±${p.KE.toFixed(1)} GB terhadap kebutuhan ±${p.need.toFixed(1)} GB selama ${p.d} hari (${Math.round(p.KE/p.need*100)}%).`,
   `Harga ${rp(p.pr)} atau ±${rp(p.hg)} per GB efektif dan ±${rp(p.pr/p.d)} per hari.`,
   masa=="semua"||p.jn==masa?`Masa aktif ${p.jn} (${p.d} hari) sesuai preferensi.`:`Masa aktif ${p.jn} berbeda dari preferensi (${masa}).`];
  if(p.rel)L.push("Memiliki kuota khusus yang relevan dengan aktivitas atau jam pemakaian Anda.");
  const T=[];
  if(p.KE<p.need)T.push(`Kuota efektif ±${(p.need-p.KE).toFixed(1)} GB di bawah kebutuhan.`);
  if(p.KE>1.5*p.need)T.push("Kuota jauh melebihi kebutuhan sehingga berpotensi boros.");
  if(p.pr==maxP&&top.length>1)T.push("Harga tertinggi di antara rekomendasi.");
  if(p.pr>ang)T.push(`MELAMPAUI anggaran sebesar ${rp(p.pr-ang)}.`);
  const q=[`${p.main} GB utama`,p.app?`${p.app} GB ${p.tp}`:"",p.loc?`${p.loc} GB lokal`:"",p.ngt?`${p.ngt} GB malam`:""].filter(Boolean).join(" + ");
  return`<div class="card"><span class="rank">#${i+1}</span><h3>${p.op} – ${p.nm}</h3><div class="sbar"><i style="width:${Math.round(p.skor*100)}%"></i></div><div class="m"><div><small>Harga</small><b>${rp(p.pr)}</b></div><div><small>Kuota efektif</small><b>${p.KE.toFixed(1)} GB</b></div><div><small>Masa aktif</small><b>${p.d} hari</b></div><div><small>Skor SAW</small><b>${p.skor.toFixed(3)}</b></div></div><div class="mut">Jenis: ${p.jn} • Kuota: ${q}</div><ul>${L.map(x=>`<li>${x}</li>`).join("")}${T.map(x=>`<li class="w">⚠️ ${x}</li>`).join("")}</ul><div class="mut">Data katalog diperbarui ${UPD}. Pembelian dan aktivasi melalui aplikasi atau situs resmi ${p.op}.</div></div>`}).join("");
 const tb=`<ul>${cand.map(p=>`<li><b>${p.op} – ${p.nm}</b>: kuota ${p.sk.toFixed(2)}, harga ${p.sh.toFixed(2)}, masa aktif ${p.sm.toFixed(2)}, kebutuhan ${p.sb.toFixed(2)} → skor <b>${p.skor.toFixed(3)}</b></li>`).join("")}</ul>`;
 o.innerHTML=`<h2>🧮 Estimasi Kuota</h2>${est}<h2>🏆 Rekomendasi Paket</h2>${cat.map(c=>`<p class="w">${c}</p>`).join("")}${cards}<h2>📐 Rincian Skor SAW</h2><p class="mut">Bobot (${prio}): kuota ${w[0]}, harga ${w[1]}, masa aktif ${w[2]}, kebutuhan ${w[3]}. Urutan tidak dipengaruhi komisi operator. Paket kedaluwarsa tidak diikutkan: ${expired}.</p>${tb}`;
 o.scrollIntoView({behavior:"smooth",block:"start"});
}
$("go").onclick=run;
