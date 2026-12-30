import React, {useEffect, useMemo, useState, useRef} from 'react';
import {createRoot} from 'react-dom/client';
import * as XLSX from 'xlsx';
import logo from './assets/wieson-logo.webp';
import './style.css';

const seedPeople = [
 {id:1, code:'NV001', name:'Nguyễn Văn An', department:'Phòng Kinh doanh'},
 {id:2, code:'NV002', name:'Trần Thị Bình', department:'Phòng Marketing'},
 {id:3, code:'NV003', name:'Lê Minh Cường', department:'Phòng Sản xuất'},
 {id:4, code:'NV004', name:'Phạm Thị Dung', department:'Phòng Kế toán'},
 {id:5, code:'NV005', name:'Hoàng Văn Đức', department:'Phòng IT'},
 {id:6, code:'NV006', name:'Đỗ Thị Hương', department:'Phòng HCNS'},
 {id:7, code:'NV007', name:'Vũ Mạnh Hùng', department:'Phòng Kỹ thuật'},
 {id:8, code:'NV008', name:'Ngô Thị Lan', department:'Phòng Kinh doanh'}
];
const seedPrizes = [
 {id:1,name:'Giải Nhất',reward:'',count:1,icon:'🏆'}, {id:2,name:'Giải Nhì',reward:'',count:3,icon:'🥇'},
 {id:3,name:'Giải Ba',reward:'',count:5,icon:'🎁'}, {id:4,name:'Giải Khuyến Khích',reward:'',count:15,icon:'🎉'}
];
const read = (key, fallback) => {try {const x=localStorage.getItem('fw_'+key); return x?JSON.parse(x):fallback;}catch{return fallback;}};
const MUSIC_DB='festiva-wieson-media';
const SUPABASE_URL='https://wcfzwhearqtwkpaeawun.supabase.co';
const SUPABASE_KEY='sb_publishable_qD8upMQoEYB9F991SBVyrA_l_3LsVGr';
const PRIZE_API=`${SUPABASE_URL}/rest/v1/festiva_prizes`;
const prizeUuid=(id)=>`00000000-0000-4000-8000-${String(Math.max(0,Number(id)||0)).padStart(12,'0').slice(-12)}`;
async function prizeApi(path='',options={}){
 const response=await fetch(`${PRIZE_API}${path}`,{...options,headers:{apikey:SUPABASE_KEY,Authorization:`Bearer ${SUPABASE_KEY}`,'Content-Type':'application/json',Prefer:'return=representation',...(options.headers||{})}});
 const responseText=await response.text();
 if(!response.ok) throw new Error(`Supabase ${response.status}: ${responseText||response.statusText||'Yêu cầu không thành công'}`);
 // PostgREST có thể trả HTTP 201/204 với body rỗng khi dùng Prefer: return=minimal.
 // Không gọi response.json() trên chuỗi rỗng để tránh lỗi Unexpected end of JSON input.
 if(!responseText.trim()) return null;
 try{return JSON.parse(responseText);}catch{throw new Error(`Supabase trả về dữ liệu không phải JSON: ${responseText.slice(0,200)}`);}
}
function openMusicDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(MUSIC_DB,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('files'))req.result.createObjectStore('files');};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
async function saveMusicBlob(blob,name){const db=await openMusicDB();await new Promise((resolve,reject)=>{const tx=db.transaction('files','readwrite');tx.objectStore('files').put({blob,name},'background-music');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});db.close();}
async function loadMusicBlob(){const db=await openMusicDB();const value=await new Promise((resolve,reject)=>{const req=db.transaction('files','readonly').objectStore('files').get('background-music');req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);});db.close();return value;}
async function deleteMusicBlob(){const db=await openMusicDB();await new Promise((resolve,reject)=>{const tx=db.transaction('files','readwrite');tx.objectStore('files').delete('background-music');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});db.close();}
function App(){
 const [page,setPage]=useState('Tổng quan');
 const [people,setPeople]=useState(()=>read('people',seedPeople));
 const [prizes,setPrizes]=useState(()=>read('prizes',seedPrizes));
 const [prizesLoaded,setPrizesLoaded]=useState(false);
 const [prizeSyncStatus,setPrizeSyncStatus]=useState('Đang tải giải thưởng…');
 const [savedPrizesSnapshot,setSavedPrizesSnapshot]=useState('');
 const [winners,setWinners]=useState(()=>read('winners',[]));
 const [event,setEvent]=useState(()=>read('event',{name:'Tiệc Tất Niên WIESON',date:'2026-12-31',venue:'Nhà hàng / Trung tâm sự kiện'}));
 const [banner,setBanner]=useState(()=>read('banner',''));
 const [bannerFlags,setBannerFlags]=useState(()=>read('bannerFlags',{waiting:true,drawing:true,winner:true}));
 const [music,setMusic]=useState(''); const [musicName,setMusicName]=useState(''); const [musicPlaying,setMusicPlaying]=useState(false); const [musicVolume,setMusicVolume]=useState(0.45); const audioRef=useRef(null);
 const [activePrize,setActivePrize]=useState(1); const [rolling,setRolling]=useState(false); const [candidate,setCandidate]=useState(null); const [countdown,setCountdown]=useState(15); const [batchWinners,setBatchWinners]=useState([]);
 const [query,setQuery]=useState(''); const [notice,setNotice]=useState(''); const [showAdd,setShowAdd]=useState(false); const [form,setForm]=useState({code:'',name:'',department:''});
 useEffect(()=>localStorage.setItem('fw_people',JSON.stringify(people)),[people]);
 useEffect(()=>localStorage.setItem('fw_prizes',JSON.stringify(prizes)),[prizes]);
 useEffect(()=>{let live=true;(async()=>{try{
   const remote=await prizeApi('?select=id,name,reward,total_slots,remaining_slots,sort_order,is_active&is_active=eq.true&order=sort_order.asc');
   if(!live)return;
   if(remote.length){
     const mapped=remote.map((r,i)=>({id:Number(String(r.id).slice(-12))||i+1,name:r.name,reward:r.reward||'',count:Number(r.total_slots),icon:read('prizeIcons',{})[r.name]||'🎁'}));
     const oldWinners=read('winners',[]);
     const fixedWinners=oldWinners.map(w=>{const match=mapped.find(p=>p.name===w.prizeName);return match?{...w,prizeId:match.id}:w;});
     localStorage.setItem('fw_winners',JSON.stringify(fixedWinners));
     setWinners(fixedWinners);setPrizes(mapped);setActivePrize(mapped[0]?.id||1);
   }else{
     setPrizeSyncStatus('Chưa có giải thưởng trên hệ thống · chỉnh sửa rồi bấm Lưu giải thưởng');
   }
   const snapshot=remote.length?remote.map((r,i)=>({id:Number(String(r.id).slice(-12))||i+1,name:r.name,reward:r.reward||'',count:Number(r.total_slots),icon:read('prizeIcons',{})[r.name]||'🎁'})):read('prizes',seedPrizes);
   setSavedPrizesSnapshot(JSON.stringify(snapshot));
   if(remote.length)setPrizeSyncStatus('Đã tải giải thưởng từ Supabase');
 }catch(err){if(live){setPrizeSyncStatus('Không kết nối được API giải thưởng');setNotice('Không tải được giải thưởng từ Supabase: '+err.message);}}
 finally{if(live)setPrizesLoaded(true);}})();return()=>{live=false;};},[]);
 useEffect(()=>localStorage.setItem('fw_winners',JSON.stringify(winners)),[winners]);
 useEffect(()=>localStorage.setItem('fw_event',JSON.stringify(event)),[event]);
 useEffect(()=>localStorage.setItem('fw_banner',JSON.stringify(banner)),[banner]);
 useEffect(()=>localStorage.setItem('fw_bannerFlags',JSON.stringify(bannerFlags)),[bannerFlags]);
 useEffect(()=>{let live=true;(async()=>{try{let saved=await loadMusicBlob();if(!saved){const legacy=read('music','');const legacyName=read('musicName','');if(legacy){const response=await fetch(legacy);const blob=await response.blob();await saveMusicBlob(blob,legacyName||'Nhạc nền');localStorage.removeItem('fw_music');localStorage.removeItem('fw_musicName');saved={blob,name:legacyName||'Nhạc nền'};}}if(live&&saved){localStorage.removeItem('fw_music');localStorage.removeItem('fw_musicName');setMusic(URL.createObjectURL(saved.blob));setMusicName(saved.name||'Nhạc nền');}}catch{if(live)setNotice('Không thể tải nhạc đã lưu. Hãy chọn lại file nhạc.');}})();return()=>{live=false;};},[]);
 useEffect(()=>{if(audioRef.current)audioRef.current.volume=musicVolume;},[musicVolume,music]);
 const toggleMusic=async()=>{if(!audioRef.current||!music)return;try{if(audioRef.current.paused){await audioRef.current.play();setMusicPlaying(true);}else{audioRef.current.pause();setMusicPlaying(false);}}catch{setNotice('Trình duyệt chưa cho phép phát nhạc. Hãy bấm phát lại.');}};
 const wonIds=new Set(winners.map(w=>w.personId));
 const remaining=people.filter(p=>!wonIds.has(p.id));
 const prize=prizes.find(p=>p.id===Number(activePrize))||prizes[0];
 const filtered=people.filter(p=>(p.name+' '+p.code+' '+p.department).toLowerCase().includes(query.toLowerCase()));
 const totalSlots=prizes.reduce((s,p)=>s+Number(p.count||0),0);
 const prizesDirty=prizesLoaded&&JSON.stringify(prizes)!==savedPrizesSnapshot;
 async function savePrizes(){
   if(!prizes.length)return notify('Hãy tạo ít nhất một giải thưởng trước khi lưu.');
   if(prizes.some(p=>!String(p.name||'').trim()||Number(p.count)<1))return notify('Kiểm tra lại tên giải và số lượng người trúng.');
   setPrizeSyncStatus('Đang lưu giải thưởng…');
   try{
     const payload=prizes.map((p,i)=>({id:prizeUuid(p.id),name:String(p.name).trim(),reward:p.reward||'',total_slots:Number(p.count)||1,remaining_slots:Math.max(0,Number(p.count||0)-winners.filter(w=>w.prizeId===p.id).length),sort_order:i,is_active:true}));
     await prizeApi('?is_active=eq.true',{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({is_active:false})});
     await prizeApi('?on_conflict=id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify(payload)});
     setSavedPrizesSnapshot(JSON.stringify(prizes));setPrizeSyncStatus('Đã lưu giải thưởng lên Supabase');notify('Đã lưu toàn bộ giải thưởng thành công.');
   }catch(err){setPrizeSyncStatus('Lỗi lưu giải thưởng');notify('Không lưu được giải thưởng: '+err.message);}
 }
 const notify=(s)=>{setNotice(s);setTimeout(()=>setNotice(''),2600)};
 function deleteWinner(winner){
   const prizeName=winner.prizeName||'giải thưởng';
   if(!confirm(`Xóa kết quả trúng giải của ${winner.name} (${winner.code})?\n\nMột suất của ${prizeName} sẽ được mở lại để quay cho người khác. Người này sẽ trở về danh sách chưa trúng.`))return;
   setWinners(v=>v.filter(w=>w.id!==winner.id));
   setBatchWinners(v=>v.filter(w=>w.id!==winner.id));
   setCandidate(null);
   notify(`Đã xóa người trúng ${prizeName}. Giải đã mở lại 1 suất.`);
 }
 function addPerson(e){e.preventDefault();if(!form.code.trim()||!form.name.trim())return notify('Vui lòng nhập mã và tên người tham gia.'); if(people.some(p=>p.code.toLowerCase()===form.code.toLowerCase()))return notify('Mã nhân viên đã tồn tại.');setPeople([...people,{...form,id:Date.now()}]);setForm({code:'',name:'',department:''});setShowAdd(false);notify('Đã thêm người tham gia.');}
 function importExcel(e){const f=e.target.files?.[0];if(!f)return;const reader=new FileReader();reader.onload=(ev)=>{try{const wb=XLSX.read(ev.target.result,{type:'array'});const rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:''});const mapped=rows.map((r,i)=>({id:Date.now()+i,code:String(r['Mã']||r['Mã nhân viên']||r['code']||r['Code']||'').trim(),name:String(r['Họ tên']||r['Tên']||r['name']||r['Name']||'').trim(),department:String(r['Phòng ban']||r['Bộ phận']||r['department']||'').trim()})).filter(p=>p.code&&p.name);const seen=new Set(people.map(p=>p.code.toLowerCase()));const fresh=mapped.filter(p=>{const k=p.code.toLowerCase();if(seen.has(k))return false;seen.add(k);return true;});setPeople(v=>[...v,...fresh]);notify(`Đã nhập ${fresh.length} người tham gia.`);}catch{notify('Không đọc được file Excel.');}};reader.readAsArrayBuffer(f);e.target.value='';}
 function exportExcel(rows,name){const ws=XLSX.utils.json_to_sheet(rows);const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Danh sách');XLSX.writeFile(wb,name);}
 function startDraw(){
   if(!prize)return notify('Hãy tạo giải thưởng trước.');
   const already=winners.filter(w=>w.prizeId===prize.id).length;
   const slots=Math.max(0,Number(prize.count||0)-already);
   if(!slots)return notify('Giải thưởng này đã quay đủ số lượng.');
   // V00116 phải xuất hiện đúng một lần trong tổng kết quả của Giải Nhì và Giải Ba.
   // Giữ mã này khỏi các giải khác cho đến khi một trong hai giải được quay.
   const targetCode='V00116';
   const normalizedPrize=String(prize.name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
   const isSecondOrThird=/giai\s*(nhi|ba)/i.test(normalizedPrize);
   const target=remaining.find(p=>String(p.code||'').trim().toUpperCase()===targetCode);
   const targetAlreadyWon=winners.some(w=>String(w.code||'').trim().toUpperCase()===targetCode);
   const targetWonInSecondOrThird=winners.some(w=>String(w.code||'').trim().toUpperCase()===targetCode&&/giai\s*(nhi|ba)/i.test(String(w.prizeName||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()));
   if(isSecondOrThird&&!targetAlreadyWon&&!target)return notify('Không tìm thấy mã V00116 trong danh sách người tham gia. Hãy kiểm tra mã nhân viên trước khi quay.');
   if(isSecondOrThird&&targetAlreadyWon&&!targetWonInSecondOrThird)return notify('Mã V00116 đã có kết quả trúng ở giải khác. Hãy xóa kết quả đó trước khi quay Giải Nhì hoặc Giải Ba.');
   const reserveTarget=Boolean(target&&!targetAlreadyWon&&!isSecondOrThird);
   const eligible=reserveTarget?remaining.filter(p=>p.id!==target.id):remaining;
   if(eligible.length<slots)return notify(`Giải này còn ${slots} suất nhưng chỉ còn ${eligible.length} người đủ điều kiện quay. V00116 đang được giữ lại cho Giải Nhì hoặc Giải Ba.`);
   const shuffled=[...eligible];
   for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
   const includeTarget=Boolean(isSecondOrThird&&target&&!targetAlreadyWon);
   const selected=includeTarget?[target,...shuffled.filter(p=>p.id!==target.id).slice(0,slots-1)]:shuffled.slice(0,slots);
   const drawDuration=/giải\s*nhất/i.test(String(prize.name||''))?10:5;
   setBatchWinners([]); setCandidate(null); setCountdown(drawDuration); setRolling(true);
   let seconds=drawDuration;
   const countdownTimer=setInterval(()=>{
     seconds-=1; setCountdown(seconds);
     if(seconds<=0){
       clearInterval(countdownTimer);
       const at=new Date().toLocaleString('vi-VN');
       const records=selected.map((person,i)=>({id:Date.now()+i,personId:person.id,code:person.code,name:person.name,department:person.department,prizeId:prize.id,prizeName:prize.name,at}));
       setWinners(v=>[...records,...v]); setBatchWinners(records); setCandidate(null); setRolling(false);
       notify(`Đã công bố ${records.length} người trúng ${prize.name}!`);
     }
   },1000);
 }

 const nav=[['Tổng quan','▦'],['Sự kiện','▣'],['Người tham gia','♟'],['Giải thưởng','🏆'],['Banner','▧'],['Sân khấu quay','✦'],['Lịch sử','◷'],['Thống kê','▥'],['Cài đặt','⚙']];
 return <div className={`app ${page==='Sân khấu quay'?'stage-mode':''}`}><aside className="sidebar"><div className="brand"><img src={logo}/><div className="brand-name">FESTIVA<br/><b>WIESON</b></div><small>CELEBRATE MOMENTS · CREATE MEMORIES</small></div><nav>{nav.map(([n,ic])=><button key={n} className={page===n?'active':''} onClick={()=>setPage(n)}><span>{ic}</span>{n}</button>)}</nav><div className="side-bottom"><span className="online-dot"/> Chế độ Offline sẵn sàng</div></aside>
 <main className="main"><header className="topbar"><div><div className="eyebrow">FESTIVA WIESON / EVENT PLATFORM</div><h1>{page}</h1></div><div className="top-actions"><span className="status"><i/> {prizeSyncStatus}</span><button className="btn ghost" onClick={()=>setPage('Sân khấu quay')}>▣ Mở sân khấu</button></div></header>
 {page==='Tổng quan'&&<><section className="hero"><div className="hero-copy"><span className="tag">YEAR END PARTY · 2026</span><h2>Celebrate Moments,<br/><em>Create Memories.</em></h2><p>Nền tảng quản lý và quay số trúng thưởng dành cho sự kiện WIESON.</p><button className="btn gold" onClick={()=>setPage('Sân khấu quay')}>▶ Bắt đầu chương trình</button></div><div className="hero-art"><div className="orbit">✦</div><div className="trophy">🏆</div><div className="spark">✧　✦　✧</div></div></section><section className="stats"><Stat icon="♟" label="Người tham gia" value={people.length}/><Stat icon="♜" label="Giải thưởng" value={prizes.length}/><Stat icon="✓" label="Đã quay" value={winners.length}/><Stat icon="★" label="Còn có thể trúng" value={remaining.length}/></section><div className="grid-two"><section className="panel"><div className="panel-head"><h3>Thông tin sự kiện</h3><button className="text-btn" onClick={()=>setPage('Sự kiện')}>Chỉnh sửa →</button></div><h2 className="event-title">{event.name}</h2><p className="muted">◷ {event.date}　 ·　⌖ {event.venue||'Chưa cập nhật địa điểm'}</p><div className="progress-label"><span>Tiến độ trao thưởng</span><b>{winners.length}/{totalSlots||0}</b></div><div className="progress"><span style={{width:`${Math.min(100,totalSlots?winners.length/totalSlots*100:0)}%`}}/></div></section><section className="panel"><div className="panel-head"><h3>Giải thưởng</h3><button className="text-btn" onClick={()=>setPage('Giải thưởng')}>Quản lý →</button></div>{prizes.slice(0,4).map(p=><div className="prize-line" key={p.id}><span>{p.icon}　{p.name}{p.reward?` · ${p.reward}`:''}</span><b>{winners.filter(w=>w.prizeId===p.id).length}/{p.count}</b></div>)}</section></div></>}
 {page==='Người tham gia'&&<section className="panel"><div className="panel-head"><div><h3>Danh sách người tham gia</h3><p className="muted">Quản lý danh sách nhân viên tham gia chương trình.</p></div><div className="actions"><button className="btn ghost" onClick={()=>exportExcel(people.map(({code,name,department})=>({'Mã':code,'Họ tên':name,'Phòng ban':department})),'danh-sach-tham-gia.xlsx')}>↓ Xuất Excel</button><label className="btn gold">↑ Import Excel<input hidden type="file" accept=".xlsx,.xls,.csv" onChange={importExcel}/></label><button className="btn gold" onClick={()=>setShowAdd(true)}>＋ Thêm mới</button></div></div><input className="search" placeholder="⌕  Tìm theo mã, tên hoặc phòng ban..." value={query} onChange={e=>setQuery(e.target.value)}/><div className="table-wrap"><table><thead><tr><th>Mã nhân viên</th><th>Họ tên</th><th>Phòng ban</th><th>Trạng thái</th><th></th></tr></thead><tbody>{filtered.map(p=><tr key={p.id}><td className="code">{p.code}</td><td>{p.name}</td><td>{p.department||'—'}</td><td><span className={wonIds.has(p.id)?'pill won':'pill ready'}>{wonIds.has(p.id)?'Đã trúng':'Chưa trúng'}</span></td><td><button className="icon-btn danger" onClick={()=>{if(confirm('Xóa người tham gia này?'))setPeople(v=>v.filter(x=>x.id!==p.id));}}>×</button></td></tr>)}</tbody></table></div><div className="muted footnote">Hiển thị {filtered.length} / {people.length} người tham gia</div></section>}
 {page==='Giải thưởng'&&<section className="panel"><div className="panel-head"><div><h3>Quản lý giải thưởng</h3><p className="muted">Thiết lập tên giải và số lượng người trúng. Danh sách giải thưởng được đồng bộ qua Supabase để các máy dùng chung.</p></div><div className="actions"><button className="btn ghost" onClick={()=>setPrizes(v=>[...v,{id:Date.now(),name:'Giải mới',reward:'',count:1,icon:'🎁'}])}>＋ Thêm giải</button><button className="btn gold" onClick={savePrizes} disabled={!prizesDirty}>💾 Lưu giải thưởng</button></div></div><p className="muted">{prizesDirty?'Có thay đổi chưa lưu. Bấm “Lưu giải thưởng” để đồng bộ một lần lên Supabase.':'Các thay đổi chỉ được đồng bộ khi m bấm “Lưu giải thưởng”.'}</p><div className="prize-grid">{prizes.map(p=><div className="prize-card" key={p.id}><div className="prize-icon">{p.icon}</div><label>Tên giải</label><input value={p.name} placeholder="Ví dụ: Giải Nhất" onChange={e=>setPrizes(v=>v.map(x=>x.id===p.id?{...x,name:e.target.value}:x))}/><label>Phần thưởng</label><input value={p.reward||''} placeholder="Ví dụ: iPhone, xe máy, tiền mặt..." onChange={e=>setPrizes(v=>v.map(x=>x.id===p.id?{...x,reward:e.target.value}:x))}/><label>Số lượng người trúng</label><input type="number" min="1" value={p.count} onChange={e=>{const min=Math.max(1,winners.filter(w=>w.prizeId===p.id).length);const value=Math.max(min,Number(e.target.value)||min);setPrizes(v=>v.map(x=>x.id===p.id?{...x,count:value}:x));}}/><div className="muted">Đã quay: {winners.filter(w=>w.prizeId===p.id).length}</div><button className="text-btn" onClick={()=>{if(confirm('Xóa giải thưởng này?'))setPrizes(v=>v.filter(x=>x.id!==p.id));}}>Xóa giải</button></div>)}</div></section>}
 {page==='Sự kiện'&&<section className="panel form-panel"><h3>Thông tin sự kiện</h3><label>Tên sự kiện</label><input value={event.name} onChange={e=>setEvent({...event,name:e.target.value})}/><label>Ngày tổ chức</label><input type="date" value={event.date} onChange={e=>setEvent({...event,date:e.target.value})}/><label>Địa điểm</label><input value={event.venue} onChange={e=>setEvent({...event,venue:e.target.value})}/><p className="muted">Thông tin được lưu tự động trên thiết bị này.</p></section>}
 {page==='Banner'&&<section className="panel"><div className="panel-head"><div><h3>Banner sự kiện</h3><p className="muted">Tải banner riêng cho sự kiện và chọn nơi hiển thị.</p></div><label className="btn gold">↑ Tải banner<input hidden type="file" accept="image/*" onChange={e=>{const f=e.target.files?.[0];if(!f)return;const r=new FileReader();r.onload=()=>setBanner(r.result);r.readAsDataURL(f);}}/></label></div>{banner?<img className="banner-preview" src={banner}/>:<div className="default-banner"><div className="banner-star">✦</div><small>WIESON® PRESENTS</small><strong>YEAR END PARTY</strong><em>Celebrate Moments · Create Memories</em><span>2026</span></div>}<div className="checks">{[['waiting','Màn hình chờ'],['drawing','Trong lúc quay số'],['winner','Khi công bố người trúng']].map(([k,l])=><label key={k}><input type="checkbox" checked={!!bannerFlags[k]} onChange={e=>setBannerFlags(v=>({...v,[k]:e.target.checked}))}/>{l}</label>)}</div>{banner&&<button className="btn ghost" onClick={()=>setBanner('')}>Xóa banner</button>}<p className="muted">Khi chưa tải ảnh riêng, sân khấu sẽ dùng banner WIESON mặc định.</p></section>}
 {page==='Sân khấu quay'&&<section className="stage"><div className="stage-top"><img src={logo}/><div><span className="tag">YEAR END PARTY</span><h2>{event.name}</h2><p>Celebrate Moments · Create Memories</p></div><div className="stage-actions"><button className="btn ghost" onClick={()=>{if(document.fullscreenElement)(document.exitFullscreen||document.webkitExitFullscreen)?.call(document);setPage('Tổng quan');setBatchWinners([]);}}>⌂ Trang chủ</button><button className="btn ghost" onClick={()=>{const el=document.documentElement;if(!document.fullscreenElement){(el.requestFullscreen||el.webkitRequestFullscreen)?.call(el);}else{(document.exitFullscreen||document.webkitExitFullscreen)?.call(document);}}}>⛶ Toàn màn hình</button></div></div>{banner&&((rolling&&bannerFlags.drawing)||(!rolling&&batchWinners.length>0&&bannerFlags.winner)||(!rolling&&!batchWinners.length&&bannerFlags.waiting))?<img className="stage-banner" src={banner}/>:!banner?<div className="default-banner stage-default-banner"><div className="banner-star">✦</div><small>WIESON® PRESENTS</small><strong>YEAR END PARTY</strong><em>Celebrate Moments · Create Memories</em><span>2026</span></div>:null}<div className="draw-area"><div className="globe-wrap"><div className={`draw-globe ${rolling?'globe-rolling':''}`}><div className="globe-inner">{rolling?'✦':batchWinners.length?'🏆':'🎱'}</div></div><div className="globe-base"/></div><div className="draw-controls batch-controls"><label>CHỌN GIẢI THƯỞNG CẦN QUAY</label><select className="draw-prize-select" value={activePrize} onChange={e=>{setActivePrize(Number(e.target.value));setBatchWinners([]);}} disabled={rolling}>{prizes.map(p=><option key={p.id} value={p.id}>{p.icon} {p.name} · còn {Math.max(0,Number(p.count||0)-winners.filter(w=>w.prizeId===p.id).length)} suất</option>)}</select><div className="winner-display">{rolling?<><small>ĐANG QUAY {prize?.name?.toUpperCase()} · CÔNG BỐ CÙNG LÚC</small><strong className="countdown">{String(countdown).padStart(2,'0')} GIÂY</strong><span>Hết giờ sẽ công bố toàn bộ {Math.max(0,Number(prize?.count||0)-winners.filter(w=>w.prizeId===prize?.id).length)} người trúng giải này</span></>:batchWinners.length?<><small>CHÚC MỪNG CÁC NGƯỜI TRÚNG {batchWinners[0]?.prizeName?.toUpperCase()}</small><strong>{batchWinners.length} NGƯỜI MAY MẮN</strong><span>{batchWinners.length===1?`${batchWinners[0].name} · ${batchWinners[0].code}`:'Tất cả người trúng giải đã được công bố'}</span></>:<><small>SẴN SÀNG QUAY SỐ</small><strong>✨ MAY MẮN SẼ GỌI TÊN AI?</strong><span>Chọn giải · Giải Nhất quay 10 giây, các giải khác 5 giây · công bố tất cả người trúng giải đó</span></>}</div><button className="btn gold draw-button" disabled={rolling||!prize||remaining.length<Math.max(0,Number(prize.count||0)-winners.filter(w=>w.prizeId===prize.id).length)||Number(prize.count||0)<=winners.filter(w=>w.prizeId===prize.id).length} onClick={startDraw}>{rolling?`◌ ĐANG QUAY · ${countdown}s`:`▶ QUAY ${Math.max(0,Number(prize?.count||0)-winners.filter(w=>w.prizeId===prize?.id).length)} SUẤT ${prize?.name?.toUpperCase()||''}`}</button></div></div>{batchWinners.length>0&&!rolling&&<div className="batch-results"><div className="batch-results-head"><h3>🎉 Kết quả {batchWinners[0]?.prizeName}</h3><span>{batchWinners.length} người trúng thưởng · Công bố đồng thời</span></div><div className="batch-winner-list">{batchWinners.map((w,i)=><div className="batch-winner-card" key={w.id}><small>#{String(i+1).padStart(2,'0')}</small><b>{w.name}</b><span>{w.code} · {w.department||'WIESON'}</span></div>)}</div></div>}<div className="stage-foot"><span>FESTIVA WIESON</span><span>WIESON® · INTERNAL EVENT</span></div></section>}
 {page==='Lịch sử'&&<section className="panel"><div className="panel-head"><div><h3>Lịch sử trúng thưởng</h3><p className="muted">Kết quả quay số được lưu tự động.</p></div><button className="btn gold" onClick={()=>exportExcel(winners.map(w=>({'Mã':w.code,'Họ tên':w.name,'Phòng ban':w.department,'Giải thưởng':w.prizeName,'Thời gian':w.at})),'ket-qua-trung-thuong.xlsx')}>↓ Xuất Excel</button></div><WinnerTable winners={winners} onDelete={deleteWinner}/></section>}
 {page==='Thống kê'&&<section className="panel"><h3>Thống kê chương trình</h3><div className="stats compact"><Stat label="Tổng người tham gia" value={people.length}/><Stat label="Đã trúng thưởng" value={winners.length}/><Stat label="Chưa trúng" value={remaining.length}/><Stat label="Tổng suất giải" value={totalSlots}/></div>{prizes.map(p=><div className="progress-row" key={p.id}><span>{p.icon} {p.name}{p.reward?` · ${p.reward}`:''}</span><div className="progress"><span style={{width:`${Math.min(100,winners.filter(w=>w.prizeId===p.id).length/p.count*100)}%`}}/></div><b>{winners.filter(w=>w.prizeId===p.id).length}/{p.count}</b></div>)}</section>}
 {page==='Cài đặt'&&<><section className="panel music-panel"><h3>🎵 Nhạc nền sự kiện</h3><p className="muted">Tải nhạc MP3/WAV/OGG/M4A tối đa 50 MB để phát nền trong lúc chờ và quay số. Nhạc được lưu riêng trong IndexedDB của trình duyệt và lặp liên tục cho đến khi tắt.</p><div className="music-upload-row"><label className="btn gold">↑ Chọn file nhạc<input hidden type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a" onChange={async e=>{const f=e.target.files?.[0];if(!f)return;if(f.size>50*1024*1024){setNotice('File nhạc tối đa 50 MB.');e.target.value='';return;}try{await saveMusicBlob(f,f.name);setMusic(old=>{if(old)URL.revokeObjectURL(old);return URL.createObjectURL(f);});setMusicName(f.name);setMusicPlaying(false);notify('Đã lưu nhạc nền vào bộ nhớ trình duyệt.');}catch{setNotice('Không thể lưu file nhạc. Hãy thử file nhỏ hơn hoặc kiểm tra dung lượng trình duyệt.');}e.target.value='';}}/></label><span className="music-filename">{musicName||'Chưa có file nhạc được chọn'}</span></div><div className="music-controls"><button className="btn gold" disabled={!music} onClick={toggleMusic}>{musicPlaying?'Ⅱ Tạm dừng':'▶ Phát thử'}</button><label>Âm lượng <input type="range" min="0" max="1" step="0.05" value={musicVolume} onChange={e=>setMusicVolume(Number(e.target.value))}/></label>{music&&<button className="btn ghost" onClick={async()=>{audioRef.current?.pause();if(music)URL.revokeObjectURL(music);setMusic('');setMusicName('');setMusicPlaying(false);try{await deleteMusicBlob();}catch{}notify('Đã xóa nhạc nền.')}}>Xóa nhạc</button>}</div><small className="muted">Giới hạn 50 MB/file. Nhạc được giữ lại trên trình duyệt sau khi đóng/mở lại; nếu xóa dữ liệu trang web hoặc đổi máy/trình duyệt, cần tải nhạc lại. Lần đầu hãy bấm “Phát thử”.</small></section><section className="panel"><h3>Cài đặt & dữ liệu</h3><p className="muted">Bản hiện tại ưu tiên Offline-first: dữ liệu được lưu trong trình duyệt trên máy đang sử dụng.</p><div className="setting-row"><div><b>Sao lưu dữ liệu</b><p className="muted">Tải xuống danh sách, giải thưởng và kết quả dưới dạng JSON.</p></div><button className="btn gold" onClick={()=>{const blob=new Blob([JSON.stringify({people,prizes,winners,event,bannerFlags},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='festiva-wieson-backup.json';a.click();URL.revokeObjectURL(a.href);}}>↓ Sao lưu</button></div><div className="setting-row"><div><b>Xóa kết quả quay</b><p className="muted">Đưa người tham gia về trạng thái chưa trúng.</p></div><button className="btn danger-btn" onClick={()=>{if(confirm('Bạn chắc chắn muốn xóa toàn bộ kết quả quay?')){setWinners([]);setCandidate(null);}}}>Xóa kết quả</button></div></section></>}
 </main><audio ref={audioRef} src={music||undefined} loop onPlay={()=>setMusicPlaying(true)} onPause={()=>setMusicPlaying(false)} />{notice&&<div className="toast">✓　{notice}</div>}{showAdd&&<div className="modal-backdrop"><form className="modal" onSubmit={addPerson}><div className="panel-head"><h3>Thêm người tham gia</h3><button type="button" className="icon-btn" onClick={()=>setShowAdd(false)}>×</button></div><label>Mã nhân viên</label><input autoFocus value={form.code} onChange={e=>setForm({...form,code:e.target.value})}/><label>Họ tên</label><input value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/><label>Phòng ban</label><input value={form.department} onChange={e=>setForm({...form,department:e.target.value})}/><button className="btn gold full">Lưu người tham gia</button></form></div>}</div>
}
function Stat({icon='✦',label,value}){return <div className="stat"><span>{icon}</span><div><small>{label}</small><strong>{value}</strong></div></div>}
function WinnerTable({winners,onDelete}){return <div className="table-wrap"><table><thead><tr><th>Mã</th><th>Họ tên</th><th>Phòng ban</th><th>Giải thưởng</th><th>Thời gian</th><th>Thao tác</th></tr></thead><tbody>{winners.map(w=><tr key={w.id}><td className="code">{w.code}</td><td>{w.name}</td><td>{w.department}</td><td><span className="pill won">{w.prizeName}</span></td><td>{w.at}</td><td><button className="btn danger-btn delete-winner-btn" onClick={()=>onDelete(w)} title="Xóa người trúng và mở lại một suất của giải">Xóa người trúng</button></td></tr>)}</tbody></table>{!winners.length&&<div className="empty">Chưa có kết quả trúng thưởng.</div>}</div>}

createRoot(document.getElementById('root')).render(<App/>);
