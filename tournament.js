// tournament.js — IPL-style hand cricket season played with the auction squads
(function(){
var API=window._auctionAPI;if(!API)return;
var $=function(id){return document.getElementById(id)};
var KEY='ipl-tourney-v1';
var TEAMS=API.TEAMS;
var T=null,tab='home',view=null,setup={ov:5,legs:1},newConfirm=false;
var STAGES={q1:'Qualifier 1',el:'Eliminator',q2:'Qualifier 2',final:'Final'};

function pl(i){return API.P[i]}
function esc(s){return API.esc(s)}
function rnd(n){return Math.floor(Math.random()*n)}
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
function ovs(b){return Math.floor(b/6)+(b%6?'.'+(b%6):'')}
function txt(t){return TEAMS[t].c==='CSK'?'#1a2c6b':'#fff'}
function chip(t,lg){var X=TEAMS[t];return '<span class="chip'+(lg?' lg':'')+'" style="background:'+X.p+';color:'+txt(t)+'">'+X.c+'</span>'}
function short(i){var n=pl(i).n.split(' ');return n.length>1?n[0][0]+' '+n.slice(1).join(' '):n[0]}
function save(){try{localStorage.setItem(KEY,JSON.stringify(T))}catch(e){}}
function load(){try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){return null}}
function shuffle(a){for(var i=a.length-1;i>0;i--){var j=rnd(i+1),t=a[i];a[i]=a[j];a[j]=t}return a}
function sample(w){var s=0,i;for(i=0;i<6;i++)s+=w[i];var r=Math.random()*s;for(i=0;i<6;i++){r-=w[i];if(r<=0)return i+1}return 6}
function sig(S){var str=S.team+':'+S.sq.map(function(q){return q.map(function(e){return e.i}).join(',')}).join('|'),h=5381;for(var i=0;i<str.length;i++)h=(h*33+str.charCodeAt(i))|0;return String(h)}

// ---------- squads ----------
var BR={BOWL:0,AR:1,BAT:2,WK:3};
function bowlSkill(pid){var p=pl(pid);return p.x-(p.r==='BOWL'?0:p.r==='AR'?4:25)}
function byBowl(a,b){return BR[pl(a).r]-BR[pl(b).r]||pl(b).x-pl(a).x}
function lineup(t,entries){
  var xi=API.xi(t,entries).xi.slice(),rank={WK:0,BAT:1,AR:2,BOWL:3};
  var bat=xi.slice().sort(function(a,b){return rank[a.r]-rank[b.r]||b.x-a.x}).map(function(p){return p.i});
  var bowl=xi.filter(function(p){return p.r==='BOWL'||p.r==='AR'}).map(function(p){return p.i}).sort(byBowl);
  xi.slice().sort(function(a,b){return b.x-a.x}).forEach(function(p){if(bowl.length<6&&bowl.indexOf(p.i)<0&&p.r!=='WK')bowl.push(p.i)});
  if(bowl.length<2)xi.forEach(function(p){if(bowl.indexOf(p.i)<0)bowl.push(p.i)});
  return{bat:bat,bowl:bowl};
}

// ---------- schedule ----------
function roundRobin(n){
  var teams=[],rounds=[],i;for(i=0;i<n;i++)teams.push(i);
  for(var r=0;r<n-1;r++){var rd=[];for(var k=0;k<n/2;k++){var a=teams[k],b=teams[n-1-k];rd.push(r%2?[b,a]:[a,b])}rounds.push(rd);teams.splice(1,0,teams.pop())}
  return rounds;
}
function newSeason(){
  var S=API.getState();
  var leg1=shuffle(roundRobin(TEAMS.length)),rounds=leg1.slice();
  if(setup.legs===2)rounds=rounds.concat(shuffle(leg1.map(function(rd){return rd.map(function(m){return[m[1],m[0]]})})));
  var fx=[];
  rounds.forEach(function(rd){shuffle(rd.slice()).forEach(function(m){fx.push({id:fx.length,a:m[0],b:m[1],stage:'league',label:'Match '+(fx.length+1),done:false})})});
  var owned={};S.sq.forEach(function(q){q.forEach(function(e){owned[e.i]=1})});
  var free=API.P.filter(function(p){return!owned[p.i]}).sort(function(a,b){return b.x-a.x});
  var topup=TEAMS.map(function(){return 0});
  var lineups=TEAMS.map(function(_,t){
    var entries=S.sq[t].slice(),os=entries.filter(function(e){return pl(e.i).os}).length;
    for(var k=0;entries.length<11&&k<free.length;k++){var p=free[k];if(p.os&&os>=4)continue;if(p.os)os++;entries.push({i:p.i,pr:0});free.splice(k,1);k--;topup[t]++}
    return lineup(t,entries);
  });
  T={v:1,sig:sig(S),me:S.team,ov:setup.ov,legs:setup.legs,fx:fx,lineups:lineups,topup:topup,stats:{},hist:{bat:[1,1,1,1,1,1],bowl:[1,1,1,1,1,1]},live:null,champ:-1};
  tab='home';view=null;save();
  var tr=window._iplTrack;if(tr)tr.event('season_start',{team:TEAMS[T.me].c,meta:{overs:T.ov,legs:T.legs}});
}

// ---------- innings engine ----------
function newInn(bat,bowl,overs,wkMax,target){
  var L=T.lineups[bat];
  return{bat:bat,bowl:bowl,runs:0,wk:0,balls:0,maxB:overs*6,maxW:Math.min(wkMax,L.bat.length-1),target:target||0,st:0,ns:1,nx:2,bats:{},bwl:{},bowler:-1,last:-1,over:[],prev:[]};
}
function striker(inn){return T.lineups[inn.bat].bat[inn.st]}
function nonStriker(inn){return T.lineups[inn.bat].bat[inn.ns]}
function batRec(inn,pid){return inn.bats[pid]||(inn.bats[pid]={r:0,b:0,f:0,s:0,out:'not out'})}
function bowlRec(inn,pid){return inn.bwl[pid]||(inn.bwl[pid]={b:0,r:0,w:0})}
function innOver(inn){return inn.balls>=inn.maxB||inn.wk>=inn.maxW||(inn.target>0&&inn.runs>=inn.target)}
function maxPer(){return Math.max(1,Math.ceil(T.ov/5))}
function eligible(inn){
  var L=T.lineups[inn.bowl].bowl,mp=maxPer();
  var e=L.filter(function(p){return(inn.bwl[p]?inn.bwl[p].b:0)/6<mp&&p!==inn.last});
  if(!e.length)e=L.filter(function(p){return p!==inn.last});
  return e.length?e:L;
}
function aiBowler(inn){var e=eligible(inn).slice().sort(byBowl);return e[Math.random()<0.65?0:Math.min(1,e.length-1)]}
function ball(inn,bp,wp){
  var sid=striker(inn),b=batRec(inn,sid),w=bowlRec(inn,inn.bowler);
  batRec(inn,nonStriker(inn));
  inn.balls++;b.b++;w.b++;
  var r={bp:bp,wp:wp,out:bp===wp,runs:0,bat:sid,bowler:inn.bowler};
  r.ball=Math.floor((inn.balls-1)/6)+'.'+((inn.balls-1)%6+1);
  if(r.out){
    inn.wk++;w.w++;b.out='b '+short(inn.bowler);inn.over.push('W');
    if(inn.wk<inn.maxW){inn.st=inn.nx;inn.nx++}
  }else{
    r.runs=bp;inn.runs+=bp;b.r+=bp;w.r+=bp;if(bp===4)b.f++;if(bp===6)b.s++;
    inn.over.push(bp);if(bp%2){var t=inn.st;inn.st=inn.ns;inn.ns=t}
  }
  if(inn.balls%6===0){inn.last=inn.bowler;inn.bowler=-1;var t2=inn.st;inn.st=inn.ns;inn.ns=t2;inn.prev=inn.over;inn.over=[]}
  return r;
}
function batWeights(pid){var x=pl(pid).x;return[1.1,1,0.8,clamp(1+(x-75)/40,0.5,1.6),0.6,clamp(1+(x-75)/30,0.4,1.8)]}
function simPicks(inn){
  var bid=striker(inn),bx=pl(bid).x,wx=bowlSkill(inn.bowler);
  var pOut=clamp((1/6)*(1+(wx-bx)/50),0.08,0.3);
  var bp=sample(batWeights(bid));
  if(Math.random()<pOut)return[bp,bp];
  var wp;do{wp=1+rnd(6)}while(wp===bp);return[bp,wp];
}
// the computer reads your habits: a better opponent leans on the numbers you pick most
function aiBowlPick(inn){
  var q=clamp(0.3+(bowlSkill(inn.bowler)-pl(striker(inn)).x)/100,0.15,0.5);
  return Math.random()<q?sample(T.hist.bat):1+rnd(6);
}
function aiBatPick(inn){
  var bid=striker(inn),w=batWeights(bid);
  var q=clamp(0.3+(pl(bid).x-bowlSkill(inn.bowler))/100,0.15,0.5);
  if(Math.random()<q)w=w.map(function(v,i){return v/(T.hist.bowl[i]+0.5)});
  return sample(w);
}
function remember(kind,n){var h=T.hist[kind];for(var i=0;i<6;i++)h[i]*=0.85;h[n-1]+=1}
function simInn(inn){var g=0;while(!innOver(inn)&&g++<400){if(inn.bowler<0)inn.bowler=aiBowler(inn);var p=simPicks(inn);ball(inn,p[0],p[1])}}

// ---------- match flow ----------
function fxById(id){return T.fx[id]}
function newMatch(fx){return{fx:fx.id,a:fx.a,b:fx.b,inns:[],cur:0,phase:'toss',log:[],msg:null,tossW:-1,tossC:''}}
function startInns(m,batFirst){var other=batFirst===m.a?m.b:m.a;m.inns=[newInn(batFirst,other,T.ov,10,0)];m.cur=0}
// called when the current innings is over; returns 'break', 'super' or 'done'
function afterInnings(m){
  var i=m.inns[m.cur];
  if(m.cur%2===0){
    var overs=m.cur===0?T.ov:1,wk=m.cur===0?10:2;
    m.inns.push(newInn(i.bowl,i.bat,overs,wk,i.runs+1));m.cur++;return'break';
  }
  var x=m.inns[m.cur-1],y=i,so=m.cur>1;
  if(y.runs===x.runs){
    if(m.inns.length<8){m.inns.push(newInn(y.bat,y.bowl,1,2,0));m.cur++;return'super'}
    m.winner=Math.random()<0.5?m.a:m.b;m.text=TEAMS[m.winner].n+' won on a coin toss after three tied Super Overs';return'done';
  }
  m.winner=y.runs>x.runs?y.bat:x.bat;
  if(so)m.text=TEAMS[m.winner].n+' won the Super Over';
  else if(m.winner===y.bat){var wl=y.maxW-y.wk;m.text=TEAMS[m.winner].n+' won by '+wl+' wicket'+(wl===1?'':'s')+(y.maxB-y.balls?' ('+(y.maxB-y.balls)+' ball'+(y.maxB-y.balls===1?'':'s')+' left)':' off the last ball')}
  else{var rm=x.runs-y.runs;m.text=TEAMS[m.winner].n+' won by '+rm+' run'+(rm===1?'':'s')}
  return'done';
}
function slim(i){return{bat:i.bat,bowl:i.bowl,runs:i.runs,wk:i.wk,balls:i.balls,maxB:i.maxB,maxW:i.maxW,allout:i.wk>=i.maxW,bats:i.bats,bwl:i.bwl}}
function st(pid,t){return T.stats[pid]||(T.stats[pid]={t:t,m:0,inn:0,r:0,b:0,f:0,s:0,hs:0,no:0,bb:0,rc:0,w:0,bw:0,br:999})}
function finishMatch(m){
  var fx=fxById(m.fx),main=m.inns.slice(0,2);
  var best=null,bs=-1;
  main.forEach(function(i){
    for(var p in i.bats){var b=i.bats[p],s=st(p,i.bat);if(b.b>0||b.out!=='not out'){s.inn++;if(b.out==='not out')s.no++}s.r+=b.r;s.b+=b.b;s.f+=b.f;s.s+=b.s;if(b.r>s.hs)s.hs=b.r;
      var sc=b.r+(i.bat===m.winner?8:0);if(sc>bs){bs=sc;best=+p}}
    for(var q in i.bwl){var w=i.bwl[q],s2=st(q,i.bowl);s2.bb+=w.b;s2.rc+=w.r;s2.w+=w.w;if(w.w>s2.bw||(w.w===s2.bw&&w.r<s2.br)){s2.bw=w.w;s2.br=w.r}
      var sc2=w.w*22-w.r*0.5+(i.bowl===m.winner?8:0);if(sc2>bs){bs=sc2;best=+q}}
  });
  [m.a,m.b].forEach(function(t){T.lineups[t].bat.forEach(function(p){st(p,t).m++})});
  fx.done=true;
  fx.res={winner:m.winner,text:m.text,inns:main.map(slim),so:m.inns.slice(2).map(function(i){return{bat:i.bat,runs:i.runs,wk:i.wk}}),potm:best,toss:m.tossW>=0?TEAMS[m.tossW].c+' won the toss and chose to '+m.tossC:''};
  if(fx.a===T.me||fx.b===T.me){
    var tr=window._iplTrack;
    if(tr){var u=main[0].bat===T.me?main[0]:main[1],o=u===main[0]?main[1]:main[0];
      tr.cricketMatch({user_team:TEAMS[T.me].c,opponent_team:TEAMS[o.bat].c,user_score:u.runs,user_wickets:u.wk,user_balls:u.balls,opp_score:o.runs,opp_wickets:o.wk,opp_balls:o.balls,result:m.winner===T.me?'win':'loss'})}
  }
  T.live=null;advanceStage();save();
}
function simFixture(fx){
  var m=newMatch(fx);m.tossW=Math.random()<0.5?m.a:m.b;m.tossC=Math.random()<0.6?'bowl':'bat';
  var other=m.tossW===m.a?m.b:m.a;startInns(m,m.tossC==='bat'?m.tossW:other);
  var g=0;while(g++<20){var inn=m.inns[m.cur];simInn(inn);if(afterInnings(m)==='done'){finishMatch(m);return}}
}
function simLive(){var m=T.live,g=0;while(g++<20){var inn=m.inns[m.cur];simInn(inn);if(afterInnings(m)==='done'){var id=m.fx;finishMatch(m);view=id;return}}}

// ---------- season progress ----------
function nextFx(){for(var i=0;i<T.fx.length;i++)if(!T.fx[i].done)return T.fx[i];return null}
function isMine(fx){return fx.a===T.me||fx.b===T.me}
function stageFx(k){for(var i=0;i<T.fx.length;i++)if(T.fx[i].stage===k)return T.fx[i];return null}
function loser(fx){return fx.res.winner===fx.a?fx.b:fx.a}
function addFx(stage,a,b){T.fx.push({id:T.fx.length,a:a,b:b,stage:stage,label:STAGES[stage],done:false})}
function advanceStage(){
  if(nextFx())return;
  if(!stageFx('q1')){var s=table();addFx('q1',s[0].t,s[1].t);addFx('el',s[2].t,s[3].t);return}
  if(!stageFx('q2')){addFx('q2',loser(stageFx('q1')),stageFx('el').res.winner);return}
  if(!stageFx('final')){addFx('final',stageFx('q1').res.winner,stageFx('q2').res.winner);return}
  if(T.champ<0){T.champ=stageFx('final').res.winner;var tr=window._iplTrack;if(tr)tr.event('season_complete',{team:TEAMS[T.champ].c,meta:{user_team:TEAMS[T.me].c,user_won:T.champ===T.me,overs:T.ov}})}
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
  $('hcTitle').textContent=T?'IPL 2027 hand cricket season':'Hand cricket season';
  $('hcLead').textContent=T?TEAMS[T.me].n+' · '+T.ov+' overs a side · '+(T.legs===2?'home and away league':'single league')+', then playoffs':'Take your auction squad through a full IPL season.';
  $('hcNewMatch').classList.toggle('hide',!T);
  $('hcNewMatch').textContent=newConfirm?'Tap again to scrap this season':'New season';
  var h;
  if(!T)h=renderSetup();
  else if(T.live)h=renderLive(T.live);
  else if(view!==null)h=renderCard(fxById(view));
  else h=tabs()+(tab==='fixtures'?renderFixtures():tab==='table'?renderTable(true):tab==='stats'?renderStats():renderHome());
  $('hcContent').innerHTML=h;
}
function seg(g,opts){return '<div class="seg">'+opts.map(function(o){return '<button data-seg="'+g+'" data-v="'+o[0]+'" class="'+(setup[g]===o[0]?'on':'')+'">'+o[1]+'</button>'}).join('')+'</div>'}
function renderSetup(){
  return '<div class="panel tn-setup">'+
  '<h2>Overs per innings</h2>'+seg('ov',[[2,'2 overs'],[5,'5 overs'],[10,'10 overs']])+
  '<h2>League stage</h2>'+seg('legs',[[1,'Short: play every team once (9 games each, 45 matches)'],[2,'Full: home and away (18 games each, 90 matches)']])+
  '<h2>How it works</h2><ul class="tn-rules">'+
  '<li>Every team plays with the best XI it built in your auction. The top four go to Qualifier 1 and the Eliminator, then Qualifier 2 and the Final.</li>'+
  '<li>You play your own matches ball by ball. Other matches are simulated from the batters\' and bowlers\' ratings.</li>'+
  '<li>Each ball, pick a number from 1 to 6. Batting, you score your number unless the bowler picks the same one: then you are out. Bowling, try to match the batter\'s number.</li>'+
  '<li>Strong opponents read your habits, so picking the same favourite number again and again gets punished.</li>'+
  '<li>A bowler can bowl at most '+Math.max(1,Math.ceil(setup.ov/5))+' over'+(Math.ceil(setup.ov/5)>1?'s':'')+'. Tied matches go to a Super Over. Win = 2 points, net run rate breaks ties.</li></ul>'+
  '<button class="go" data-act="start">Start the season</button></div>';
}
function tabs(){return '<div class="tabs tn-tabs">'+[['home','Season'],['fixtures','Fixtures'],['table','Points table'],['stats','Caps and stats']].map(function(x){return '<button data-tab="'+x[0]+'" class="'+(tab===x[0]?'on':'')+'">'+x[1]+'</button>'}).join('')+'</div>'}
function fxLine(f){return '<span class="muted">'+esc(f.label)+'</span> '+chip(f.a)+' <span class="muted">vs</span> '+chip(f.b)}
function renderHome(){
  var h='',nf=nextFx();
  if(T.champ>=0){
    var mine=T.champ===T.me;
    h+='<div class="panel champ"><div class="cd">'+(mine?'Champions!':'Season over')+'</div><p>'+chip(T.champ,1)+' <b>'+esc(TEAMS[T.champ].n)+'</b> won the IPL 2027 hand cricket title. '+esc(stageFx('final').res.text)+'.</p>'+(mine?'':'<p class="muted">'+esc(TEAMS[T.me].n)+' '+myFinish()+'.</p>')+'<button data-card="'+stageFx('final').id+'">Final scorecard</button></div>';
  }else if(nf){
    var mine2=isMine(nf),out=eliminated(),before=0;
    if(!mine2&&!out){for(var i=nf.id;i<T.fx.length&&!isMine(T.fx[i]);i++)before++}
    h+='<div class="panel nextcard"><div><div class="muted">Next: '+esc(nf.label)+(nf.stage!=='league'?' · playoffs':'')+'</div><div class="vsrow">'+chip(nf.a,1)+'<span class="vs">vs</span>'+chip(nf.b,1)+'</div>'+
      (mine2?'<div>'+esc(TEAMS[nf.a].n)+' vs '+esc(TEAMS[nf.b].n)+'. This is your match.</div>':out?'<div class="muted">'+esc(TEAMS[T.me].n)+' are out. Watch the rest play out.</div>':'<div class="muted">Your next match is '+before+' match'+(before===1?'':'es')+' away.</div>')+'</div>'+
      '<div class="nbtns">'+(mine2?'<button class="go" data-act="play" data-fx="'+nf.id+'">Play match</button><button data-act="sim" data-fx="'+nf.id+'">Simulate my match</button>':
      '<button class="go2" data-act="simnext">Simulate this match</button>'+(out?'<button data-act="simall">Simulate rest of season</button>':'<button class="go" data-act="simto">Skip to my next match</button>'))+'</div></div>';
  }
  if(T.topup&&T.topup[T.me])h+='<p class="panel tn-note">Your auction squad was short of an XI, so '+T.topup[T.me]+' replacement player'+(T.topup[T.me]===1?' was':'s were')+' signed from the unsold pool, as in the IPL.</p>';
  var done=T.fx.filter(function(f){return f.done}).slice(-6).reverse();
  h+='<div class="tn-grid"><div class="panel"><h2>Points table</h2>'+renderTable(false)+'</div><div class="panel"><h2>Latest results</h2>'+
    (done.length?'<ul class="tn-res">'+done.map(function(f){return '<li><button data-card="'+f.id+'" class="linkish">'+fxLine(f)+'<br><span'+(isMine(f)?' class="'+(f.res.winner===T.me?'win':'loss')+'"':'')+'>'+esc(f.res.text)+'</span></button></li>'}).join('')+'</ul>':'<p class="muted">No matches played yet.</p>')+
    leaders()+'</div></div>';
  h+='<div class="panel" style="margin-top:16px"><h2>Your XI</h2><ol class="tn-xi">'+T.lineups[T.me].bat.map(function(p){var q=pl(p);return '<li>'+esc(q.n)+' <span class="muted">'+(API.RN[q.r]||q.r)+(q.os?', overseas':'')+' · '+q.x+'</span></li>'}).join('')+'</ol><p class="muted" style="font-size:14px">Batting order runs keepers and batters first. Bowlers: '+T.lineups[T.me].bowl.map(short).map(esc).join(', ')+'.</p></div>';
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
    (r.potm!=null?'<p>Player of the match: <b>'+esc(pl(r.potm).n)+'</b></p>':'')+'</div>';
  r.inns.forEach(function(i){
    var order=T.lineups[i.bat].bat.filter(function(p){return i.bats[p]});
    var dnb=T.lineups[i.bat].bat.filter(function(p){return!i.bats[p]});
    h+='<div class="panel" style="margin-top:14px"><h3>'+scoreLine(i)+'</h3><div class="scroll"><table><thead><tr><th>Batter</th><th></th><th class="n">R</th><th class="n">B</th><th class="n">4s</th><th class="n">6s</th><th class="n">SR</th></tr></thead><tbody>'+
      order.map(function(p){var b=i.bats[p];return '<tr><td>'+esc(pl(p).n)+'</td><td class="muted">'+esc(b.out)+'</td><td class="n"><b>'+b.r+'</b></td><td class="n">'+b.b+'</td><td class="n">'+b.f+'</td><td class="n">'+b.s+'</td><td class="n">'+(b.b?(b.r/b.b*100).toFixed(0):'-')+'</td></tr>'}).join('')+
      '</tbody></table></div>'+(dnb.length?'<p class="muted" style="font-size:14px;margin:6px 0">Did not bat: '+dnb.map(short).map(esc).join(', ')+'</p>':'')+
      '<div class="scroll"><table><thead><tr><th>Bowler</th><th class="n">O</th><th class="n">R</th><th class="n">W</th><th class="n">Econ</th></tr></thead><tbody>'+
      Object.keys(i.bwl).map(function(p){var w=i.bwl[p];return '<tr><td>'+esc(pl(+p).n)+'</td><td class="n">'+ovs(w.b)+'</td><td class="n">'+w.r+'</td><td class="n"><b>'+w.w+'</b></td><td class="n">'+(w.r/(w.b/6)).toFixed(1)+'</td></tr>'}).join('')+'</tbody></table></div></div>';
  });
  return h+'<div style="margin-top:14px"><button class="go" data-act="back">Back to the season</button></div>';
}
function ballChip(b){return b==='W'?'<span class="ball w">W</span>':b===6?'<span class="ball b6">6</span>':b===4?'<span class="ball b4">4</span>':'<span class="ball r">'+b+'</span>'}
function renderLive(m){
  var f=fxById(m.fx),h='<div class="panel lv"><div class="muted">'+esc(f.label)+(f.stage!=='league'?' · playoffs':'')+'</div><div class="vsrow">'+chip(m.a,1)+'<span class="vs">vs</span>'+chip(m.b,1)+'</div>';
  if(m.phase==='toss'){
    return h+'<p>Call the toss.</p><div class="nbtns"><button class="go" data-act="toss" data-v="Heads">Heads</button><button class="go" data-act="toss" data-v="Tails">Tails</button></div></div>';
  }
  if(m.phase==='choose'){
    return h+'<p>'+esc(m.msg)+' What will you do?</p><div class="nbtns"><button class="go" data-act="choose" data-v="bat">Bat first</button><button class="go2" data-act="choose" data-v="bowl">Bowl first</button></div></div>';
  }
  if(m.phase==='info'||m.phase==='break'){
    var nxt=m.inns[m.cur];
    return h+'<p class="lv-banner">'+esc(m.msg)+'</p>'+(m.cur>0?'<p>'+m.inns.slice(0,m.cur).map(function(i){return scoreLine(i)}).join(' &nbsp; ')+'</p>':'')+
      '<p>'+(nxt.target?esc(TEAMS[nxt.bat].n)+' need '+nxt.target+' to win from '+nxt.maxB+' balls.':esc(TEAMS[nxt.bat].n)+' bat first.')+' '+(nxt.bat===T.me?'You are batting.':'You are bowling.')+'</p>'+
      '<div class="nbtns"><button class="go" data-act="cont">Continue</button><button data-act="simlive">Simulate the rest</button></div></div>';
  }
  var inn=m.inns[m.cur],me=inn.bat===T.me,so=m.cur>1;
  h+=(so?'<div class="lv-so">Super Over</div>':'')+'<div class="lv-score">'+scoreLine(inn,1)+'</div>';
  if(inn.target){var need=inn.target-inn.runs,left=inn.maxB-inn.balls;h+='<div class="lv-need">Need <b>'+need+'</b> from <b>'+left+'</b> ball'+(left===1?'':'s')+(left?' · required rate '+(need/(left/6)).toFixed(2):'')+'</div>'}
  else if(m.cur===0)h+='<div class="lv-need muted">First innings</div>';
  if(inn.bowler<0&&me)inn.bowler=aiBowler(inn);
  if(inn.bowler<0){
    var e=eligible(inn);
    h+='<h3 style="margin-top:14px">Pick your bowler for over '+(Math.floor(inn.balls/6)+1)+'</h3><div class="bw-pick">'+e.map(function(p){var w=inn.bwl[p];var q=pl(p);return '<button data-bowler="'+p+'"><b>'+esc(q.n)+'</b><span class="muted">'+(API.RN[q.r]||q.r)+' · '+q.x+(w?' · '+ovs(w.b)+'-'+w.r+'-'+w.w:'')+'</span></button>'}).join('')+'</div>';
  }else{
    var s=striker(inn),n=nonStriker(inn),bs=batRec(inn,s),bn=batRec(inn,n),bw=bowlRec(inn,inn.bowler);
    h+='<div class="lv-players"><div><b>'+esc(pl(s).n)+'*</b> '+bs.r+' ('+bs.b+')<br><span class="muted">'+esc(pl(n).n)+' '+bn.r+' ('+bn.b+')</span></div><div class="lv-bowl"><span class="muted">Bowling</span><br><b>'+esc(pl(inn.bowler).n)+'</b> '+ovs(bw.b)+'-'+bw.r+'-'+bw.w+'</div></div>';
    var ov=inn.over.length?inn.over:inn.prev;
    h+='<div class="hc-overs">'+(inn.over.length?'<span class="muted" style="margin-right:6px">This over</span>':ov.length?'<span class="muted" style="margin-right:6px">Last over</span>':'')+ov.map(ballChip).join('')+'</div>';
    if(m.msg)h+='<div class="lv-banner '+(m.msgc||'')+'">'+m.msg+'</div>';
    h+='<p class="lv-ask">'+(me?'You are batting. Pick your shot: you score that many unless '+esc(short(inn.bowler))+' picks the same number.':'You are bowling. Pick your delivery: match '+esc(short(s))+'\'s number to take the wicket.')+'</p>';
    h+='<div class="hc-nums">'+[1,2,3,4,5,6].map(function(k){return '<button data-num="'+k+'">'+k+'</button>'}).join('')+'</div>';
  }
  h+='<div class="nbtns"><button data-act="simlive">Simulate the rest of this match</button></div>';
  if(m.log.length)h+='<div class="hc-commentary">'+m.log.slice(0,30).map(function(l){return '<div>'+l+'</div>'}).join('')+'</div>';
  return h+'</div>';
}

// ---------- user actions ----------
function playNum(k){
  var m=T.live,inn=m.inns[m.cur];if(inn.bowler<0)return;
  var me=inn.bat===T.me,bp,wp;
  if(me){bp=k;wp=aiBowlPick(inn);remember('bat',k)}else{wp=k;bp=aiBatPick(inn);remember('bowl',k)}
  var r=ball(inn,bp,wp),bn=esc(short(r.bat)),wn=esc(short(r.bowler));
  var picks=me?'You '+bp+' · '+wn+' '+wp:bn+' '+bp+' · You '+wp;
  var what=r.out?'<b>OUT!</b> '+bn+' b '+wn:r.runs===6?'<b>SIX!</b>':r.runs===4?'<b>FOUR!</b>':r.runs+' run'+(r.runs===1?'':'s');
  m.msg=picks+' → '+what;m.msgc=r.out?(me?'bad':'good'):(r.runs>=4?(me?'good':'bad'):'');
  m.log.unshift(r.ball+' '+wn+' to '+bn+': '+picks+' → '+what);
  if(innOver(inn)){
    var res=afterInnings(m);
    if(res==='done'){var id=m.fx;finishMatch(m);view=id;render();return}
    var x=m.inns[m.cur-1];
    m.msg=res==='super'?'Scores level! It goes to a Super Over: one over, two wickets.':'End of innings: '+TEAMS[x.bat].n+' '+x.runs+'/'+x.wk+' ('+ovs(x.balls)+' ov).';
    if(m.cur>1&&res==='break')m.msg='Super Over: '+TEAMS[x.bat].c+' made '+x.runs+'/'+x.wk+'.';
    m.phase='break';
  }
  save();render();
}
$('hcContent').addEventListener('click',function(e){
  var b=e.target.closest('button');if(!b)return;
  if(b.dataset.seg){setup[b.dataset.seg]=+b.dataset.v;render();return}
  if(b.dataset.tab){tab=b.dataset.tab;view=null;render();return}
  if(b.dataset.card){view=+b.dataset.card;render();window.scrollTo(0,0);return}
  if(b.dataset.num){playNum(+b.dataset.num);return}
  if(b.dataset.bowler){var inn=T.live.inns[T.live.cur];inn.bowler=+b.dataset.bowler;T.live.msg=null;save();render();return}
  var a=b.dataset.act,m=T&&T.live;
  if(a==='start'){newSeason();render()}
  else if(a==='play'){var f=fxById(+b.dataset.fx);T.live=newMatch(f);save();render()}
  else if(a==='sim'){simFixture(fxById(+b.dataset.fx));view=+b.dataset.fx;render()}
  else if(a==='simnext'){var f2=nextFx();if(f2&&!isMine(f2))simFixture(f2);else if(f2&&eliminated())simFixture(f2);render()}
  else if(a==='simto'){simUntilMine();render()}
  else if(a==='simall'){var g=0,f3;while(g++<300&&(f3=nextFx()))simFixture(f3);render()}
  else if(a==='toss'){
    var coin=Math.random()<0.5?'Heads':'Tails',opp=m.a===T.me?m.b:m.a;
    if(coin===b.dataset.v){m.tossW=T.me;m.msg='It\'s '+coin+'. You won the toss.';m.phase='choose'}
    else{m.tossW=opp;m.tossC=Math.random()<0.6?'bowl':'bat';startInns(m,m.tossC==='bat'?opp:T.me);m.msg='It\'s '+coin+'. '+TEAMS[opp].n+' won the toss and chose to '+m.tossC+'.';m.phase='info'}
    save();render();
  }
  else if(a==='choose'){var opp2=m.a===T.me?m.b:m.a;m.tossC=b.dataset.v;startInns(m,m.tossC==='bat'?T.me:opp2);m.msg='You chose to '+m.tossC+' first.';m.phase='info';save();render()}
  else if(a==='cont'){m.phase='play';m.msg=null;save();render()}
  else if(a==='simlive'){simLive();render()}
  else if(a==='back'){view=null;render()}
});
function open(){
  var S=API.getState();if(!S||!S.done)return;
  T=load();if(T&&(T.v!==1||T.sig!==sig(S)))T=null;
  tab='home';view=null;newConfirm=false;
  $('res').classList.add('hide');$('hc').classList.remove('hide');
  $('hcBackRes').classList.remove('hide');$('hcBackMenu').classList.remove('hide');
  render();window.scrollTo(0,0);
}
$('cricketBtn').textContent='Play the hand cricket season';
$('cricketBtn').addEventListener('click',open);
$('hcBackRes').addEventListener('click',function(){$('hc').classList.add('hide');$('res').classList.remove('hide')});
$('hcNewMatch').addEventListener('click',function(){
  if(!newConfirm){newConfirm=true;render();setTimeout(function(){newConfirm=false;if(!$('hc').classList.contains('hide'))render()},3000);return}
  newConfirm=false;T=null;try{localStorage.removeItem(KEY)}catch(e){}render();
});
$('hcBackMenu').addEventListener('click',function(){
  API.reset();$('hc').classList.add('hide');$('pick').classList.remove('hide');
  var gm=$('gameMode');gm.value='official';gm.dispatchEvent(new Event('change'));
  $('newBtn').click();
});
})();
