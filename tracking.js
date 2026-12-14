// tracking.js — anonymous analytics for IPL Auction Portal
// Sends events to Supabase. No personal data collected.
(function(){
var SUPA_URL='https://avvqtcekupunqrbzbpcd.supabase.co';
var SUPA_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF2dnF0Y2VrdXB1bnFyYnpicGNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODEyMzk3MTMsImV4cCI6MjA5NjgxNTcxM30.8V5fkC6X-FQt7aD8Aw__98x4OnWhwPLG-mLd6jpLE1k';
var sessionId=null;
var q=[];

function post(table,data){
  return fetch(SUPA_URL+'/rest/v1/'+table,{
    method:'POST',
    headers:{'Content-Type':'application/json','apikey':SUPA_KEY,'Authorization':'Bearer '+SUPA_KEY,'Prefer':'return=minimal'},
    body:JSON.stringify(data)
  }).then(function(r){return r.ok}).catch(function(){return false});
}

// The browser makes the session id itself: the site can only write to the tables, never read them back.
function uuid(){
  try{if(crypto.randomUUID)return crypto.randomUUID()}catch(e){}
  var b=new Uint8Array(16);try{crypto.getRandomValues(b)}catch(e){for(var i=0;i<16;i++)b[i]=Math.floor(Math.random()*256)}
  b[6]=b[6]&15|64;b[8]=b[8]&63|128;
  var h=Array.prototype.map.call(b,function(x){return(x<16?'0':'')+x.toString(16)}).join('');
  return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);
}
function initSession(mode,teamCode,teamName,clockSpeed){
  var lang='';try{lang=navigator.language||''}catch(e){}
  var id=uuid();
  return post('ipl_sessions',{
    id:id,
    mode:mode||'official',
    team_code:teamCode||null,
    team_name:teamName||null,
    clock_speed:clockSpeed||6,
    user_agent:(navigator.userAgent||'').slice(0,200),
    screen_w:screen.width||0,
    screen_h:screen.height||0,
    referrer:(document.referrer||'').slice(0,500),
    country:lang.split('-')[1]||lang||null
  }).then(function(ok){
    if(ok){
      sessionId=id;
      q.forEach(function(fn){fn()});
      q=[];
    }
  });
}

function trackEvent(event,data){
  if(!sessionId){q.push(function(){trackEvent(event,data)});return}
  post('ipl_events',{
    session_id:sessionId,
    event:event,
    player_name:data.player||null,
    player_role:data.role||null,
    player_overseas:data.overseas||false,
    price:data.price||null,
    team_code:data.team||null,
    meta:data.meta||{}
  });
}

function trackAuctionResults(results){
  if(!sessionId){q.push(function(){trackAuctionResults(results)});return}
  results.forEach(function(r){
    post('ipl_auction_results',{
      session_id:sessionId,
      team_code:r.team_code,
      xi_rating:r.xi_rating,
      squad_count:r.squad_count,
      overseas_count:r.overseas_count,
      purse_spent:r.purse_spent,
      purse_remaining:r.purse_remaining,
      top_buy_name:r.top_buy_name,
      top_buy_price:r.top_buy_price,
      is_user_team:r.is_user_team
    });
  });
}

function trackCricketMatch(data){
  if(!sessionId){q.push(function(){trackCricketMatch(data)});return}
  post('ipl_cricket_matches',{
    session_id:sessionId,
    user_team:data.user_team,
    opponent_team:data.opponent_team,
    user_score:data.user_score,
    user_wickets:data.user_wickets,
    user_balls:data.user_balls,
    opp_score:data.opp_score,
    opp_wickets:data.opp_wickets,
    opp_balls:data.opp_balls,
    result:data.result
  });
}

function trackRetention(data){
  if(!sessionId){q.push(function(){trackRetention(data)});return}
  post('ipl_retentions',{
    session_id:sessionId,
    team_code:data.team_code,
    player_name:data.player_name,
    player_role:data.player_role,
    player_rating:data.player_rating,
    retention_slot:data.retention_slot,
    retention_cost:data.retention_cost,
    is_user_pick:data.is_user_pick||false
  });
}

window._iplTrack={
  initSession:initSession,
  event:trackEvent,
  auctionResults:trackAuctionResults,
  cricketMatch:trackCricketMatch,
  retention:trackRetention
};
})();
