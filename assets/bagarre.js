/* LA BAGARRE : données de LA ROUTE et rendu des pages. Aucune dépendance. */
(function(){
"use strict";
var C=window.BAGARRE_CFG||{}, H=document.documentElement, RACINE=H.getAttribute('data-racine')||'./';
var B=window.BAGARRE={PLACES:24, JOUR_J:new Date(2027,4,20)};
/* le barème, recopié ici par build_site.py pour les libellés ; les points eux-mêmes sont calculés par la base */
B.BAREME=/*BAREME*/{"blitz":{"P":3,"P1":6,"P2":5,"P3":4},"ronde":{"V":3,"N":2,"D":1,"F":0},"showmatch":{"V":3,"N":2,"D":1,"F":0}}/*FIN*/;
B.LIB={P:'présent',P1:'présent, 1er',P2:'présent, 2e',P3:'présent, 3e',V:'victoire',N:'nulle',D:'défaite',F:'forfait'};
function entetes(){return {apikey:C.cle,Authorization:'Bearer '+C.cle}}
/* une base muette plus de huit secondes : on abandonne et on passe à la copie de secours */
function tirer(u,o){var ac=window.AbortController?new AbortController():null,t=null;
  if(ac){o.signal=ac.signal;t=setTimeout(function(){ac.abort()},8000)}
  return fetch(u,o).then(function(r){if(t)clearTimeout(t);return r},function(e){if(t)clearTimeout(t);throw e})}
var PAGE=1000; /* la base ne rend jamais plus de 1000 lignes à la fois : on lit page par page */
function rest(t,q,dep,acc){dep=dep||0;acc=acc||[];
  return tirer(C.url+'/rest/v1/'+t+'?'+q+'&limit='+PAGE+'&offset='+dep,{headers:entetes(),cache:'no-store'}).then(function(r){
    if(!r.ok)throw new Error('lecture '+r.status);return r.json()}).then(function(x){
    acc=acc.concat(x);return x.length<PAGE?acc:rest(t,q,dep+PAGE,acc)})}
B.rpc=function(fn,args){var h=entetes();h['Content-Type']='application/json';
  return fetch(C.url+'/rest/v1/rpc/'+fn,{method:'POST',headers:h,body:JSON.stringify(args||{})}).then(function(r){
    return r.text().then(function(t){var j=null;try{j=t?JSON.parse(t):null}catch(e){}
      if(!r.ok)throw new Error((j&&j.message)||('Erreur '+r.status));return j})})};
B.branche=function(){return !!(C.url&&C.cle)};
function secours(){return fetch(RACINE+'data/route.json',{cache:'no-store'}).then(function(r){return r.json()})
  .then(function(d){d.direct=false;return d})}
B.charger=function(){
  if(!B.branche())return secours();
  return Promise.all([rest('joueurs','select=id,nom,capitaine,actif&order=nom,id'),rest('epreuves','select=*&order=ordre,id'),
    rest('points','select=joueur,epreuve,points,resultat&order=epreuve,joueur')]).then(function(x){return {joueurs:x[0],epreuves:x[1],points:x[2],direct:true}})
    .catch(function(){return secours()})};

B.fmt=function(v){v=Math.round(v*2)/2;var e=Math.floor(v);return v===e?String(e):(e+',5')};
B.fmtDemi=function(v){return v===0.5?'½':B.fmt(v)};
function cleNom(n){var m=n.match(/((?:[A-ZÀ-ÖØ-Þ'’-]+\s*)+)$/);return ((m?m[1]:n)+' '+n).toLowerCase()}
function parNom(a,b){return cleNom(a.nom).localeCompare(cleNom(b.nom),'fr')}
B.parNom=parNom;
function sansAccent(s){s=String(s).toLowerCase();return s.normalize?s.normalize('NFD').replace(/[\u0300-\u036f]/g,''):s}
var MOIS=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
var JOURS=['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
function dateDe(s){var p=String(s).split('-');return new Date(+p[0],+p[1]-1,+p[2])}
B.dateLongue=function(s){var d=dateDe(s);return JOURS[d.getDay()]+' '+d.getDate()+(d.getDate()===1?'er':'')+' '+MOIS[d.getMonth()]+' '+d.getFullYear()};
B.quand=function(e){return e.jour?B.dateLongue(e.jour):(e.quand||'Date à venir')};
function aujourdhui(){var n=new Date();return new Date(n.getFullYear(),n.getMonth(),n.getDate())}
B.passee=function(e){return !!e.cloturee||(!!e.jour&&dateDe(e.jour)<aujourdhui())};

B.classer=function(d){
  var ev={},J={},aBlitz=false,aShow=false,maj=null;
  d.epreuves.forEach(function(e){ev[e.id]=e});
  d.joueurs.forEach(function(j){if(j.actif)J[j.id]={id:j.id,nom:j.nom,cap:!!j.capitaine,blitz:0,tournoi:0,show:0,total:0,lignes:[]}});
  d.points.forEach(function(p){var j=J[p.joueur],e=ev[p.epreuve],v=+p.points;if(!j||!e||!(v>=0))return;
    if(e.type==='blitz'){j.blitz+=v;aBlitz=true}else if(e.type==='ronde'){j.tournoi+=v}
    else if(e.type==='showmatch'){j.show+=v;aShow=true}else return;
    j.total+=v;j.lignes.push({e:e,v:v,r:p.resultat});if(e.maj&&(!maj||e.maj>maj))maj=e.maj});
  var tous=Object.keys(J).map(function(k){return J[k]});
  tous.forEach(function(j){j.lignes.sort(function(a,b){return a.e.ordre-b.e.ordre})});
  var caps=tous.filter(function(j){return j.cap}).sort(parNom);
  var L=tous.filter(function(j){return !j.cap}).sort(function(a,b){return b.total-a.total||parNom(a,b)});
  L.forEach(function(j,i){j.rang=(i>0&&L[i-1].total===j.total)?L[i-1].rang:i+1});
  var cut={type:'aucun'};
  if(L.length>B.PLACES&&L[B.PLACES-1].total>0){
    var seuil=L[B.PLACES-1].total,dessus=0,groupe=0;
    L.forEach(function(j){if(j.total>seuil)dessus++;else if(j.total===seuil)groupe++});
    cut=(dessus+groupe===B.PLACES)?{type:'net',seuil:seuil}:{type:'zone',seuil:seuil,dessus:dessus,groupe:groupe,places:B.PLACES-dessus};
  }
  var faites=d.epreuves.filter(function(e){return e.cloturee&&e.type!=='jalon'}).sort(function(a,b){return b.ordre-a.ordre});
  return {caps:caps,L:L,cut:cut,aBlitz:aBlitz,aShow:aShow,maj:maj,derniere:faites[0]||null};
};

/* ---------- petits outils de rendu ---------- */
function el(t,c,x){var n=document.createElement(t);if(c)n.className=c;if(x!=null)n.textContent=x;return n}
function $(id){return document.getElementById(id)}
B.el=el;

function ligne(j,r,opt){
  var b=el('button','lg2'+(opt.cls?' '+opt.cls:''));b.type='button';b.setAttribute('aria-expanded','false');
  var rg=el('span','rg');
  if(opt.cap){var br=el('span','brassard','C');br.setAttribute('aria-label','Capitaine');rg.appendChild(br)}else rg.textContent=opt.rang;
  b.appendChild(rg);b.appendChild(el('span','nm',j.nom));
  b.appendChild(el('span','c',r.aBlitz?B.fmt(j.blitz):'–'));b.appendChild(el('span','c',B.fmt(j.tournoi)));
  if(r.aShow)b.appendChild(el('span','c',B.fmt(j.show)));
  b.appendChild(el('span','tt',B.fmt(j.total)));var ch=el('span','ch','›');ch.setAttribute('aria-hidden','true');b.appendChild(ch);
  var d=el('div','dtl');d.hidden=true;
  if(!j.lignes.length)d.appendChild(el('em',null,'Pas encore de point.'));
  j.lignes.forEach(function(l){var s=el('span',null,l.e.titre+(B.LIB[l.r]?' · '+B.LIB[l.r]:''));s.appendChild(el('b',null,B.fmt(l.v)));d.appendChild(s)});
  b.addEventListener('click',function(){var o=b.getAttribute('aria-expanded')==='true';b.setAttribute('aria-expanded',o?'false':'true');d.hidden=o});
  var f=document.createDocumentFragment();f.appendChild(b);f.appendChild(d);b._nom=sansAccent(j.nom);b._d=d;return f;
}
function pluriel(n,s,p){return n+' '+(n>1?p:s)}

function rendreRoute(d){
  var r=B.classer(d),hote=$('classement'),capsH=$('capitaines');if(!hote)return;
  hote.textContent='';hote.className='rt'+(r.aShow?' show':'');
  var etat=$('etat');
  if(etat){etat.textContent='';var p=el('span','pastille');etat.appendChild(p);
    etat.appendChild(document.createTextNode(r.derniere?('À jour après : '+r.derniere.titre+'.'):'Le classement démarre.'));
    if(!d.direct)etat.appendChild(document.createTextNode(' Copie de secours affichée.'))}
  var note=$('note-blitz');if(note)note.hidden=r.aBlitz;
  function col(long,court){var s=el('span');s.appendChild(el('span','lg-l',long));s.appendChild(el('span','lg-c',court));return s}
  function tete(){var h=el('div','rt-h');h.appendChild(el('span',null,'#'));h.appendChild(el('span',null,'Joueur'));
    h.appendChild(col('Blitz','B'));h.appendChild(col('Tournoi','T'));if(r.aShow)h.appendChild(col('Showmatch','S'));
    h.appendChild(el('span','tt','Total'));h.appendChild(el('span'));return h}
  if(!r.L.length){hote.appendChild(el('p','vide','Le classement arrive.'));}
  else{
    hote.appendChild(tete());
    if(r.aShow)hote.appendChild(el('p','rt-leg','B : blitz du mercredi · T : Tournoi Interne · S : LE SHOWMATCH'));
    var zone=null,coupe=false,c=r.cut;
    r.L.forEach(function(j,i){
      var dedans=c.type==='aucun'||j.total>c.seuil||(c.type==='net'&&j.total===c.seuil);
      var enZone=c.type==='zone'&&j.total===c.seuil;
      if(enZone&&!zone){zone=el('div','zone');var zh=el('div','zone-h');
        zh.appendChild(el('div','a','Ex æquo sur la ligne de cut · '+pluriel(c.groupe,'joueur','joueurs')+' à '+B.fmt(c.seuil)+' '+(c.seuil>=2?'points':'point')));
        zh.appendChild(el('div','b',c.groupe+' joueurs à égalité pour '+pluriel(c.places,'place','places')+'. Personne n’est écarté à ce stade : la règle de départage sera précisée, et la saison est encore longue.'));
        zone.appendChild(zh);hote.appendChild(zone)}
      if(!dedans&&!enZone&&!coupe&&c.type!=='aucun'){coupe=true;var s=el('div','scotch');s.appendChild(el('span',null,'LIGNE DE CUT · '+B.PLACES+' QUALIFIÉS'));hote.appendChild(s)}
      var f=ligne(j,r,{rang:enZone?'=':(j.total>0?String(j.rang):'–'),cls:(j.rang<=5&&j.total>0?'tete5':'')+((!dedans&&!enZone)?' hors':'')});
      (enZone?zone:hote).appendChild(f);
    });
  }
  if(capsH){capsH.textContent='';if(r.caps.length){capsH.appendChild(el('h3',null,'Les capitaines'));
    capsH.appendChild(el('p','note','Hors classement : leur place est acquise, leurs points sont affichés pour le sport.'));
    var bx=el('div','rt'+(r.aShow?' show':''));r.caps.forEach(function(j){bx.appendChild(ligne(j,r,{cap:true}))});capsH.appendChild(bx)}}
  var q=$('q');if(q&&!q._ok){q._ok=true;
    var rien=el('p','note','Aucun joueur à ce nom.');rien.id='q-vide';rien.hidden=true;hote.parentNode.insertBefore(rien,hote);
    q.addEventListener('input',function(){var mots=sansAccent(q.value).split(/\s+/).filter(Boolean),n=0;
      [].forEach.call(document.querySelectorAll('#classement .lg2,#capitaines .lg2'),function(b){
        var ok=mots.every(function(m){return b._nom.indexOf(m)>=0});if(ok)n++;
        b.hidden=!ok;if(!ok)b._d.hidden=true;else if(b.getAttribute('aria-expanded')==='true')b._d.hidden=false});
      $('classement').classList.toggle('filtre',mots.length>0);rien.hidden=n>0})}
}

function enCours(d){return d.epreuves.filter(function(e){return !B.passee(e)}).sort(function(a,b){return a.ordre-b.ordre})}
function compteARebours(){
  var j=$('cd-j'),bloc=$('cd');
  if(j){var n=Math.round((B.JOUR_J-aujourdhui())/864e5);
    if(n>0)j.textContent='J-'+n;else if(n===0){j.textContent='CE SOIR';var l=$('cd-l');if(l)l.textContent='c’est LA BAGARRE, au Connor’s !'}
    else if(bloc)bloc.hidden=true}
}
function rendreAccueil(d){
  var av=enCours(d),tete=av.filter(function(e){return e.type==='showmatch'||e.type==='jalon'})[0];
  var ronde=av.filter(function(e){return e.type==='ronde'})[0],blitz=av.filter(function(e){return e.type==='blitz'})[0];
  if(tete&&$('rdv-v')){$('rdv-v').textContent=tete.titre;var q=B.quand(tete);
    $('rdv-q').textContent=q.charAt(0).toUpperCase()+q.slice(1)+(tete.detail?'. '+tete.detail:'')}
  var s=$('rdv-s');if(s){s.textContent='';
    if(ronde){s.appendChild(el('b',null,'En cours : '));s.appendChild(document.createTextNode('Tournoi Interne, '+ronde.titre.toLowerCase()+'.'))}
    if(blitz){if(ronde)s.appendChild(el('br'));s.appendChild(el('b',null,'Blitz du mercredi : '));
      var qb=B.quand(blitz);s.appendChild(document.createTextNode(qb.charAt(0).toLowerCase()+qb.slice(1)+'.'))}
    s.hidden=!(ronde||blitz)}
  var r=B.classer(d),ol=$('top5');
  if(ol){ol.textContent='';var t=r.L.filter(function(x){return x.total>0}).slice(0,5);
    if(!t.length){var li0=el('li');li0.appendChild(el('span','n','Le classement arrive.'));ol.appendChild(li0)}
    t.forEach(function(x){var li=el('li');li.appendChild(el('span','r',String(x.rang)));li.appendChild(el('span','n',x.nom));
      li.appendChild(el('span','t',B.fmt(x.total)));ol.appendChild(li)});
    if(t.length===5){var bas=t[4].total,suite=r.L.filter(function(x){return x.total===bas}).length-t.filter(function(x){return x.total===bas}).length;
      if(suite>0){var lp=el('li','plus');lp.appendChild(el('span','n','et '+pluriel(suite,'autre','autres')+' à '+B.fmt(bas)+' '+(bas>=2?'points':'point')));ol.appendChild(lp)}}}
}

function rendreDates(d){
  var h=$('agenda');if(!h)return;h.textContent='';
  var rondeVue=false;
  d.epreuves.slice().sort(function(a,b){return a.ordre-b.ordre}).forEach(function(e){
    var passee=B.passee(e);
    if(e.type==='ronde'){if(passee||rondeVue)return;rondeVue=true}
    else if(e.type==='blitz'&&passee)return;
    var fin=e.type==='jalon'&&/BAGARRE/.test(e.titre);
    var x=el('div','ev'+(fin?' big':'')+(passee?' passe':''));
    x.appendChild(el('div','m',(e.type==='ronde'?'En cours':B.quand(e)).toUpperCase()));
    var c=el('div'),t=el('div','t',e.type==='ronde'?'Le Tournoi Interne, '+e.titre.toLowerCase():e.titre);
    if(passee)t.appendChild(el('span','etat','joué'));
    c.appendChild(t);if(e.detail)c.appendChild(el('div','d',e.detail));x.appendChild(c);h.appendChild(x);
  });
}

B.demarrer=function(){
  var page=document.body.getAttribute('data-page');
  if(page!=='accueil'&&page!=='route'&&page!=='dates')return;
  if(page==='accueil')compteARebours();
  B.charger().then(function(d){B.donnees=d;
    if(page==='accueil')rendreAccueil(d);else if(page==='route')rendreRoute(d);else rendreDates(d);
  }).catch(function(){var z=$('etat')||$('agenda')||$('top5');if(z)z.textContent='Les données ne se chargent pas pour le moment. Réessayez dans un instant.'});
};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',B.demarrer);else B.demarrer();
})();
