// tournament.js — IPL-style hand cricket season played with the saved auction squads
(function(){
var API=window._auctionAPI;if(!API)return;
var $=function(id){return document.getElementById(id)};
var KEY='ipl-tourney-v2',SQKEY='ipl-squads-v1';
var TEAMS=API.TEAMS;
var T=null,SQ=null,CM=null,tab='home',view=null,sqView=-1,setup={ov:5,legs:1},newConfirm=false;
var STAGES={q1:'Qualifier 1',el:'Eliminator',q2:'Qualifier 2',final:'Final'};

function pl(i){return API.P[i]}
function esc(s){return API.esc(s)}
function rnd(n){return Math.floor(Math.random()*n)}
function chance(p){return Math.random()<p}
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
function ovs(b){return Math.floor(b/6)+(b%6?'.'+(b%6):'')}
function txt(t){return TEAMS[t].c==='CSK'?'#1a2c6b':'#fff'}
function chip(t,lg){var X=TEAMS[t];return '<span class="chip'+(lg?' lg':'')+'" style="background:'+X.p+';color:'+txt(t)+'">'+X.c+'</span>'}
function short(i){var n=pl(i).n.split(' ');return n.length>1?n[0][0]+' '+n.slice(1).join(' '):n[0]}
function save(){try{localStorage.setItem(KEY,JSON.stringify(T))}catch(e){}}
function load(){try{var t=JSON.parse(localStorage.getItem(KEY)||'null');return t&&t.v===2?t:null}catch(e){return null}}
function loadSquads(){try{return JSON.parse(localStorage.getItem(SQKEY)||'null')}catch(e){return null}}
function shuffle(a){for(var i=a.length-1;i>0;i--){var j=rnd(i+1),t=a[i];a[i]=a[j];a[j]=t}return a}
function sample(w){var s=0,i;for(i=0;i<6;i++)s+=w[i];var r=Math.random()*s;for(i=0;i<6;i++){r-=w[i];if(r<=0)return i+1}return 6}
function sig(sq,me){var str=me+':'+sq.map(function(q){return q.map(function(e){return e.i}).join(',')}).join('|'),h=5381;for(var i=0;i<str.length;i++)h=(h*33+str.charCodeAt(i))|0;return String(h)}
function oth(m,t){return t===m.a?m.b:m.a}

// ---------- saved auction squads ----------
function storeSquads(){
  var S=API.getState();if(!S||!S.done)return;
  var s=sig(S.sq,S.team),old=loadSquads();
  if(old&&old.sig===s)return;
  SQ={sig:s,me:S.team,squads:S.sq.map(function(q){return q.map(function(e){return e.r!==undefined?{i:e.i,pr:e.pr,r:e.r}:{i:e.i,pr:e.pr}})}),at:Date.now()};
  try{localStorage.setItem(SQKEY,JSON.stringify(SQ))}catch(e){}
  seasonBtn();
}
API.onResults(storeSquads);
function seasonBtn(){
  var b=$('seasonBtn');if(!b)return;var t=load(),s=loadSquads();
  b.classList.toggle('hide',!t&&!s);
  b.textContent=t&&t.champ<0?'Resume hand cricket season ('+TEAMS[t.me].c+')':'Hand cricket season';
}

// ---------- form, fitness, ratings ----------
function form(p){return T.form[p]||pl(p).f||3}
function eff(p){return pl(p).x+(form(p)-3)*2}
var BR={BOWL:0,AR:1,BAT:2,WK:3};
function bowlSkill(p){var q=pl(p);return eff(p)-(q.r==='BOWL'?0:q.r==='AR'?4:25)}
function byBowl(a,b){return BR[pl(a).r]-BR[pl(b).r]||eff(b)-eff(a)}
function isPace(p){var q=pl(p);return q.k?(q.k==='PACE'||q.k==='PAR'):q.r==='BOWL'&&!/Chahar|Kuldeep|Chakravarthy|Noor|Rashid|Bishnoi|Chahal|Sai Kishore|Suyash|Digvesh|Zeeshan|Siddharth|Shreyas Gopal|Hosein|Ghazanfar|Mujeeb|Hasaranga|Kartikeya|Suthar|Gurnoor|Solanki|Vijay|Ostwal/.test(q.n)}
function age(p){return pl(p).age||28}
function out(p){return T.inj[p]}
function squad(t){return T.squads[t]}
function avail(t){return squad(t).map(function(e){return e.i}).filter(function(p){return!out(p)})}
function osCount(ids){return ids.filter(function(p){return pl(p).os}).length}

// ---------- team selection ----------
function batOrder(ids){var rk={WK:1,BAT:1,AR:2,BOWL:3};return ids.slice().sort(function(a,b){return rk[pl(a).r]-rk[pl(b).r]||eff(b)-eff(a)})}
function autoXI(ids){
  var ps=ids.slice().sort(function(a,b){return eff(b)-eff(a)}),xi=[],os=0;
  function take(f,n){ps.forEach(function(p){if(n<=0||xi.length>=11||xi.indexOf(p)>=0||!f(pl(p)))return;if(pl(p).os&&os>=4)return;xi.push(p);if(pl(p).os)os++;n--})}
  take(function(q){return q.r==='WK'},1);take(function(q){return q.r==='BOWL'},4);take(function(q){return q.r==='AR'},2);
  take(function(q){return q.r==='BAT'||q.r==='WK'},3);take(function(){return true},11);
  var rest=ps.filter(function(p){return xi.indexOf(p)<0});
  var sb=rest.filter(function(p){return pl(p).r==='BOWL'||pl(p).r==='AR'}),stt=rest.filter(function(p){return pl(p).r==='BAT'||pl(p).r==='WK'}),subs=[];
  while(subs.length<5&&(sb.length||stt.length)){if(sb.length)subs.push(sb.shift());if(subs.length<5&&stt.length)subs.push(stt.shift())}
  return{xi:batOrder(xi),subs:subs};
}
function teamSheet(t){
  var ids=avail(t);
  // short of fit players: the least-injured play through it
  if(ids.length<11){var hurt=squad(t).map(function(e){return e.i}).filter(function(p){return out(p)&&out(p).n<99}).sort(function(a,b){return out(a).n-out(b).n});while(ids.length<11&&hurt.length)ids.push(hurt.shift())}
  if(t===T.me&&T.myXI){
    var xi=T.myXI.filter(function(p){return ids.indexOf(p)>=0});
    if(xi.length===11&&osCount(xi)<=4){
      var subs=(T.mySubs||[]).filter(function(p){return ids.indexOf(p)>=0&&xi.indexOf(p)<0});
      ids.filter(function(p){return xi.indexOf(p)<0&&subs.indexOf(p)<0}).sort(function(a,b){return eff(b)-eff(a)}).forEach(function(p){if(subs.length<5)subs.push(p)});
      return{xi:xi,subs:subs.slice(0,5)};
    }
  }
  return autoXI(ids);
}
function bowlList(xi){
  var b=xi.filter(function(p){return pl(p).r==='BOWL'||pl(p).r==='AR'}).sort(byBowl);
  xi.slice().sort(function(a,b){return eff(b)-eff(a)}).forEach(function(p){if(b.length<6&&b.indexOf(p)<0&&pl(p).r!=='WK')b.push(p)});
  if(b.length<2)xi.forEach(function(p){if(b.indexOf(p)<0)b.push(p)});
  return b;
}
function mkLU(sheet){return{xi:sheet.xi.slice(),bat:sheet.xi.slice(),bowl:bowlList(sheet.xi),subs:sheet.subs.slice(),os0:osCount(sheet.xi),imp:null}}
function LU(t){return CM.lu[t]}

// ---------- schedule ----------
function roundRobin(n){
  var teams=[],rounds=[],i;for(i=0;i<n;i++)teams.push(i);
  for(var r=0;r<n-1;r++){var rd=[];for(var k=0;k<n/2;k++){var a=teams[k],b=teams[n-1-k];rd.push(r%2?[b,a]:[a,b])}rounds.push(rd);teams.splice(1,0,teams.pop())}
  return rounds;
}
function freePool(){var owned={};T.squads.forEach(function(q){q.forEach(function(e){owned[e.i]=1})});return API.P.filter(function(p){return!owned[p.i]}).sort(function(a,b){return b.x-a.x})}
function newSeason(){
  var leg1=shuffle(roundRobin(TEAMS.length)),rounds=leg1.slice();
  if(setup.legs===2)rounds=rounds.concat(shuffle(leg1.map(function(rd){return rd.map(function(m){return[m[1],m[0]]})})));
  var fx=[];
  rounds.forEach(function(rd){shuffle(rd.slice()).forEach(function(m){fx.push({id:fx.length,a:m[0],b:m[1],stage:'league',label:'Match '+(fx.length+1),done:false})})});
  T={v:2,sig:SQ.sig,me:SQ.me,ov:setup.ov,legs:setup.legs,fx:fx,squads:JSON.parse(JSON.stringify(SQ.squads)),topup:TEAMS.map(function(){return 0}),
    form:{},inj:{},news:[],myXI:null,mySubs:null,stats:{},hist:{bat:[1,1,1,1,1,1],bowl:[1,1,1,1,1,1]},live:null,champ:-1};
  // squads short of a playing XI get replacement signings from the unsold pool
  var free=freePool();
  TEAMS.forEach(function(_,t){var q=T.squads[t],os=osCount(q.map(function(e){return e.i}));
    for(var k=0;q.length<11&&k<free.length;k++){var p=free[k];if(p.os&&os>=4)continue;if(p.os)os++;q.push({i:p.i,pr:0,rep:1});free.splice(k,1);k--;T.topup[t]++}});
  // pre-season: a few players start the season injured, as every year
  var all=[];T.squads.forEach(function(q,t){q.forEach(function(e){all.push([e.i,t])})});
  shuffle(all).slice(0,3+rnd(4)).forEach(function(x){injure(x[0],x[1],'Pre-season')});
  tab='home';view=null;save();seasonBtn();
  var tr=window._iplTrack;if(tr)tr.event('season_start',{team:TEAMS[T.me].c,meta:{overs:T.ov,legs:T.legs}});
}

// ---------- injuries and availability ----------
var INJ=[['hamstring strain',2,4,0,5],['side strain',3,5,1,4],['ankle sprain',1,3,0,4],['split finger',1,2,0,3],['finger fracture',3,5,0,2],['back spasm',1,3,1,3],['shoulder niggle',1,2,0,3],['groin strain',2,4,0,3],['calf strain',2,3,0,3],['concussion',1,1,0,1],['quad strain',2,3,0,2],['lumbar stress fracture',99,99,1,1],['torn knee ligament',99,99,0,0.6]];
function news(t,txt,k,label){T.news.unshift({t:t,txt:txt,k:k,at:label||'Pre-season'});if(T.news.length>200)T.news.pop()}
function injure(p,t,label){
  var pace=isPace(p),opts=INJ.filter(function(x){return pace||!x[3]}),w=opts.map(function(x){return x[4]}),s=w.reduce(function(a,b){return a+b},0),r=Math.random()*s,k=0;
  while(r>w[k]){r-=w[k];k++}
  var it=opts[Math.min(k,opts.length-1)],n=it[1]+rnd(it[2]-it[1]+1);
  if(T.legs===2&&n<99)n=Math.round(n*1.5);
  setOut(p,t,n,it[0],'inj',label);
}
function setOut(p,t,n,why,kind,label){
  T.inj[p]={n:n,why:why,k:kind};
  var name=pl(p).n,how=n>=99?'ruled out for the season':'out for '+n+' match'+(n===1?'':'es');
  var lines={inj:name+' ('+why+') '+how,ill:name+' has '+why+', '+how,per:name+' '+why+', '+how,rest:name+' rested on BCCI workload advice, out for '+n+' match'+(n===1?'':'es'),sus:name+' suspended for '+n+' match'+(n===1?'':'es')+' ('+why+')',nd:name+' leaves for national duty and misses the rest of the season'};
  news(t,lines[kind]||name+' unavailable',kind,label);
  if(n>=99)replace(p,t,label);
}
function replace(p,t,label){
  var free=freePool(),role=pl(p).r,os=osCount(squad(t).map(function(e){return e.i}).filter(function(x){return!out(x)||x===p}));
  var c=free.filter(function(q){return q.r===role&&(!q.os||pl(p).os||os<8)})[0]||free.filter(function(q){return!q.os})[0];
  if(!c)return;
  squad(t).push({i:c.i,pr:0,rep:1});
  news(t,TEAMS[t].c+' sign '+c.n+' as a replacement for '+pl(p).n,'rep',label);
}
function postMatch(m,label){
  [m.a,m.b].forEach(function(t){
    squad(t).forEach(function(e){var o=out(e.i);if(!o||o.n>=99)return;o.n--;if(o.n<=0){delete T.inj[e.i];if(t===T.me||pl(e.i).x>=82)news(t,pl(e.i).n+' is fit again','fit',label)}});
  });
  var tot=0,balls=0;m.inns.slice(0,2).forEach(function(i){tot+=i.runs;balls+=i.balls});var avg=balls?tot/balls:3.5;
  [m.a,m.b].forEach(function(t){
    var L=LU(t),played=L.xi.slice();if(L.imp)played.push(L.imp.out);
    played.forEach(function(p){
      var bw=0,bt=null,bl=null;m.inns.slice(0,2).forEach(function(i){if(i.bat===t&&i.bats[p])bt=i.bats[p];if(i.bowl===t&&i.bwl[p]){bl=i.bwl[p];bw=bl.b}});
      // form moves with performances
      var f=form(p);
      if(bt&&bt.r>=Math.max(12,T.ov*3))f++;else if(bt&&bt.out!=='not out'&&bt.r<=Math.max(2,T.ov/2)&&chance(0.5))f--;
      if(bl&&bl.w>=Math.max(2,Math.ceil(T.ov/4)))f++;else if(bl&&bl.w===0&&bl.b>=6&&bl.r/bl.b>avg*1.25&&chance(0.5))f--;
      T.form[p]=clamp(f,1,5);
      if(out(p))return;
      // injuries: fast bowlers who bowled their full quota and older players break down more often
      var risk=0.009*(isPace(p)?1.9:1)*(bw>=maxPer()*6?1.3:1)*(age(p)>=34?1.5:age(p)>=31?1.2:1);
      if(chance(risk)){injure(p,t,label);return}
      if(chance(0.002)){setOut(p,t,1,'breaching the code of conduct','sus',label);return}
      if(!pl(p).os&&isPace(p)&&pl(p).x>=85&&bw>0&&chance(0.04)){setOut(p,t,1,'workload','rest',label);return}
    });
    squad(t).forEach(function(e){
      if(out(e.i))return;
      if(chance(0.0025))setOut(e.i,t,1,'a viral fever','ill',label);
      else if(chance(0.0015))setOut(e.i,t,1+rnd(2),chance(0.5)?'flies home for the birth of his child':'flies home for personal reasons','per',label);
    });
  });
}
function nationalDuty(t){
  squad(t).forEach(function(e){if(pl(e.i).os&&!out(e.i)&&chance(0.1))setOut(e.i,t,99,'','nd','Before the playoffs')});
}

// ---------- innings engine ----------
function newInn(bat,bowl,overs,wkMax,target){
  return{bat:bat,bowl:bowl,runs:0,wk:0,balls:0,maxB:overs*6,maxW:Math.min(wkMax,LU(bat).bat.length-1),target:target||0,st:0,ns:1,nx:2,bats:{},bwl:{},bowler:-1,last:-1,over:[],prev:[]};
}
function striker(inn){return LU(inn.bat).bat[inn.st]}
function nonStriker(inn){return LU(inn.bat).bat[inn.ns]}
function batRec(inn,pid){return inn.bats[pid]||(inn.bats[pid]={r:0,b:0,f:0,s:0,out:'not out'})}
function bowlRec(inn,pid){return inn.bwl[pid]||(inn.bwl[pid]={b:0,r:0,w:0})}
function innOver(inn){return inn.balls>=inn.maxB||inn.wk>=inn.maxW||(inn.target>0&&inn.runs>=inn.target)}
function maxPer(){return Math.max(1,Math.ceil(T.ov/5))}
function eligible(inn){
  var L=LU(inn.bowl).bowl,mp=maxPer();
  var e=L.filter(function(p){return(inn.bwl[p]?inn.bwl[p].b:0)/6<mp&&p!==inn.last});
  if(!e.length)e=L.filter(function(p){return p!==inn.last});
  return e.length?e:L;
}
function aiBowler(inn){var e=eligible(inn).slice().sort(byBowl);return e[chance(0.65)?0:Math.min(1,e.length-1)]}
// ---------- one delivery: extras, free hits, drops, dismissal types, hat-tricks, milestones ----------
var HOW=[['bowled',28],['caught',38],['lbw',18],['caught behind',9],['stumped',4],['run out',3]];
var DRSP={lbw:0.35,'caught behind':0.3,caught:0.12};
function pickHow(inn){var r=Math.random()*100,s=0;for(var k=0;k<HOW.length;k++){s+=HOW[k][1];if(r<s)return HOW[k][0]}return'bowled'}
function outcome(inn,bp,wp){
  var o={wd:false,nb:false,fh:!!inn.fh,match:bp===wp,out:false,how:null,drop:false};
  if(!o.fh&&chance(0.012)){o.wd=true;return o}
  if(chance(0.018))o.nb=true;
  if(o.match&&!o.nb&&!o.fh){o.how=pickHow(inn);if(o.how==='caught'&&chance(0.08))o.drop=true;else o.out=true}
  return o;
}
function fielder(inn,how){
  var xi=LU(inn.bowl).xi,wk=xi.filter(function(p){return pl(p).r==='WK'})[0];
  if((how==='caught behind'||how==='stumped')&&wk!=null)return wk;
  var f=xi.filter(function(p){return p!==inn.bowler});return f[rnd(f.length)];
}
function dismissText(o,inn){
  var b=short(inn.bowler),f=o.fld!=null?short(o.fld):'';
  return o.how==='bowled'?'b '+b:o.how==='lbw'?'lbw b '+b:o.how==='caught'?(o.fld===inn.bowler?'c & b '+b:'c '+f+' b '+b):o.how==='caught behind'?'c †'+f+' b '+b:o.how==='stumped'?'st †'+f+' b '+b:'run out ('+f+')';
}
function ball(inn,bp,wp,o){
  o=o||outcome(inn,bp,wp);
  var sid=striker(inn),b=batRec(inn,sid),w=bowlRec(inn,inn.bowler);batRec(inn,nonStriker(inn));
  if(!inn.ovr)inn.ovr=[];if(!inn.seq)inn.seq={};inn.ex=inn.ex||0;
  var oi=Math.floor(inn.balls/6);inn.ovr[oi]=inn.ovr[oi]||0;
  var r={bp:bp,wp:wp,o:o,out:false,runs:0,bat:sid,bowler:inn.bowler,ball:oi+'.'+(inn.balls%6+1)};
  if(o.wd){inn.runs++;inn.ex++;w.r++;inn.ovr[oi]++;inn.over.push('wd');return r}
  if(o.nb){inn.runs++;inn.ex++;w.r++;inn.ovr[oi]++}else{inn.balls++;w.b++}
  b.b++;
  if(o.out){
    if(o.how!=='bowled'&&o.how!=='lbw')o.fld=fielder(inn,o.how);
    r.out=true;inn.wk++;if(o.how!=='run out'){w.w++;inn.seq[inn.bowler]=(inn.seq[inn.bowler]||0)+1;if(inn.seq[inn.bowler]===3)r.hat=true}
    b.out=dismissText(o,inn);inn.over.push('W');if(inn.wk<inn.maxW){inn.st=inn.nx;inn.nx++}
  }else{
    var runs=o.match?0:bp,prev=b.r;
    if(o.drop)o.fld=fielder(inn,'caught');
    r.runs=runs;inn.runs+=runs;b.r+=runs;w.r+=runs;inn.ovr[oi]+=runs;if(runs===4)b.f++;if(runs===6)b.s++;
    if(prev<50&&b.r>=50)r.mile=b.r>=100?100:50;else if(prev<100&&b.r>=100)r.mile=100;
    if(!o.nb)inn.seq[inn.bowler]=0;
    inn.over.push(o.nb?'nb':runs);if(runs%2){var t=inn.st;inn.st=inn.ns;inn.ns=t}
  }
  inn.fh=o.nb?true:false;
  if(!o.nb&&inn.balls%6===0){inn.last=inn.bowler;inn.bowler=-1;var t2=inn.st;inn.st=inn.ns;inn.ns=t2;inn.prev=inn.over;inn.over=[]}
  return r;
}
function batWeights(pid){var x=eff(pid);return[1.1,1,0.8,clamp(1+(x-75)/40,0.5,1.6),0.6,clamp(1+(x-75)/30,0.4,1.8)]}
function simPicks(inn){
  var bid=striker(inn),pOut=clamp((1/6)*(1+(bowlSkill(inn.bowler)-eff(bid))/50),0.08,0.3),bp=sample(batWeights(bid));
  if(chance(pOut))return[bp,bp];
  var wp;do{wp=1+rnd(6)}while(wp===bp);return[bp,wp];
}
// the computer reads your habits: a better opponent leans on the numbers you pick most
function aiBowlPick(inn){return chance(clamp(0.3+(bowlSkill(inn.bowler)-eff(striker(inn)))/100,0.15,0.5))?sample(T.hist.bat):1+rnd(6)}
function aiBatPick(inn){
  var bid=striker(inn),w=batWeights(bid);
  if(chance(clamp(0.3+(eff(bid)-bowlSkill(inn.bowler))/100,0.15,0.5)))w=w.map(function(v,i){return v/(T.hist.bowl[i]+0.5)});
  return sample(w);
}
function remember(kind,n){var h=T.hist[kind];for(var i=0;i<6;i++)h[i]*=0.85;h[n-1]+=1}
function simInn(inn){var g=0;while(!innOver(inn)&&g++<400){if(inn.bowler<0)inn.bowler=aiBowler(inn);var p=simPicks(inn);ball(inn,p[0],p[1])}}

// ---------- impact player ----------
function canSubIn(t,p){return!pl(p).os||LU(t).os0<4}
function battedAlready(m,t,p){return m.inns.some(function(i){return i.bat===t&&i.bats[p]&&(i.bats[p].b>0||i.bats[p].out!=='not out')})}
function busy(m,t){
  var inn=m.inns[m.cur],b=[];if(!inn)return b;
  if(inn.bat===t&&inn.balls>0&&!innOver(inn)){b.push(striker(inn),nonStriker(inn))}
  if(inn.bowl===t&&inn.bowler>=0)b.push(inn.bowler);
  return b;
}
function outOptions(m,t){var bz=busy(m,t);return LU(t).xi.filter(function(p){return bz.indexOf(p)<0})}
function applyImpact(m,t,pin,pout){
  var L=LU(t);L.imp={inn:pin,out:pout};
  L.xi[L.xi.indexOf(pout)]=pin;L.subs=L.subs.filter(function(x){return x!==pin});
  var bi=L.bat.indexOf(pout);
  if(bi>=0&&!battedAlready(m,t,pout))L.bat[bi]=pin;
  var wi=L.bowl.indexOf(pout);if(wi>=0)L.bowl.splice(wi,1);
  if(pl(pin).r!=='WK'){L.bowl.push(pin);L.bowl.sort(byBowl)}
  m.log.unshift('<b>Impact Player:</b> '+esc(pl(pin).n)+' comes in for '+esc(pl(pout).n)+' ('+TEAMS[t].c+')');
}
function aiImpact(m,t){
  var L=LU(t);if(L.imp)return;
  var subs=L.subs.filter(function(p){return canSubIn(t,p)});if(!subs.length)return;
  var pin,pout;
  if(m.inns[0].bat===t){ // batted first: swap a batter for a bowler
    pin=subs.filter(function(p){return pl(p).r==='BOWL'||pl(p).r==='AR'}).sort(function(a,b){return bowlSkill(b)-bowlSkill(a)})[0];
    pout=L.xi.filter(function(p){return pl(p).r==='BAT'&&L.bowl.slice(0,5).indexOf(p)<0}).sort(function(a,b){return eff(a)-eff(b)})[0];
  }else{ // bowled first: swap the weakest bowler for a batter
    pin=subs.filter(function(p){return pl(p).r!=='BOWL'}).sort(function(a,b){return eff(b)-eff(a)})[0];
    pout=L.xi.filter(function(p){return pl(p).r==='BOWL'}).sort(function(a,b){return bowlSkill(a)-bowlSkill(b)})[0];
  }
  if(pin==null||pout==null)return;
  applyImpact(m,t,pin,pout);
  if(m.inns[0].bat!==t)L.bat=batOrder(L.bat);
}

// ---------- match flow ----------
function fxById(id){return T.fx[id]}
function newMatch(fx){
  var m={fx:fx.id,a:fx.a,b:fx.b,inns:[],cur:0,phase:'toss',log:[],msg:null,tossW:-1,tossC:'',batFirst:-1,lu:{}};
  m.lu[fx.a]=mkLU(teamSheet(fx.a));m.lu[fx.b]=mkLU(teamSheet(fx.b));
  return m;
}
function startInns(m){m.inns=[newInn(m.batFirst,oth(m,m.batFirst),T.ov,10,0)];m.cur=0}
function afterInnings(m){
  var i=m.inns[m.cur];
  if(m.cur%2===0){
    if(m.cur===0)[m.a,m.b].forEach(function(t){if(t!==T.me||m.auto)aiImpact(m,t)});
    var overs=m.cur===0?T.ov:1,wk=m.cur===0?10:2;
    m.inns.push(newInn(i.bowl,i.bat,overs,wk,i.runs+1));m.cur++;return'break';
  }
  var x=m.inns[m.cur-1],y=i,so=m.cur>1;
  if(y.runs===x.runs){
    if(m.inns.length<8){m.inns.push(newInn(y.bat,y.bowl,1,2,0));m.cur++;return'super'}
    m.winner=chance(0.5)?m.a:m.b;m.text=TEAMS[m.winner].n+' won on a coin toss after three tied Super Overs';return'done';
  }
  m.winner=y.runs>x.runs?y.bat:x.bat;
  if(so)m.text=TEAMS[m.winner].n+' won the Super Over';
  else if(m.winner===y.bat){var wl=y.maxW-y.wk,bl=y.maxB-y.balls;m.text=TEAMS[m.winner].n+' won by '+wl+' wicket'+(wl===1?'':'s')+(bl?' ('+bl+' ball'+(bl===1?'':'s')+' left)':' off the last ball')}
  else{var rm=x.runs-y.runs;m.text=TEAMS[m.winner].n+' won by '+rm+' run'+(rm===1?'':'s')}
  return'done';
}
function slim(i){return{bat:i.bat,bowl:i.bowl,runs:i.runs,wk:i.wk,balls:i.balls,ovr:i.ovr||[],ex:i.ex||0,maxB:i.maxB,maxW:i.maxW,allout:i.wk>=i.maxW,bats:i.bats,bwl:i.bwl,order:LU(i.bat).bat.slice()}}
function st(pid,t){return T.stats[pid]||(T.stats[pid]={t:t,m:0,inn:0,r:0,b:0,f:0,s:0,hs:0,no:0,bb:0,rc:0,w:0,bw:0,br:999})}
function finishMatch(m){
  CM=m;
  var fx=fxById(m.fx),main=m.inns.slice(0,2),best=null,bs=-1;
  main.forEach(function(i){
    for(var p in i.bats){var b=i.bats[p],s=st(p,i.bat);if(b.b>0||b.out!=='not out'){s.inn++;if(b.out==='not out')s.no++}s.r+=b.r;s.b+=b.b;s.f+=b.f;s.s+=b.s;if(b.r>s.hs)s.hs=b.r;
      var sc=b.r+(i.bat===m.winner?8:0);if(sc>bs){bs=sc;best=+p}}
    for(var q in i.bwl){var w=i.bwl[q],s2=st(q,i.bowl);s2.bb+=w.b;s2.rc+=w.r;s2.w+=w.w;if(w.w>s2.bw||(w.w===s2.bw&&w.r<s2.br)){s2.bw=w.w;s2.br=w.r}
      var sc2=w.w*22-w.r*0.5+(i.bowl===m.winner?8:0);if(sc2>bs){bs=sc2;best=+q}}
  });
  var imp={};
  [m.a,m.b].forEach(function(t){var L=LU(t);L.xi.forEach(function(p){st(p,t).m++});if(L.imp){st(L.imp.out,t).m++;imp[t]=L.imp}});
  fx.done=true;
  fx.res={winner:m.winner,text:m.text,inns:main.map(slim),so:m.inns.slice(2).map(function(i){return{bat:i.bat,runs:i.runs,wk:i.wk}}),potm:best,imp:imp,toss:m.tossW>=0?TEAMS[m.tossW].c+' won the toss and chose to '+m.tossC:''};
  if(isMine(fx)){
    var tr=window._iplTrack;
    if(tr){var u=main[0].bat===T.me?main[0]:main[1],o=u===main[0]?main[1]:main[0];
      tr.cricketMatch({user_team:TEAMS[T.me].c,opponent_team:TEAMS[o.bat].c,user_score:u.runs,user_wickets:u.wk,user_balls:u.balls,opp_score:o.runs,opp_wickets:o.wk,opp_balls:o.balls,result:m.winner===T.me?'win':'loss'})}
  }
  postMatch(m,fx.label);
  T.live=null;advanceStage();save();
}
function toss(m){m.tossW=chance(0.5)?m.a:m.b;m.tossC=chance(0.6)?'bowl':'bat';m.batFirst=m.tossC==='bat'?m.tossW:oth(m,m.tossW)}
function simFixture(fx){
  var m=newMatch(fx);CM=m;m.auto=true;toss(m);startInns(m);
  var g=0;while(g++<20){simInn(m.inns[m.cur]);if(afterInnings(m)==='done'){finishMatch(m);return}}
}
function simLive(){
  var m=T.live;CM=m;m.auto=true;
  if(m.phase==='toss')toss(m);
  if(!m.inns.length){if(m.batFirst<0)m.batFirst=m.tossW===T.me?(m.tossC==='bat'?T.me:oth(m,T.me)):m.batFirst;startInns(m)}
  var g=0;while(g++<20){simInn(m.inns[m.cur]);if(afterInnings(m)==='done'){var id=m.fx;finishMatch(m);view=id;return}}
}

// ---------- season progress ----------
function nextFx(){for(var i=0;i<T.fx.length;i++)if(!T.fx[i].done)return T.fx[i];return null}
function isMine(fx){return fx.a===T.me||fx.b===T.me}
function stageFx(k){for(var i=0;i<T.fx.length;i++)if(T.fx[i].stage===k)return T.fx[i];return null}
function loser(fx){return fx.res.winner===fx.a?fx.b:fx.a}
function addFx(stage,a,b){T.fx.push({id:T.fx.length,a:a,b:b,stage:stage,label:STAGES[stage],done:false})}
function advanceStage(){
  if(nextFx())return;
  if(!stageFx('q1')){var s=table();s.slice(0,4).forEach(function(r){nationalDuty(r.t)});addFx('q1',s[0].t,s[1].t);addFx('el',s[2].t,s[3].t);return}
  if(!stageFx('q2')){addFx('q2',loser(stageFx('q1')),stageFx('el').res.winner);return}
  if(!stageFx('final')){addFx('final',stageFx('q1').res.winner,stageFx('q2').res.winner);return}
  if(T.champ<0){T.champ=stageFx('final').res.winner;seasonBtn();var tr=window._iplTrack;if(tr)tr.event('season_complete',{team:TEAMS[T.champ].c,meta:{user_team:TEAMS[T.me].c,user_won:T.champ===T.me,overs:T.ov}})}
}
function table(){
  var rows=TEAMS.map(function(_,t){return{t:t,p:0,w:0,l:0,pts:0,rf:0,bf:0,ra:0,bb:0,form:[]}});
  T.fx.forEach(function(f){
    if(f.stage!=='league'||!f.done)return;var r=f.res;
    r.inns.forEach(function(i){var balls=i.allout?i.maxB:i.balls;rows[i.bat].rf+=i.runs;rows[i.bat].bf+=balls;rows[i.bowl].ra+=i.runs;rows[i.bowl].bb+=balls});
    [f.a,f.b].forEach(function(t){var R=rows[t];R.p++;if(r.winner===t){R.w++;R.pts+=2;R.form.push('W')}else{R.l++;R.form.push('L')}});
  });
  rows.forEach(function(r){r.nrr=(r.bf?r.rf/(r.bf/6):0)-(r.bb?r.ra/(r.bb/6):0)});
  return rows.sort(function(a,b){return b.pts-a.pts||b.nrr-a.nrr});
}
function eliminated(){
  if(T.champ>=0)return T.champ!==T.me;
  var po=T.fx.filter(function(f){return f.stage!=='league'});
  if(!po.length)return false;
  if(!po.some(function(f){return isMine(f)}))return true;
  return po.some(function(f){return f.done&&isMine(f)&&f.res.winner!==T.me&&f.stage!=='q1'});
}
function simUntilMine(){var g=0,f;while(g++<300&&(f=nextFx())&&(!isMine(f)||eliminated()))simFixture(f)}

// ---------- rendering ----------
function render(){
  if(T&&T.live)CM=T.live;
  $('hcTitle').textContent=T?'IPL 2027 hand cricket season':'Hand cricket season';
  $('hcLead').textContent=T?TEAMS[T.me].n+' · '+T.ov+' overs a side · '+(T.legs===2?'home and away league':'single league')+', then playoffs':'Take your saved auction squad through a full IPL season.';
  $('hcNewMatch').classList.toggle('hide',!T);
  $('hcNewMatch').textContent=newConfirm?'Tap again to scrap this season':'New season';
  var h;
  if(!T)h=renderSetup();
  else if(T.live)h=renderLive(T.live);
  else if(view!==null)h=renderCard(fxById(view));
  else h=tabs()+(tab==='fixtures'?renderFixtures():tab==='table'?renderTable(true):tab==='stats'?renderStats():tab==='squads'?renderSquads():tab==='news'?renderNews():renderHome());
  $('hcContent').innerHTML=h;
}
function seg(g,opts){return '<div class="seg">'+opts.map(function(o){return '<button data-seg="'+g+'" data-v="'+o[0]+'" class="'+(setup[g]===o[0]?'on':'')+'">'+o[1]+'</button>'}).join('')+'</div>'}
function renderSetup(){
  if(!SQ)return '<div class="panel"><p>Finish an auction first. Your squads are saved automatically when the auction ends.</p></div>';
  var d=new Date(SQ.at);
  return '<div class="panel tn-setup"><p class="tn-saved">'+chip(SQ.me,1)+' <span>Squads saved from your auction on '+esc(d.toLocaleDateString())+' at '+esc(d.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}))+'. You are <b>'+esc(TEAMS[SQ.me].n)+'</b>, '+SQ.squads[SQ.me].length+' players.</span></p>'+
  '<h2>Overs per innings</h2>'+seg('ov',[[2,'2 overs'],[5,'5 overs'],[10,'10 overs']])+
  '<h2>League stage</h2>'+seg('legs',[[1,'Short: play every team once (9 games each, 45 matches)'],[2,'Full: home and away (18 games each, 90 matches)']])+
  '<h2>How it works</h2><ul class="tn-rules">'+
  '<li>Before each of your matches, after the toss, you pick your playing XI and batting order, and name 5 substitutes.</li>'+
  '<li>Impact Player: once per match, one substitute can replace anyone in your XI at the start of an innings, at the end of an over or after a wicket. If your XI has 4 overseas players, the substitute must be Indian.</li>'+
  '<li>Players get injured, fall ill, are rested by the BCCI, get suspended, or go home for personal reasons. Some overseas players leave for national duty before the playoffs. Season-ending injuries bring replacement signings.</li>'+
  '<li>Form changes with performances and moves a player\'s rating up or down.</li>'+
  '<li>Each ball, pick 1 to 6. Batting, you score your number unless the bowler picks the same one: then you are out. Bowling, match the batter\'s number. Strong opponents read your habits.</li>'+
  '<li>A bowler can bowl at most '+Math.max(1,Math.ceil(setup.ov/5))+' over'+(Math.ceil(setup.ov/5)>1?'s':'')+'. Ties go to a Super Over. Top four reach the playoffs.</li></ul>'+
  '<button class="go" data-act="start">Start the season</button></div>';
}
function tabs(){return '<div class="tabs tn-tabs">'+[['home','Season'],['squads','Squads'],['news','Team news'],['fixtures','Fixtures'],['table','Points table'],['stats','Caps and stats']].map(function(x){return '<button data-tab="'+x[0]+'" class="'+(tab===x[0]?'on':'')+'">'+x[1]+'</button>'}).join('')+'</div>'}
function fxLine(f){return '<span class="muted">'+esc(f.label)+'</span> '+chip(f.a)+' <span class="muted">vs</span> '+chip(f.b)}
function formDots(p){var f=form(p);return '<span class="fdots f'+f+'" title="'+API.FORM[f]+'">'+[1,2,3,4,5].map(function(k){return '<i class="'+(k<=f?'on':'')+'"></i>'}).join('')+'</span>'}
function status(p){var o=out(p);if(!o)return '<span class="ok">Available</span>';var w={inj:'Injured',ill:'Ill',per:'Away',rest:'Rested',sus:'Suspended',nd:'National duty'}[o.k]||'Out';return '<span class="hurt">'+w+(o.why&&o.k==='inj'?': '+esc(o.why):'')+(o.n>=99?' (season)':' ('+o.n+')')+'</span>'}
function renderHome(){
  var h='',nf=nextFx();
  if(SQ&&SQ.sig!==T.sig)h+='<p class="panel tn-note">You have newer squads from a later auction. This season still uses the squads it started with. Tap "New season" below to start one with your latest squads.</p>';
  if(T.champ>=0){
    var mine=T.champ===T.me;
    h+='<div class="panel champ"><div class="cd">'+(mine?'Champions!':'Season over')+'</div><p>'+chip(T.champ,1)+' <b>'+esc(TEAMS[T.champ].n)+'</b> won the IPL 2027 hand cricket title. '+esc(stageFx('final').res.text)+'.</p>'+(mine?'':'<p class="muted">'+esc(TEAMS[T.me].n)+' '+myFinish()+'.</p>')+'<button data-card="'+stageFx('final').id+'">Final scorecard</button></div>';
  }else if(nf){
    var mine2=isMine(nf),gone=eliminated(),before=0;
    if(!mine2&&!gone){for(var i=nf.id;i<T.fx.length&&!isMine(T.fx[i]);i++)before++}
    h+='<div class="panel nextcard"><div><div class="muted">Next: '+esc(nf.label)+(nf.stage!=='league'?' · playoffs':'')+'</div><div class="vsrow">'+chip(nf.a,1)+'<span class="vs">vs</span>'+chip(nf.b,1)+'</div>'+
      (mine2?'<div>'+esc(TEAMS[nf.a].n)+' vs '+esc(TEAMS[nf.b].n)+'. This is your match.</div>':gone?'<div class="muted">'+esc(TEAMS[T.me].n)+' are out. Watch the rest play out.</div>':'<div class="muted">Your next match is '+before+' match'+(before===1?'':'es')+' away.</div>')+'</div>'+
      '<div class="nbtns">'+(mine2?'<button class="go" data-act="play" data-fx="'+nf.id+'">Play match</button><button data-act="sim" data-fx="'+nf.id+'">Simulate my match</button>':
      '<button class="go2" data-act="simnext">Simulate this match</button>'+(gone?'<button data-act="simall">Simulate rest of season</button>':'<button class="go" data-act="simto">Skip to my next match</button>'))+'</div></div>';
  }
  if(T.topup[T.me])h+='<p class="panel tn-note">Your auction squad was short of an XI, so '+T.topup[T.me]+' replacement player'+(T.topup[T.me]===1?' was':'s were')+' signed from the unsold pool.</p>';
  var mineOut=squad(T.me).filter(function(e){return out(e.i)});
  h+='<div class="tn-grid"><div class="panel"><h2>Points table</h2>'+renderTable(false)+'</div><div class="panel"><h2>Your team news</h2>'+
    (mineOut.length?'<ul class="tn-out">'+mineOut.map(function(e){return '<li><b>'+esc(pl(e.i).n)+'</b> '+status(e.i)+'</li>'}).join('')+'</ul>':'<p class="ok">Full squad available.</p>')+
    '<h2 style="margin-top:14px">Latest results</h2>';
  var done=T.fx.filter(function(f){return f.done}).slice(-5).reverse();
  h+=(done.length?'<ul class="tn-res">'+done.map(function(f){return '<li><button data-card="'+f.id+'" class="linkish">'+fxLine(f)+'<br><span'+(isMine(f)?' class="'+(f.res.winner===T.me?'win':'loss')+'"':'')+'>'+esc(f.res.text)+'</span></button></li>'}).join('')+'</ul>':'<p class="muted">No matches played yet.</p>')+leaders()+'</div></div>';
  return h;
}
function myFinish(){
  var po=T.fx.filter(function(f){return f.stage!=='league'&&isMine(f)});
  if(!po.length){var s=table(),pos=s.findIndex(function(r){return r.t===T.me})+1;return'finished '+pos+(pos===1?'st':pos===2?'nd':pos===3?'rd':'th')+' in the league'}
  var last=po[po.length-1];return last.stage==='final'?'lost the Final':'went out in '+STAGES[last.stage];
}
function leaders(){
  var arr=Object.keys(T.stats).map(function(k){var s=T.stats[k];s.id=+k;return s});
  if(!arr.length)return'';
  var o=arr.slice().sort(function(a,b){return b.r-a.r})[0],p=arr.slice().sort(function(a,b){return b.w-a.w||a.rc-b.rc})[0];
  return '<div class="caps"><div class="cap orange"><span>Orange Cap</span><b>'+esc(pl(o.id).n)+'</b> '+chip(o.t)+' '+o.r+' runs</div><div class="cap purple"><span>Purple Cap</span><b>'+esc(pl(p.id).n)+'</b> '+chip(p.t)+' '+p.w+' wickets</div></div>';
}
function renderSquads(){
  var t=sqView<0?T.me:sqView;
  var rows=squad(t).slice().sort(function(a,b){return BR[pl(a.i).r]-BR[pl(b.i).r]||eff(b.i)-eff(a.i)});
  var paid=function(e){var p=pl(e.i);return e.rep?'Replacement':(e.r!==undefined?e.r:p.ret&&!e.pr)?(p.tr&&!e.pr?'Traded in':'Retained'):API.fmt(e.pr||p.b||0)};
  return '<div class="tabs">'+TEAMS.map(function(X,i){return '<button data-sq="'+i+'" class="'+(i===t?'on':'')+'">'+X.c+(i===T.me?' (you)':'')+'</button>'}).join('')+'</div>'+
    '<div class="panel"><h2>'+esc(TEAMS[t].n)+' squad <span class="muted" style="font-size:16px">'+squad(t).length+' players, '+osCount(squad(t).map(function(e){return e.i}))+' overseas</span></h2><div class="scroll"><table><thead><tr><th>Player</th><th>Role</th><th class="n">Rating</th><th>Form</th><th>Signed for</th><th>Status</th><th class="n">M</th><th class="n">Runs</th><th class="n">Wkts</th></tr></thead><tbody>'+
    rows.map(function(e){var p=pl(e.i),s=T.stats[e.i]||{m:0,r:0,w:0};return '<tr class="'+(out(e.i)?'dim':'')+'"><td><b>'+esc(p.n)+'</b>'+(p.os?' <span class="muted">(os)</span>':'')+'</td><td>'+(API.RN[p.r]||p.r)+'</td><td class="n">'+eff(e.i)+'</td><td>'+formDots(e.i)+'</td><td>'+paid(e)+'</td><td>'+status(e.i)+'</td><td class="n">'+s.m+'</td><td class="n">'+s.r+'</td><td class="n">'+s.w+'</td></tr>'}).join('')+
    '</tbody></table></div><p class="muted" style="font-size:14px">Rating includes form: in-form players play up to 4 points above their base rating, out-of-form players up to 4 below.</p></div>';
}
function renderNews(){
  var icon={inj:'🩹',ill:'🤒',per:'✈️',rest:'💤',sus:'⛔',nd:'🌍',rep:'✍️',fit:'✅'};
  if(!T.news.length)return '<div class="panel"><p class="muted">No news yet.</p></div>';
  return '<div class="panel"><h2>Team news</h2><ul class="tn-news">'+T.news.map(function(n){return '<li class="'+(n.t===T.me?'mine':'')+'"><span class="muted">'+esc(n.at)+'</span> '+chip(n.t)+' '+(icon[n.k]||'')+' '+esc(n.txt)+'</li>'}).join('')+'</ul></div>';
}
function renderTable(full){
  var rows=table(),nrr=function(v){return(v>=0?'+':'')+v.toFixed(3)};
  return '<div class="scroll"><table class="tn-table"><thead><tr><th>#</th><th>Team</th><th class="n">P</th><th class="n">W</th><th class="n">L</th><th class="n">Pts</th><th class="n">NRR</th>'+(full?'<th>Form</th>':'')+'</tr></thead><tbody>'+
  rows.map(function(r,i){return '<tr class="'+(i<4?'q ':'')+(r.t===T.me?'me':'')+'"><td>'+(i+1)+'</td><td>'+chip(r.t)+' '+(full?esc(TEAMS[r.t].n):'')+'</td><td class="n">'+r.p+'</td><td class="n">'+r.w+'</td><td class="n">'+r.l+'</td><td class="n"><b>'+r.pts+'</b></td><td class="n">'+nrr(r.nrr)+'</td>'+(full?'<td class="form">'+r.form.slice(-5).map(function(x){return '<i class="'+x+'">'+x+'</i>'}).join('')+'</td>':'')+'</tr>'}).join('')+
  '</tbody></table></div>'+(full?'<p class="muted" style="font-size:14px">Top four qualify for the playoffs. An all-out side is charged its full overs in net run rate, as in the IPL.</p>':'');
}
function renderFixtures(){
  var nf=nextFx();
  return '<div class="panel"><ul class="tn-fx">'+T.fx.map(function(f){
    var right=f.done?'<button class="linkish" data-card="'+f.id+'">'+esc(f.res.text)+'</button>':(nf&&f.id===nf.id?(isMine(f)?'<button class="go" data-act="play" data-fx="'+f.id+'">Play</button>':'<button data-act="simnext">Simulate</button>'):'<span class="muted">Upcoming</span>');
    return '<li class="'+(isMine(f)?'mine ':'')+(f.stage!=='league'?'po':'')+'"><span class="fxl">'+fxLine(f)+'</span><span class="fxr">'+right+'</span></li>'}).join('')+'</ul></div>';
}
function renderStats(){
  var arr=Object.keys(T.stats).map(function(k){var s=T.stats[k];s.id=+k;return s});
  if(!arr.length)return '<div class="panel"><p class="muted">Stats appear once matches are played.</p></div>';
  var bat=arr.filter(function(s){return s.b>0}).sort(function(a,b){return b.r-a.r||a.b-b.b}).slice(0,10);
  var bowl=arr.filter(function(s){return s.bb>0}).sort(function(a,b){return b.w-a.w||(a.rc/a.bb)-(b.rc/b.bb)}).slice(0,10);
  var six=arr.filter(function(s){return s.s>0}).sort(function(a,b){return b.s-a.s}).slice(0,5);
  var name=function(s){return '<td>'+chip(s.t)+' '+esc(pl(s.id).n)+'</td>'};
  return '<div class="tn-grid"><div class="panel"><h2><span class="dot orange"></span>Orange Cap</h2><div class="scroll"><table><thead><tr><th>Batter</th><th class="n">Runs</th><th class="n">Inns</th><th class="n">HS</th><th class="n">SR</th><th class="n">4s</th><th class="n">6s</th></tr></thead><tbody>'+
    bat.map(function(s){return '<tr class="'+(s.t===T.me?'me':'')+'">'+name(s)+'<td class="n"><b>'+s.r+'</b></td><td class="n">'+s.inn+'</td><td class="n">'+s.hs+'</td><td class="n">'+(s.r/s.b*100).toFixed(0)+'</td><td class="n">'+s.f+'</td><td class="n">'+s.s+'</td></tr>'}).join('')+'</tbody></table></div></div>'+
    '<div class="panel"><h2><span class="dot purple"></span>Purple Cap</h2><div class="scroll"><table><thead><tr><th>Bowler</th><th class="n">Wkts</th><th class="n">Overs</th><th class="n">Econ</th><th class="n">Best</th></tr></thead><tbody>'+
    bowl.map(function(s){return '<tr class="'+(s.t===T.me?'me':'')+'">'+name(s)+'<td class="n"><b>'+s.w+'</b></td><td class="n">'+ovs(s.bb)+'</td><td class="n">'+(s.rc/(s.bb/6)).toFixed(2)+'</td><td class="n">'+s.bw+'/'+(s.br===999?0:s.br)+'</td></tr>'}).join('')+'</tbody></table></div>'+
    '<h2 style="margin-top:16px">Most sixes</h2><table><tbody>'+six.map(function(s){return '<tr>'+name(s)+'<td class="n"><b>'+s.s+'</b></td></tr>'}).join('')+'</tbody></table></div></div>';
}
function scoreLine(i,big){return chip(i.bat)+' <b class="'+(big?'big':'')+'">'+i.runs+'/'+i.wk+'</b> <span class="muted">('+ovs(i.balls)+(i.maxB?'/'+i.maxB/6:'')+' ov)</span>'}
function renderCard(f){
  if(!f||!f.done){view=null;return renderHome()}
  var r=f.res,h='<div class="panel"><div class="muted">'+esc(f.label)+(r.toss?' · '+esc(r.toss):'')+'</div><h2 style="font-size:30px;margin:6px 0 4px">'+esc(r.text)+'</h2>'+
    (r.so.length?'<p class="muted">Super Over: '+r.so.map(function(s){return TEAMS[s.bat].c+' '+s.runs+'/'+s.wk}).join(', ')+'</p>':'')+
    (r.potm!=null?'<p>Player of the match: <b>'+esc(pl(r.potm).n)+'</b></p>':'')+
    Object.keys(r.imp||{}).map(function(t){var x=r.imp[t];return '<p class="muted" style="margin:2px 0">'+chip(+t)+' Impact Player: '+esc(pl(x.inn).n)+' for '+esc(pl(x.out).n)+'</p>'}).join('')+'</div>';
  r.inns.forEach(function(i){
    var order=i.order.filter(function(p){return i.bats[p]}),dnb=i.order.filter(function(p){return!i.bats[p]});
    h+='<div class="panel" style="margin-top:14px"><h3>'+scoreLine(i)+'</h3><div class="scroll"><table><thead><tr><th>Batter</th><th></th><th class="n">R</th><th class="n">B</th><th class="n">4s</th><th class="n">6s</th><th class="n">SR</th></tr></thead><tbody>'+
      order.map(function(p){var b=i.bats[p];return '<tr><td>'+esc(pl(p).n)+'</td><td class="muted">'+esc(b.out)+'</td><td class="n"><b>'+b.r+'</b></td><td class="n">'+b.b+'</td><td class="n">'+b.f+'</td><td class="n">'+b.s+'</td><td class="n">'+(b.b?(b.r/b.b*100).toFixed(0):'-')+'</td></tr>'}).join('')+
      '</tbody></table></div>'+(dnb.length?'<p class="muted" style="font-size:14px;margin:6px 0">Did not bat: '+dnb.map(short).map(esc).join(', ')+'</p>':'')+
      '<div class="scroll"><table><thead><tr><th>Bowler</th><th class="n">O</th><th class="n">R</th><th class="n">W</th><th class="n">Econ</th></tr></thead><tbody>'+
      Object.keys(i.bwl).map(function(p){var w=i.bwl[p];return '<tr><td>'+esc(pl(+p).n)+'</td><td class="n">'+ovs(w.b)+'</td><td class="n">'+w.r+'</td><td class="n"><b>'+w.w+'</b></td><td class="n">'+(w.b?(w.r/(w.b/6)).toFixed(1):'-')+'</td></tr>'}).join('')+'</tbody></table></div>'+(i.ex?'<p class="muted" style="font-size:14px;margin:6px 0">Extras: '+i.ex+' (wides and no-balls)</p>':'')+'</div>';
  });
  if(r.inns.some(function(i){return i.ovr&&i.ovr.length}))h+='<div class="panel" style="margin-top:14px">'+manhattan(r.inns)+'</div>';
  return h+'<div style="margin-top:14px"><button class="go" data-act="back">Back to the season</button></div>';
}
function ballChip(b){return b==='wd'||b==='nb'?'<span class="ball d">'+b+'</span>':b==='W'?'<span class="ball w">W</span>':b===6?'<span class="ball b6">6</span>':b===4?'<span class="ball b4">4</span>':'<span class="ball r">'+b+'</span>'}
function roleTag(p){var q=pl(p);return (API.RN[q.r]||q.r)+(q.os?' · overseas':'')}
// ---- team selection: three lists (XI in batting order, subs, bench). Tap two players to swap them. ----
var pickSel=null;
function where(sel,p){var i=sel.xi.indexOf(p);if(i>=0)return['xi',i];i=sel.subs.indexOf(p);if(i>=0)return['subs',i];return['bench',-1]}
function swapPick(m,a,b){
  var sel=m.sel,wa=where(sel,a),wb=where(sel,b);
  if(wa[0]==='bench'&&wb[0]==='bench'){pickSel=b;return}
  var xi=sel.xi.slice(),subs=sel.subs.slice(),L={xi:xi,subs:subs};
  if(wa[0]!=='bench')L[wa[0]][wa[1]]=b;
  if(wb[0]!=='bench')L[wb[0]][wb[1]]=a;
  if(osCount(xi)>4){m.selMsg='That swap would put 5 overseas players in the XI. Only 4 can play.';return}
  sel.xi=xi;sel.subs=subs;
  m.selMsg=wa[0]==='xi'&&wb[0]==='xi'?'Swapped '+pl(a).n+' and '+pl(b).n+' in the batting order.':'Swapped '+pl(a).n+' and '+pl(b).n+'.';
}
function movePick(m,p,to){
  var sel=m.sel,w=where(sel,p);m.selMsg='';
  if(w[0]===to)return;
  if(to==='xi'){if(sel.xi.length>=11){pickSel=p;m.selMsg='Your XI is full. Now tap the XI player you want '+pl(p).n+' to replace.';return}
    if(pl(p).os&&osCount(sel.xi)>=4){m.selMsg='Only 4 overseas players can play. Take one out first, or tap an overseas player in the XI to swap.';pickSel=p;return}}
  if(to==='subs'&&sel.subs.length>=5){pickSel=p;m.selMsg='You already have 5 subs. Now tap the sub you want '+pl(p).n+' to replace.';return}
  if(w[0]!=='bench')sel[w[0]].splice(w[1],1);
  if(to!=='bench')sel[to].push(p);
}
function renderSelect(m){
  var sel=m.sel,ids=squad(T.me).map(function(e){return e.i}),isRep={};
  squad(T.me).forEach(function(e){if(e.rep)isRep[e.i]=1});
  var bench=ids.filter(function(p){return!out(p)&&sel.xi.indexOf(p)<0&&sel.subs.indexOf(p)<0}).sort(function(a,b){return BR[pl(a).r]-BR[pl(b).r]||eff(b)-eff(a)});
  var un=ids.filter(function(p){return out(p)&&sel.xi.indexOf(p)<0&&sel.subs.indexOf(p)<0});
  var os=osCount(sel.xi),wk=sel.xi.filter(function(p){return pl(p).r==='WK'}).length,bw=sel.xi.filter(function(p){return pl(p).r==='BOWL'||pl(p).r==='AR'}).length;
  var ok=sel.xi.length===11&&os<=4;
  var pill=function(c,t){return '<span class="'+c+'">'+t+'</span>'};
  var checks='<div class="selchecks">'+pill(sel.xi.length===11?'ok':'hurt','XI '+sel.xi.length+'/11')+pill(os<=4?'ok':'hurt','Overseas '+os+'/4')+pill(wk?'ok':'warn','Keeper '+(wk?'✓':'✗'))+pill(bw>=5?'ok':'warn','Bowlers '+bw+'/5+')+pill(sel.subs.length===5?'ok':'warn','Subs '+sel.subs.length+'/5')+'</div>';
  var warn=!wk?'No wicketkeeper in the XI: someone else will keep.':bw<5?'Fewer than 5 bowling options: part-timers will have to bowl.':'';
  var RI={BAT:'🏏',WK:'🧤',AR:'⭐',BOWL:'⚾'};
  var row=function(p,w,i){
    var q=pl(p),o=out(p),btn=function(attrs,t,cls,ttl){return '<button class="'+(cls||'')+'" '+attrs+(ttl?' title="'+ttl+'"':'')+'>'+t+'</button>'},acts='';
    if(w==='xi')acts=btn('data-up="'+i+'"'+(i?'':' disabled'),'↑','sm','Bat higher')+btn('data-down="'+i+'"'+(i<sel.xi.length-1?'':' disabled'),'↓','sm','Bat lower')+btn('data-mv="'+p+'" data-to="bench"','✕','sm','Drop to bench');
    else if(w==='subs')acts=btn('data-mv="'+p+'" data-to="xi"','+ XI','sm')+btn('data-mv="'+p+'" data-to="bench"','✕','sm','Drop to bench');
    else if(w==='bench')acts=btn('data-mv="'+p+'" data-to="xi"','+ XI','sm add')+btn('data-mv="'+p+'" data-to="subs"','+ Sub','sm');
    return '<div class="pk'+(pickSel===p?' on':'')+(o?' dim':'')+'">'+
      (w==='out'?'<div class="pk-main">':'<button class="pk-main" data-tap="'+p+'" title="Tap, then tap another player to swap">')+
      (w==='xi'?'<span class="pk-n">'+(i+1)+'</span>':'<span class="pk-n ic">'+RI[q.r]+'</span>')+
      '<span class="pk-nm"><b>'+esc(q.n)+'</b><small>'+(API.RN[q.r]||q.r)+(isRep[p]?' · <i class="rep">replacement signing</i>':'')+(o?' · '+status(p):'')+'</small></span>'+
      (q.os?'<span class="osb">OS</span>':'')+'<span class="pk-r">'+eff(p)+'</span>'+formDots(p)+
      (w==='out'?'</div>':'</button>')+'<span class="pk-act">'+acts+'</span></div>'};
  var list=function(title,arr,w,empty){return '<div class="pkl"><h3>'+title+'</h3>'+(arr.length?arr.map(function(p,i){return row(p,w,i)}).join(''):'<p class="muted pk-empty">'+empty+'</p>')+'</div>'};
  var hint=pickSel!=null?'<p class="pk-hint on"><b>'+esc(pl(pickSel).n)+'</b> selected. Tap another player to swap them, or tap again to cancel.</p>':'<p class="pk-hint">Tip: tap any two players to swap them. Swapping two XI players changes the batting order.</p>';
  var btns='<div class="nbtns pk-top"><button data-act="autosel">Auto-pick best XI</button><button class="go" data-act="confirmsel" '+(ok?'':'disabled')+'>'+(ok?'Confirm team and start':'Pick 11 players to continue')+'</button></div>';
  return '<p class="lv-banner">'+esc(m.msg)+' '+(m.batFirst===T.me?'You bat first.':'You bowl first.')+'</p><h2>Pick your XI and 5 substitutes</h2>'+
    '<div class="pk-bar">'+checks+btns+'</div>'+(m.selMsg?'<p class="warn">'+esc(m.selMsg)+'</p>':warn?'<p class="warn">'+warn+'</p>':'')+hint+
    '<div class="selgrid">'+list('Playing XI · batting order',sel.xi,'xi','No one picked yet. Use “+ XI” on the bench, or Auto-pick.')+
    '<div>'+list('Substitutes (Impact Player options)',sel.subs,'subs','No subs picked.')+list('Bench',bench,'bench','Everyone available is in your XI or subs.')+(un.length?list('Unavailable',un,'out',''):'')+
    '<p class="muted" style="font-size:13px">'+(os>=4?'4 overseas in your XI, so only an Indian sub can be your Impact Player.':'Any sub can be your Impact Player.')+'</p></div></div>';
}
function impactAllowed(m){
  var L=m.lu[T.me];if(!L||L.imp||!L.subs.some(function(p){return canSubIn(T.me,p)}))return false;
  if(m.phase==='info'||m.phase==='break')return m.cur<2;
  if(m.phase!=='play'||m.cur>1)return false;
  var inn=m.inns[m.cur];return inn.bowler<0||m.lastOut;
}
function renderImpact(m){
  var L=m.lu[T.me],s=m.imp||{};
  var ins=L.subs.filter(function(p){return canSubIn(T.me,p)}),outs=outOptions(m,T.me);
  var note=function(p){return battedAlready(m,T.me,p)?' (has batted, so the sub can only bowl)':''};
  return '<h2>Impact Player</h2><p class="muted">One substitution per match. The player you take off cannot come back.</p><div class="selgrid"><div><h3>Bring on</h3><div class="bw-pick">'+
    ins.map(function(p){return '<button class="'+(s.inn===p?'on':'')+'" data-impin="'+p+'"><b>'+esc(pl(p).n)+'</b><span class="muted">'+roleTag(p)+' · '+eff(p)+'</span></button>'}).join('')+'</div></div>'+
    '<div><h3>Take off</h3><div class="bw-pick">'+outs.map(function(p){return '<button class="'+(s.out===p?'on':'')+'" data-impout="'+p+'"><b>'+esc(pl(p).n)+'</b><span class="muted">'+roleTag(p)+esc(note(p))+'</span></button>'}).join('')+'</div></div></div>'+
    '<div class="nbtns"><button class="go" data-act="impgo" '+(s.inn!=null&&s.out!=null?'':'disabled')+'>Make the substitution</button><button data-act="impcancel">Cancel</button></div>';
}
function reveal(m){
  var v=m.reveal;if(!v)return'';
  var mine=v.me?v.bp:v.wp,theirs=v.me?v.wp:v.bp;
  return'<div class="reveal"><div class="hand"><span class="em">'+HANDS[mine]+'</span><b>'+mine+'</b><small>You</small></div><div class="vsx">'+(mine===theirs?'=':'vs')+'</div><div class="hand opp"><span class="em">'+HANDS[theirs]+'</span><b>'+theirs+'</b><small>'+esc(TEAMS[oth(m,T.me)].c)+'</small></div></div>';
}
function renderLive(m){
  var f=fxById(m.fx),h='<div class="panel lv"><div class="muted">'+esc(f.label)+(f.stage!=='league'?' · playoffs':'')+'</div><div class="vsrow">'+chip(m.a,1)+'<span class="vs">vs</span>'+chip(m.b,1)+'</div>';
  if(m.phase==='toss')return h+'<p>Call the toss.</p><div class="nbtns"><button class="go" data-act="toss" data-v="Heads">Heads</button><button class="go" data-act="toss" data-v="Tails">Tails</button></div></div>';
  if(m.phase==='choose')return h+'<p>'+esc(m.msg)+' What will you do?</p><div class="nbtns"><button class="go" data-act="choose" data-v="bat">Bat first</button><button class="go2" data-act="choose" data-v="bowl">Bowl first</button></div></div>';
  if(m.phase==='select')return h+renderSelect(m)+'</div>';
  if(m.phase==='impact')return h+renderImpact(m)+'</div>';
  if(m.phase==='drs'){var di=m.inns[m.cur],dd=m.drs;
    return h+'<div class="lv-score">'+scoreLine(di,1)+'</div>'+reveal(m)+'<div class="lv-banner bad"><b>Given OUT</b>: '+esc(pl(striker(di)).n)+', '+esc(dd.o.how)+' off '+esc(short(di.bowler))+'.</div><p>You have '+di.rev+' review'+(di.rev===1?'':'s')+' left this innings. Ball-tracking overturns about '+Math.round(DRSP[dd.o.how]*100)+'% of '+esc(dd.o.how)+' decisions.</p><div class="nbtns"><button class="go" data-act="review">Review (DRS)</button><button data-act="walk">Walk off</button></div></div>';}
  var impBtn=impactAllowed(m)?'<button class="impbtn" data-act="impact">Use Impact Player</button>':'';
  if(m.phase==='info'||m.phase==='break'){
    var nxt=m.inns[m.cur],oppL=m.lu[oth(m,T.me)];
    return h+'<p class="lv-banner">'+esc(m.msg)+'</p>'+(m.cur>0?'<p>'+m.inns.slice(0,m.cur).map(function(i){return scoreLine(i)}).join(' &nbsp; ')+'</p>':'')+
      '<p>'+(nxt.target?esc(TEAMS[nxt.bat].n)+' need '+nxt.target+' to win from '+nxt.maxB+' balls.':esc(TEAMS[nxt.bat].n)+' bat first.')+' '+(nxt.bat===T.me?'You are batting.':'You are bowling.')+'</p>'+
      (m.cur===0?'<p class="muted" style="font-size:14px">'+esc(TEAMS[oth(m,T.me)].c)+' XI: '+oppL.xi.map(short).map(esc).join(', ')+'</p>':'')+
      (m.log.length&&/Impact/.test(m.log[0])?'<p>'+m.log[0]+'</p>':'')+
      '<div class="nbtns"><button class="go" data-act="cont">Continue</button>'+impBtn+'<button data-act="simlive">Simulate the rest</button></div></div>';
  }
  var inn=m.inns[m.cur],me=inn.bat===T.me,so=m.cur>1,ph=so?'':phaseLabel(inn);
  h+=(so?'<div class="lv-so">Super Over</div>':'')+'<div class="lv-score">'+scoreLine(inn,1)+(ph?' <span class="phase">'+ph+'</span>':'')+(inn.fh?' <span class="phase fh">FREE HIT</span>':'')+'</div>';
  if(inn.target&&inn.balls>0){var wp=winProb(inn),ch=Math.round(wp*100);h+='<div class="wpbar" title="Win probability"><span style="width:'+ch+'%;background:'+TEAMS[inn.bat].p+'"></span><span style="width:'+(100-ch)+'%;background:'+TEAMS[inn.bowl].p+'"></span></div><div class="wplbl"><span>'+TEAMS[inn.bat].c+' '+ch+'%</span><span class="muted">Win probability</span><span>'+TEAMS[inn.bowl].c+' '+(100-ch)+'%</span></div>'}
  else if(!inn.target&&inn.balls>=6&&!so){h+='<div class="lv-need muted">Run rate '+(inn.runs/(inn.balls/6)).toFixed(2)+' · projected '+Math.round(inn.runs/inn.balls*inn.maxB)+'</div>'}
  if(inn.target){var need=inn.target-inn.runs,left=inn.maxB-inn.balls;h+='<div class="lv-need">Need <b>'+need+'</b> from <b>'+left+'</b> ball'+(left===1?'':'s')+(left?' · required rate '+(need/(left/6)).toFixed(2):'')+'</div>'}
  else if(m.cur===0&&inn.balls<6)h+='<div class="lv-need muted">First innings</div>';
  if(inn.bowler<0&&me)inn.bowler=aiBowler(inn);
  if(inn.bowler<0){
    var e=eligible(inn);
    h+='<h3 style="margin-top:14px">Pick your bowler for over '+(Math.floor(inn.balls/6)+1)+'</h3><div class="bw-pick">'+e.map(function(p){var w=inn.bwl[p];return '<button data-bowler="'+p+'"><b>'+esc(pl(p).n)+'</b><span class="muted">'+(API.RN[pl(p).r]||pl(p).r)+' · '+eff(p)+(w?' · '+ovs(w.b)+'-'+w.r+'-'+w.w:'')+'</span></button>'}).join('')+'</div>';
  }else{
    var s=striker(inn),n=nonStriker(inn),bs=batRec(inn,s),bn=batRec(inn,n),bw=bowlRec(inn,inn.bowler);
    h+='<div class="lv-players"><div><b>'+esc(pl(s).n)+'*</b> '+bs.r+' ('+bs.b+')<br><span class="muted">'+esc(pl(n).n)+' '+bn.r+' ('+bn.b+')</span></div><div class="lv-bowl"><span class="muted">Bowling</span><br><b>'+esc(pl(inn.bowler).n)+'</b> '+ovs(bw.b)+'-'+bw.r+'-'+bw.w+'</div></div>';
    var ov=inn.over.length?inn.over:inn.prev;
    h+='<div class="hc-overs">'+(inn.over.length?'<span class="muted" style="margin-right:6px">This over</span>':ov.length?'<span class="muted" style="margin-right:6px">Last over</span>':'')+ov.map(ballChip).join('')+'</div>';
    h+=reveal(m);
    if(m.msg)h+='<div class="lv-banner '+(m.msgc||'')+'">'+m.msg+'</div>';
    if(m.splash){h+='<div class="splash sp-'+m.splash+'">'+({six:'SIX!',four:'FOUR!',out:'OUT!',drop:'SAVED!',fh:'FREE HIT',hat:'HAT-TRICK!',mile:'MILESTONE!'}[m.splash])+'</div>';m.splash=null}
    h+='<p class="lv-ask">'+(me?'You are batting. Pick your shot: you score that many unless '+esc(short(inn.bowler))+' picks the same number.':'You are bowling. Pick your delivery: match '+esc(short(s))+'\'s number to take the wicket.')+'</p>';
    h+='<div class="hc-nums">'+[1,2,3,4,5,6].map(function(k){return '<button data-num="'+k+'">'+k+'</button>'}).join('')+'</div>';
  }
  h+='<p class="muted" style="text-align:center;font-size:13px;margin:-8px 0 8px">Tip: press keys 1 to 6. Reviews left: '+(inn.rev==null?2:inn.rev)+'</p>';
  h+='<div class="nbtns">'+impBtn+'<button data-act="simlive">Simulate the rest of this match</button><button data-act="snd">'+(soundOn()?'Sound on':'Sound off')+'</button></div>';
  if(m.inns.some(function(i){return i.ovr&&i.ovr.length}))h+=manhattan(m.inns.slice(0,2).filter(function(i){return i.ovr&&i.ovr.length}));
  if(m.log.length)h+='<div class="hc-commentary">'+m.log.slice(0,30).map(function(l){return '<div>'+l+'</div>'}).join('')+'</div>';
  return h+'</div>';
}

