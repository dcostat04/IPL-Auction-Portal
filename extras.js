// extras.js — mode selection, retention mode, hand cricket
// Runs AFTER the main script block, so all auction globals (TEAMS, P, S, etc.) exist on window via the block scope.
// We access them through window._auctionAPI which the main script exposes.

(function(){
var API; // set when main script calls window._extrasReady(api)
var gameMode='official';
var FULL_PURSE=12000;
var RETENTION_COSTS=[1800,1400,1100,800,600];
var retSelections={};

var $=function(id){return document.getElementById(id)};

// MODE DESCRIPTIONS
var MODE_DESC={
  official:'The official 2027 mini auction: 184 players retained, 66 slots and ₹297.95 Cr to spend across 10 teams.',
  fresh:'All players enter the auction pool. Every franchise starts with the full ₹120 Cr purse and an empty squad. Pure bidding war.',
  retain:'Each team retains up to 5 players. Retention costs: ₹18 Cr, ₹14 Cr, ₹11 Cr, ₹8 Cr, ₹6 Cr. Remaining purse goes to the auction.'
};

// Mode dropdown change
$('gameMode').addEventListener('change',function(){
  gameMode=this.value;
  window._gameMode=gameMode;
  $('modeDesc').textContent=MODE_DESC[gameMode]||'';
  if(API)API.setMode(gameMode);
});

// Wait for main script to register
window._extrasReady=function(api){
  API=api;
  API.setMode(gameMode);
  API.onResults(showCricketBtn);
};

function showCricketBtn(){
  // cricket button is already in results HTML
}

// --- RETENTION PICKER ---
window._showRetPick=function(){
  var team=API.getTeam();
  var TEAMS=API.TEAMS;
  var P=API.P;
  retSelections={};
  $('retH').textContent='Retain players for '+TEAMS[team].n;
  $('retLead').textContent='Pick up to 5 players. Costs: ₹18 Cr (1st), ₹14 Cr (2nd), ₹11 Cr (3rd), ₹8 Cr (4th), ₹6 Cr (5th). Remaining purse goes to auction.';
  renderRetGrid(team);
  $('retPick').classList.remove('hide');
  $('pick').classList.add('hide');
};

function renderRetGrid(team){
  var P=API.P;
  var players=P.filter(function(p){return p.ret && p.t===team});
  players.sort(function(a,b){return b.x-a.x});
  var html='';
  for(var i=0;i<players.length;i++){
    var p=players[i];
    var sel=retSelections[p.i]?'sel':'';
    html+='<button class="ret-player '+sel+'" data-pi="'+p.i+'"><span class="rp-name">'+p.n+'</span><span class="rp-role">'+(API.SK[p.k]||p.r)+' · '+(p.ae?'~':'')+p.age+'y'+(p.os?' · '+p.c:'')+'</span><span class="rp-rating">'+p.x+'</span></button>';
  }
  $('retGrid').innerHTML=html;
  var count=Object.keys(retSelections).length;
  $('retCount').textContent=count+' / 5';
  var cost=0;for(var j=0;j<count;j++)cost+=RETENTION_COSTS[j];
  $('retConfirm').textContent='Confirm (cost: ₹'+(cost/100)+' Cr, purse: ₹'+((FULL_PURSE-cost)/100)+' Cr)';
}

$('retGrid').addEventListener('click',function(e){
  var btn=e.target.closest('[data-pi]');
  if(!btn)return;
  var pi=+btn.getAttribute('data-pi');
  if(retSelections[pi]){
    delete retSelections[pi];
  }else{
    if(Object.keys(retSelections).length>=5)return;
    retSelections[pi]=true;
  }
  renderRetGrid(API.getTeam());
});

$('retConfirm').addEventListener('click',function(){
  var selected=Object.keys(retSelections).map(Number);
  // Track retentions
  var T=window._iplTrack;
  if(T){
    var team=API.getTeam();var TEAMS=API.TEAMS;var P=API.P;
    selected.forEach(function(pi,idx){
      var p=P[pi];
      T.retention({team_code:TEAMS[team].c,player_name:p.n,player_role:p.r,player_rating:p.x,retention_slot:idx+1,retention_cost:RETENTION_COSTS[idx],is_user_pick:true});
    });
  }
  API.startRetainGame(selected,RETENTION_COSTS,FULL_PURSE);
  $('retPick').classList.add('hide');
});

$('retBack').addEventListener('click',function(){
  $('retPick').classList.add('hide');
  $('pick').classList.remove('hide');
});

// --- PLAYER LIST ---
window._showPlayerList=function(){
  if(!API)return;
  var S=API.getState();if(!S)return;
  var P=API.P;
  // populate set filter
  var sets={};
  S.order.slice(S.lot).forEach(function(i){var s=S.setOf[i];if(!sets[s])sets[s]=true});
  var sf=$('plSetFilter');
  sf.innerHTML='<option value="">All sets</option>';
  Object.keys(sets).forEach(function(s){sf.innerHTML+='<option value="'+API.esc(s)+'">'+API.esc(s)+'</option>'});
  window._renderPlayerList();
  $('plModal').classList.remove('hide');
};

window._renderPlayerList=function(){
  if(!API)return;
  var S=API.getState();if(!S)return;
  var P=API.P;var TEAMS=API.TEAMS;
  var roleFilter=$('plFilter').value;
  var setFilter=$('plSetFilter').value;
  var osOnly=$('plOsOnly').checked;
  var FORM=API.FORM;var SK=API.SK;

  var upcoming=S.order.slice(S.lot).map(function(i){return P[i]});
  if(roleFilter)upcoming=upcoming.filter(function(p){return p.r===roleFilter});
  if(setFilter)upcoming=upcoming.filter(function(p){return S.setOf[p.i]===setFilter});
  if(osOnly)upcoming=upcoming.filter(function(p){return p.os});

  var tbody=$('plTable').querySelector('tbody');
  if(!upcoming.length){tbody.innerHTML='<tr><td colspan="10" class="muted">No players match the filter</td></tr>';return}

  var formColors=['','#ff5a3c','#ffc23d','#9fb3aa','#39c07a','#39c07a'];
  tbody.innerHTML=upcoming.map(function(p){
    // which teams need this player type
    var needing=[];
    for(var t=0;t<TEAMS.length;t++){
      var bn=API.bestNeed(t,p);
      if(bn.key&&API.canBid(t,p.b))needing.push(TEAMS[t].c);
    }
    var est=p.fp<p.b?'Likely unsold':API.fmt(Math.round(p.fp*0.7/5)*5)+' – '+API.fmt(Math.round(p.fp*1.3/5)*5);
    return '<tr><td><b>'+API.esc(p.n)+'</b></td>'+
      '<td>'+(SK[p.k]||API.RN[p.r]||p.r)+'</td>'+
      '<td>'+(p.os?p.c:'IND')+'</td>'+
      '<td class="n">'+p.x+'</td>'+
      '<td class="n">'+API.fmt(p.b)+'</td>'+
      '<td class="n">'+(p.age||'—')+'</td>'+
      '<td class="nw"><span class="form-bar"><b style="width:'+(p.f||3)/5*100+'%;background:'+(formColors[p.f||3]||'#9fb3aa')+'"></b></span> '+(FORM[p.f]||'Steady')+'</td>'+
      '<td class="n">'+est+'</td>'+
      '<td style="font-size:12px">'+(S.setOf[p.i]||'')+'</td>'+
      '<td style="font-size:12px">'+(needing.length?needing.join(', '):'<span class="muted">—</span>')+'</td></tr>';
  }).join('');
  $('plTitle').textContent='Upcoming players ('+upcoming.length+')';
};

// --- ACCELERATED ROUND PICKER ---
var accSelections={};

window._showAccPick=function(unsoldIds){
  if(!API)return;
  var P=API.P;var TEAMS=API.TEAMS;var S=API.getState();
  accSelections={};
  var players=unsoldIds.map(function(i){return P[i]}).sort(function(a,b){return b.x-a.x});
  var html='';
  for(var i=0;i<players.length;i++){
    var p=players[i];
    html+='<button class="ret-player" data-ai="'+p.i+'">'+
      '<span class="rp-name">'+p.n+'</span>'+
      '<span class="rp-role">'+(API.SK[p.k]||p.r)+(p.os?' (OS)':'')+'</span>'+
      '<span class="rp-rating">'+p.x+'</span></button>';
  }
  $('accGrid').innerHTML=html;
  $('accCount').textContent='0';
  $('accLead').textContent=players.length+' players went unsold. Pick the ones you want to target — they\'ll appear first in the accelerated round. AI teams also pick their targets based on squad needs.';

  // Show picker, hide room
  $('room').classList.add('hide');
  $('accPick').classList.remove('hide');
};

$('accGrid').addEventListener('click',function(e){
  var btn=e.target.closest('[data-ai]');
  if(!btn)return;
  var pi=+btn.getAttribute('data-ai');
  if(accSelections[pi]){
    delete accSelections[pi];
    btn.classList.remove('sel');
  }else{
    accSelections[pi]=true;
    btn.classList.add('sel');
  }
  $('accCount').textContent=Object.keys(accSelections).length;
});

$('accStart').addEventListener('click',function(){
  if(!API)return;
  var S=API.getState();if(!S)return;
  var P=API.P;var TEAMS=API.TEAMS;
  var unsold=S.unsold.slice();

  // User's selections go first
  var userPicks=Object.keys(accSelections).map(Number);

  // AI teams pick their targets (top need matches from unsold)
  var aiPicks={};
  for(var t=0;t<TEAMS.length;t++){
    if(t===S.team)continue;
    var targets=unsold.map(function(i){return{i:i,bn:API.bestNeed(t,P[i])}})
      .filter(function(x){return x.bn.key})
      .sort(function(a,b){return b.bn.m-a.bn.m})
      .slice(0,3);
    targets.forEach(function(x){aiPicks[x.i]=(aiPicks[x.i]||0)+1});
  }

  // Order: user picks first, then AI-popular picks, then rest
  var ordered=[];
  var used={};
  // user picks
  userPicks.forEach(function(i){if(!used[i]){ordered.push(i);used[i]=true}});
  // AI popular (sorted by demand)
  var aiSorted=Object.entries(aiPicks).sort(function(a,b){return b[1]-a[1]});
  aiSorted.forEach(function(pair){var i=+pair[0];if(!used[i]){ordered.push(i);used[i]=true}});
  // rest
  unsold.forEach(function(i){if(!used[i]){ordered.push(i);used[i]=true}});

  $('accPick').classList.add('hide');
  $('room').classList.remove('hide');
  window._resumeAcc(ordered);
});

// main script runs first, so connect to its API now
if(window._auctionAPI)window._extrasReady(window._auctionAPI);
gameMode=$('gameMode').value;window._gameMode=gameMode;

})();