// ---------- user actions ----------
var HANDS=['','☝️','✌️','🤟','🖖','🖐️','👍'];
var LINES={6:['launched into the stands!','straight back over the bowler\'s head!','into the second tier!','cleared long-on with ease!'],4:['crashing drive through the covers.','pulled hard to the fence.','flicked off the pads for four.','late cut, races away.'],5:['four overthrows on top of the single!'],3:['placed into the deep, they come back for three.'],2:['worked into the gap for two.','driven to long-off, two.'],1:['nudged for a single.','dropped and run.','pushed to mid-on, one.'],0:['defended solidly.','beaten outside off!','dot ball, perfect length.']};
function line(n){var a=LINES[n]||[''];return a[rnd(a.length)]}
// ---- sound (WebAudio, no files) ----
var AC=null;
function soundOn(){try{return localStorage.getItem('ipl-snd')!=='0'}catch(e){return true}}
function snd(kind){
  if(!soundOn())return;
  try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();var t=AC.currentTime;
    var seq={six:[523,659,784,1046],four:[523,659,784],out:[330,247,196],good:[660,880],drop:[440,330]}[kind]||[440];
    seq.forEach(function(fq,k){var o=AC.createOscillator(),g=AC.createGain();o.type=kind==='out'?'sawtooth':'triangle';o.frequency.value=fq;g.gain.setValueAtTime(0.0001,t+k*0.09);g.gain.exponentialRampToValueAtTime(0.12,t+k*0.09+0.02);g.gain.exponentialRampToValueAtTime(0.0001,t+k*0.09+0.22);o.connect(g);g.connect(AC.destination);o.start(t+k*0.09);o.stop(t+k*0.09+0.25)});
  }catch(e){}
}
// ---- win probability for the chasing side (quick Monte Carlo) ----
function winProb(inn){
  if(!inn.target)return null;
  var n=160,w=0,base=JSON.stringify(inn);
  for(var k=0;k<n;k++){var c=JSON.parse(base);simInn(c);w+=c.runs>=c.target?1:c.runs===c.target-1?0.5:0}
  return w/n;
}
function phaseLabel(inn){var o=Math.floor(inn.balls/6),tot=inn.maxB/6;if(tot<2)return'';if(o<Math.max(1,Math.round(tot*0.3)))return'Powerplay';if(o>=tot-Math.max(1,Math.round(tot*0.2)))return'Death overs';return'Middle overs'}
function manhattan(inns){
  var mx=1,n=0;inns.forEach(function(i){(i.ovr||[]).forEach(function(v){if(v>mx)mx=v});n=Math.max(n,(i.ovr||[]).length)});
  if(!n)return'';
  var W=Math.max(160,n*30),H=110,bw=Math.min(12,(W-20)/n/inns.length-2);
  var bars=inns.map(function(i,k){var col=TEAMS[i.bat].p;return(i.ovr||[]).map(function(v,o){var h=v/mx*(H-26),x=10+(o+0.5)*(W-20)/n-inns.length*(bw+2)/2+k*(bw+2);return'<rect x="'+x.toFixed(1)+'" y="'+(H-14-h).toFixed(1)+'" width="'+Math.max(2,bw).toFixed(1)+'" height="'+h.toFixed(1)+'" rx="2" fill="'+col+'" stroke="'+TEAMS[i.bat].s+'" stroke-width=".6"><title>'+TEAMS[i.bat].c+' over '+(o+1)+': '+v+'</title></rect>'}).join('')}).join('');
  var lbl='';for(var o=0;o<n;o++)if(n<=12||o%2===0)lbl+='<text x="'+(10+(o+0.5)*(W-20)/n).toFixed(1)+'" y="'+(H-2)+'" font-size="9" text-anchor="middle" fill="currentColor" opacity=".6">'+(o+1)+'</text>';
  return'<div class="mh"><div class="muted" style="font-size:13px">Runs per over '+inns.map(function(i){return chip(i.bat)}).join(' ')+'</div><svg viewBox="0 0 '+W+' '+H+'" width="100%" style="max-width:'+W+'px">'+bars+lbl+'</svg></div>';
}
function playNum(k){
  var m=T.live,inn=m.inns[m.cur];if(inn.bowler<0||m.phase!=='play')return;
  var me=inn.bat===T.me,bp,wp;
  if(me){bp=k;wp=aiBowlPick(inn);remember('bat',k)}else{wp=k;bp=aiBatPick(inn);remember('bowl',k)}
  var o=outcome(inn,bp,wp),note='';
  if(inn.rev==null)inn.rev=2;
  if(o.out&&DRSP[o.how]!=null&&inn.rev>0){
    if(me){m.drs={bp:bp,wp:wp,o:o};m.phase='drs';m.reveal={bp:bp,wp:wp,me:me};m.msg=null;save();render();return}
    if(eff(striker(inn))>=74&&chance(0.55)){if(chance(DRSP[o.how])){o.out=false;o.ovt=true;note=esc(TEAMS[inn.bat].c)+' reviewed: NOT OUT, decision overturned! Review retained.'}else{inn.rev--;note=esc(TEAMS[inn.bat].c)+' reviewed: decision stands, review lost.'}}
  }
  deliver(m,inn,bp,wp,o,me,note);
}
function deliver(m,inn,bp,wp,o,me,note){
  var r=ball(inn,bp,wp,o),bn=esc(short(r.bat)),wn=esc(short(r.bowler));
  var picks=o.wd?'':(me?'You '+bp+' · '+wn+' '+wp:bn+' '+bp+' · You '+wp);
  var what,sp=null,good=me;
  if(o.wd){what='<b>Wide!</b> +1 run';sp=null}
  else if(r.out){what='<b>OUT!</b> '+bn+' '+esc(inn.bats[r.bat].out)+'. '+(o.how==='bowled'?'Timber!':o.how==='lbw'?'Plumb in front.':o.how==='run out'?'Mix-up in the middle!':'Taken.');sp='out';good=!me}
  else if(o.drop){what='<b>DROPPED!</b> '+esc(short(o.fld))+' puts down a sitter. '+bn+' survives.';sp='drop';good=me}
  else if(o.ovt){what='<b>NOT OUT!</b> The review saves '+bn+'.';sp='drop'}
  else if(o.fh&&o.match){what='Same number, but it\'s a <b>FREE HIT</b>: '+bn+' can\'t be out!';sp='drop'}
  else{what=r.runs===6?'<b>SIX!</b> '+line(6):r.runs===4?'<b>FOUR!</b> '+line(4):r.runs+' run'+(r.runs===1?'':'s')+', '+line(r.runs);sp=r.runs===6?'six':r.runs===4?'four':null;good=me?r.runs>=4:r.runs<4}
  if(o.nb){what='<b>No-ball!</b> +1 · '+what+' · <b>FREE HIT</b> next ball';sp=sp||'fh'}
  if(r.hat){what+=' <b>HAT-TRICK for '+wn+'!</b>';sp='hat'}
  if(r.mile){what+=' <b>'+(r.mile===100?'HUNDRED':'FIFTY')+' for '+bn+'!</b>';sp=sp||'mile'}
  if(note)what=note+' '+what;
  m.reveal=o.wd?null:{bp:bp,wp:wp,me:me};m.lastOut=r.out;
  m.msg=(picks?picks+' → ':'')+what;m.msgc=sp==='out'||sp==='hat'?(me?'bad':'good'):(sp==='six'||sp==='four'||sp==='mile')?(me?'good':'bad'):'';
  m.splash=sp;
  snd(sp==='six'?'six':sp==='four'?'four':sp==='out'||sp==='hat'?(me?'out':'good'):sp==='drop'?'drop':'');
  m.log.unshift(r.ball+' '+wn+' to '+bn+': '+(picks?picks+' → ':'')+what);
  if(innOver(inn)){
    var res=afterInnings(m);
    if(res==='done'){var id=m.fx;finishMatch(m);view=id;render();return}
    var x=m.inns[m.cur-1];
    m.msg=res==='super'?'Scores level! It goes to a Super Over: one over, two wickets.':'End of innings: '+TEAMS[x.bat].n+' '+x.runs+'/'+x.wk+' ('+ovs(x.balls)+' ov).';
    if(m.cur>1&&res==='break')m.msg='Super Over: '+TEAMS[x.bat].c+' made '+x.runs+'/'+x.wk+'.';
    m.phase='break';m.lastOut=false;m.reveal=null;
  }
  save();render();
}
function toSelect(m){
  var sheet=teamSheet(T.me);
  m.sel={xi:sheet.xi.slice(),subs:sheet.subs.slice()};m.selMsg='';m.phase='select';pickSel=null;
}
$('hcContent').addEventListener('click',function(e){
  var b=e.target.closest('button');if(!b||b.disabled)return;
  if(T&&T.live)CM=T.live;
  var m=T&&T.live,d=b.dataset;
  if(d.seg){setup[d.seg]=+d.v;render();return}
  if(d.tab){tab=d.tab;view=null;render();return}
  if(d.sq){sqView=+d.sq;render();return}
  if(d.card){view=+d.card;render();window.scrollTo(0,0);return}
  if(d.num){playNum(+d.num);return}
  if(d.bowler){m.inns[m.cur].bowler=+d.bowler;m.msg=null;m.lastOut=false;save();render();return}
  if(d.xi||d.subp){
    var p=+(d.xi||d.subp),sel=m.sel;m.selMsg='';
    var inX=sel.xi.indexOf(p),inS=sel.subs.indexOf(p);
    if(d.xi){if(inX>=0)sel.xi.splice(inX,1);else if(sel.xi.length>=11)m.selMsg='Your XI is full. Take someone out first.';else if(pl(p).os&&osCount(sel.xi)>=4)m.selMsg='Only 4 overseas players can play.';else{sel.xi.push(p);if(inS>=0)sel.subs.splice(inS,1)}}
    else{if(inS>=0)sel.subs.splice(inS,1);else if(sel.subs.length>=5)m.selMsg='You can name only 5 substitutes.';else{sel.subs.push(p);if(inX>=0)sel.xi.splice(inX,1)}}
    render();return;
  }
  if(d.tap){var tp=+d.tap;m.selMsg='';if(pickSel==null)pickSel=tp;else if(pickSel===tp)pickSel=null;else{var a0=pickSel;pickSel=null;swapPick(m,a0,tp)}render();return}
  if(d.mv){var mp=+d.mv;pickSel=null;movePick(m,mp,d.to);render();return}
  if(d.up||d.down){pickSel=null;var a=m.sel.xi,i=+(d.up||d.down),j=d.up?i-1:i+1,t=a[i];a[i]=a[j];a[j]=t;render();return}
  if(d.impin){m.imp.inn=+d.impin;render();return}
  if(d.impout){m.imp.out=+d.impout;render();return}
  var act=d.act;
  if(act==='start'){newSeason();render()}
  else if(act==='play'){T.live=newMatch(fxById(+d.fx));save();render()}
  else if(act==='sim'){simFixture(fxById(+d.fx));view=+d.fx;render()}
  else if(act==='simnext'){var f2=nextFx();if(f2&&(!isMine(f2)||eliminated()))simFixture(f2);render()}
  else if(act==='simto'){simUntilMine();render()}
  else if(act==='simall'){var g=0,f3;while(g++<300&&(f3=nextFx()))simFixture(f3);render()}
  else if(act==='toss'){
    var coin=chance(0.5)?'Heads':'Tails',opp=oth(m,T.me);
    if(coin===d.v){m.tossW=T.me;m.msg='It\'s '+coin+'. You won the toss.';m.phase='choose'}
    else{m.tossW=opp;m.tossC=chance(0.6)?'bowl':'bat';m.batFirst=m.tossC==='bat'?opp:T.me;m.msg='It\'s '+coin+'. '+TEAMS[opp].n+' won the toss and chose to '+m.tossC+'.';toSelect(m)}
    save();render();
  }
  else if(act==='choose'){m.tossC=d.v;m.batFirst=d.v==='bat'?T.me:oth(m,T.me);m.msg='You won the toss and chose to '+d.v+' first.';toSelect(m);save();render()}
  else if(act==='autosel'){pickSel=null;var sh=autoXI(avail(T.me));m.sel={xi:sh.xi,subs:sh.subs};m.selMsg='';render()}
  else if(act==='confirmsel'){
    T.myXI=m.sel.xi.slice();T.mySubs=m.sel.subs.slice();
    m.lu[T.me]=mkLU({xi:m.sel.xi,subs:m.sel.subs});delete m.sel;
    startInns(m);m.phase='info';save();render();window.scrollTo(0,0);
  }
  else if(act==='cont'){m.phase='play';m.msg=null;save();render()}
  else if(act==='impact'){m.imp={back:m.phase};m.phase='impact';render()}
  else if(act==='impcancel'){m.phase=m.imp.back;delete m.imp;render()}
  else if(act==='impgo'){var back=m.imp.back;applyImpact(m,T.me,m.imp.inn,m.imp.out);delete m.imp;m.phase=back;m.msg=null;save();render()}
  else if(act==='simlive'){if(m.phase==='drs'){ball(m.inns[m.cur],m.drs.bp,m.drs.wp,m.drs.o);delete m.drs;m.phase='play';var ci=m.inns[m.cur];if(innOver(ci)&&afterInnings(m)==='done'){var fid=m.fx;finishMatch(m);view=fid;render();return}}if(m.phase==='select'){m.lu[T.me]=mkLU({xi:m.sel.xi,subs:m.sel.subs});delete m.sel}if(m.phase==='impact')delete m.imp;simLive();render()}
  else if(act==='back'){view=null;render()}
  else if(act==='snd'){try{localStorage.setItem('ipl-snd',soundOn()?'0':'1')}catch(e){}render()}
  else if(act==='review'||act==='walk'){var di=m.inns[m.cur],dd=m.drs,nt='';delete m.drs;m.phase='play';
    if(act==='review'){if(chance(DRSP[dd.o.how])){dd.o.out=false;dd.o.ovt=true;nt='You reviewed: decision OVERTURNED! You keep your review ('+di.rev+' left).'}else{di.rev--;nt='You reviewed: umpire\'s call stands, review lost ('+di.rev+' left).'}}
    deliver(m,di,dd.bp,dd.wp,dd.o,true,nt)}
});
function open(){
  storeSquads();SQ=loadSquads();T=load();
  if(!T&&!SQ)return;
  try{localStorage.setItem('ipl-screen','hc')}catch(e){}
  tab='home';view=null;sqView=-1;newConfirm=false;
  ['pick','room','res','retPick','accPick'].forEach(function(id){var el=$(id);if(el)el.classList.add('hide')});
  $('hc').classList.remove('hide');
  var S=API.getState();
  $('hcBackRes').classList.toggle('hide',!(S&&S.done));$('hcBackMenu').classList.remove('hide');
  render();window.scrollTo(0,0);
}
$('cricketBtn').textContent='Play the hand cricket season';
$('cricketBtn').addEventListener('click',open);
$('seasonBtn').addEventListener('click',open);
function leave(){try{localStorage.removeItem('ipl-screen')}catch(e){}}
window._afterRestore=function(){var on=null;try{on=localStorage.getItem('ipl-screen')}catch(e){}if(on==='hc')open()};
$('hcBackRes').addEventListener('click',function(){leave();$('hc').classList.add('hide');$('res').classList.remove('hide')});
$('hcNewMatch').addEventListener('click',function(){
  if(!newConfirm){newConfirm=true;render();setTimeout(function(){newConfirm=false;if(!$('hc').classList.contains('hide'))render()},3000);return}
  newConfirm=false;T=null;try{localStorage.removeItem(KEY)}catch(e){}seasonBtn();render();
});
$('hcBackMenu').addEventListener('click',function(){
  leave();$('hc').classList.add('hide');
  if(API.toMenu)API.toMenu();else $('pick').classList.remove('hide');
  seasonBtn();
});
// keys 1-6 play a ball
document.addEventListener('keydown',function(e){
  if($('hc').classList.contains('hide')||e.target.tagName==='INPUT'||e.target.tagName==='SELECT')return;
  var k=+e.key;if(k>=1&&k<=6&&T&&T.live&&T.live.phase==='play'&&document.querySelector('#hcContent [data-num]')){e.preventDefault();CM=T.live;playNum(k)}
});
seasonBtn();
})();
