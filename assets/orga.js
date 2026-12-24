/* LA BAGARRE : espace orga, version « trois gestes ».
   Un écran = une question. Saisir un blitz, saisir une ronde, corriger un joueur. Le reste est rangé dans Réglages. */
(function(){
"use strict";
var B=window.BAGARRE,el=B.el,D=null,MDP='',CLE='bagarre_orga',W=null,ECRAN='accueil',FAIT=null,JOUEUR=null,EPREUVE=null;
function $(id){return document.getElementById(id)}
var JETON=(location.hash.match(/installer=([\w-]+)/)||[])[1]||'';
var EPOQUE=new Date(2026,8,1);
var MOIS=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
function z(v){return (v<10?'0':'')+v}
function iso(d){return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate())}
function dateDe(s){var p=String(s).split('-');return new Date(+p[0],+p[1]-1,+p[2])}
function ordreDe(jour,defaut){return jour?Math.round((dateDe(jour)-EPOQUE)/864e5):defaut}
function maj1(t){return t.charAt(0).toUpperCase()+t.slice(1)}
function sansAccent(s){s=String(s).toLowerCase().replace(/[’`]/g,"'");return s.normalize?s.normalize('NFD').replace(/[\u0300-\u036f]/g,''):s}
function pl(n,s,p){return n+' '+(n>1?p:s)}
function clair(x){var t=x&&x.message||String(x);
  if(/epreuves_blitz_jour/i.test(t))return 'Un blitz existe déjà à cette date. Revenez à l’accueil, puis rouvrez-le dans « Saisir un blitz ».';
  if(/duplicate|unique/i.test(t))return 'Ce nom existe déjà dans la liste.';
  if(/mot de passe orga refus/i.test(t))return 'Le mot de passe a changé. Rechargez la page, puis entrez le nouveau.';
  if(/Failed to fetch|NetworkError|Load failed/i.test(t))return 'La connexion ne passe pas. Vérifiez le réseau, puis recommencez.';
  return maj1(t)}
function ep(id){return D.epreuves.filter(function(e){return e.id===id})[0]}
function jo(id){return D.joueurs.filter(function(j){return j.id===id})[0]}
function actifs(){return D.joueurs.filter(function(j){return j.actif})}
function resDe(id){var m={};D.points.forEach(function(p){if(p.epreuve===id)m[p.joueur]=p.resultat||''});return m}
function recharger(){return B.charger().then(function(d){
  if(!d.direct)throw new Error('La base ne répond pas : rien ne peut être enregistré pour le moment.');
  D=d;D.epreuves.sort(function(a,b){return a.ordre-b.ordre});D.joueurs.sort(B.parNom);PERIME=false;return d})}
/* après une écriture réussie : on relit, et si la relecture échoue l'enregistrement reste acquis (on le dit) */
var PERIME=false;
function relire(v){return recharger().then(function(){return v},function(){PERIME=true;return v})}
function existe(v){var k=sansAccent(v).replace(/\s+/g,' ');return D.joueurs.filter(function(j){return sansAccent(j.nom).replace(/\s+/g,' ')===k})[0]}
function entree(inp,b){inp.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();b.click()}})}

/* ---------- les briques d'écran ---------- */
var app=null;
function vider(){app.textContent='';window.scrollTo(0,0)}
function entete(titre,sous,retour,etape){
  if(retour!==false){var r=el('button','o-ret','‹ Retour');r.type='button';r.addEventListener('click',function(){history.back()});app.appendChild(r)}
  if(etape)app.appendChild(el('p','o-i',etape));
  app.appendChild(el('h2','o-t',titre));if(sous)app.appendChild(el('p','o-s',sous))}
function gros(titre,sous,fn,cls){var b=el('button','o-gros'+(cls?' '+cls:''));b.type='button';
  var c=el('span','o-gc');c.appendChild(el('span','o-gt',titre));if(sous)c.appendChild(el('span','o-gs',sous));b.appendChild(c);
  var f=el('span','o-gf','›');f.setAttribute('aria-hidden','true');b.appendChild(f);b.addEventListener('click',fn);app.appendChild(b);return b}
function inter(t){app.appendChild(el('h3','o-i',t))}
function note(t,cls){var p=el('p','o-n'+(cls?' '+cls:''),t);app.appendChild(p);return p}
function pied(texte,libelle,fn,second){var p=el('div','o-pied'),g=el('div','o-pg');
  var t=el('span','o-pt',texte||'');g.appendChild(t);var b=el('button','btn',libelle);b.type='button';b.addEventListener('click',function(){fn(b)});g.appendChild(b);p.appendChild(g);
  if(second){var s=el('button','o-lien',second[0]);s.type='button';s.addEventListener('click',second[1]);p.appendChild(s)}
  var m=el('div','msg');m.id='o-msg';m.setAttribute('role','status');p.appendChild(m);app.appendChild(p);return {t:t,b:b}}
function dire(t,err){var m=$('o-msg');if(!m){m=el('div','msg');m.id='o-msg';m.setAttribute('role','status');app.appendChild(m)}
  m.textContent=t||'';m.className='msg'+(err?' err':'')}
function occupe(b,p){if(b)b.disabled=true;function fin(){if(b)b.disabled=false}return p.then(function(v){fin();return v},function(e){fin();throw e})}
function cherche(placeholder,fn){var w=el('div','o-q'),i=el('input');i.type='search';i.placeholder=placeholder;i.autocomplete='off';
  i.setAttribute('aria-label',placeholder);i.addEventListener('input',function(){fn(sansAccent(i.value).split(/\s+/).filter(Boolean))});w.appendChild(i);app.appendChild(w);return i}
function filtre(liste,mots){var n=0;[].forEach.call(liste.children,function(l){if(!l._nom)return;
  var ok=mots.every(function(m){return l._nom.indexOf(m)>=0});l.hidden=!ok;if(ok)n++});return n}
function nomDe(j){return j.nom+(j.pseudo?' '+j.pseudo:'')}
/* ajouter un joueur depuis un écran de saisie : un bouton en haut de la liste, et le même quand la recherche ne trouve personne */
function ajout(q,vide,fait){
  var ouvre=el('button','btn sec','+ Ajouter un joueur qui n’est pas dans la liste');ouvre.type='button';
  var w=el('div','o-bloc'),lab=el('label',null,'Son prénom et son nom (Prénom NOM)'),inp=el('input');inp.type='text';inp.id='o-neuf';lab.htmlFor='o-neuf';inp.placeholder='Prénom NOM';inp.autocomplete='off';
  var ok=el('button','btn','Ajouter ce joueur');ok.type='button';w.hidden=true;
  function montrer(){w.hidden=false;ouvre.hidden=true;if(q.value.trim()&&!inp.value)inp.value=q.value.trim();try{w.scrollIntoView({block:'center'})}catch(e){}inp.focus()}
  ouvre.addEventListener('click',montrer);
  var v2=el('button','o-lien','L’ajouter à la liste');v2.type='button';v2.addEventListener('click',montrer);vide.appendChild(v2);
  entree(inp,ok);ok.addEventListener('click',function(){var v=inp.value.trim().replace(/\s+/g,' ');if(v.length<3){dire('Écrivez le prénom et le nom.',true);return}
    var x=existe(v);if(x&&x.actif){fait(x.id,x.nom+' est déjà dans la liste.');return}
    if(x){dire(x.nom+' a été retiré du classement. Pour le compter, remettez-le d’abord : accueil, « Corriger un joueur ».',true);return}
    occupe(ok,B.rpc('orga_joueur',{p_mdp:MDP,p_id:null,p_nom:v,p_capitaine:false,p_actif:true})).then(function(id){return relire().then(function(){W.act[id]=1;fait(id,v+' est ajouté à la liste.')})})
    .catch(function(x){dire(clair(x),true)})});
  w.appendChild(lab);w.appendChild(inp);w.appendChild(ok);app.appendChild(ouvre);app.appendChild(w)}
function montrerLigne(id){[].forEach.call(app.querySelectorAll('.o-liste>*'),function(l){if(l._id===id)try{l.scrollIntoView({block:'center'})}catch(e){}})}

/* ---------- la navigation : le bouton Retour du téléphone marche aussi ---------- */
function aller(e,remplace){ECRAN=e;try{history[remplace?'replaceState':'pushState']({e:e,k:W&&W.k||0},'','#'+e)}catch(x){}peindre()}
window.addEventListener('popstate',function(ev){if(!MDP)return;var e=ev.state&&ev.state.e||'accueil';
  if(/^blitz-(presents|podium|recap)$/.test(e)&&(!W||W.type!=='blitz'))e='accueil';if(e==='ronde-grille'&&(!W||W.type==='blitz'))e='accueil';if(e==='fait'&&!FAIT)e='accueil';if(e==='joueur'&&!JOUEUR)e='joueurs';if(e==='epreuve'&&!EPREUVE)e='calendrier';
  if(e==='blitz-podium'&&W)W.k=ev.state&&ev.state.k||1;
  ECRAN=e;peindre()});
function peindre(){vider();
  if(PERIME){var w=el('div','o-n alerte');w.appendChild(document.createTextNode('C’est enregistré, mais l’affichage n’a pas pu se rafraîchir. '));
    var rb=el('button','o-lien','Recharger la page');rb.type='button';rb.addEventListener('click',function(){location.reload()});w.appendChild(rb);app.appendChild(w)}
  (ECRANS[ECRAN]||ECRANS.accueil)()}
var ECRANS={};

/* ---------- l'accueil ---------- */
ECRANS.accueil=function(){W=null;
  entete('Que voulez-vous faire ?',null,false);
  gros('Saisir un blitz','Qui a joué ce soir-là, puis le podium',function(){aller('blitz-soir')},'or');
  gros('Saisir une ronde','Tournoi Interne : gagné, nul ou perdu',function(){aller('ronde-choix')},'or');
  gros('Corriger un joueur','Un nom, un pseudo, un résultat oublié',function(){aller('joueurs')},'or');
  inter('Plus rarement');
  var sm=D.epreuves.filter(function(e){return e.type==='showmatch'})[0];
  if(sm)gros('LE SHOWMATCH','Saisir les résultats du match',function(){ouvrirGrille(sm)});
  gros('Calendrier et réglages','Les dates affichées, le mot de passe',function(){aller('reglages')});
  var a=el('a','o-lien','Voir le classement tel que les joueurs le voient');a.href='../route/';app.appendChild(a);
  dire('')};

/* ---------- saisir un blitz : 1. quel soir ---------- */
function titreBlitz(jour){var d=dateDe(jour),m=MOIS[d.getMonth()],t='Blitz '+(/^[aeo]/.test(sansAccent(m))?'d’':'de ')+m;
  if(D.epreuves.some(function(e){return e.titre===t&&e.jour!==jour}))t='Blitz du '+d.getDate()+(d.getDate()===1?'er':'')+' '+m;return t}
function idsActifs(){var m={};actifs().forEach(function(j){m[j.id]=1});return m}
function neufBlitz(jour){
  var deja=D.epreuves.filter(function(e){return e.type==='blitz'&&e.jour===jour})[0];if(deja)return ouvrirBlitz(deja);
  if(jour<'2026-09-01'||jour>iso(new Date())){dire('Choisissez une date entre le 1er septembre 2026 et aujourd’hui.',true);return}
  W={type:'blitz',id:null,jour:jour,titre:titreBlitz(jour),pres:{},pod:{1:{},2:{},3:{}},avant:0,act:idsActifs(),vu:null};aller('blitz-presents')}
function ouvrirBlitz(e){var r=resDe(e.id),act=idsActifs();
  W={type:'blitz',id:e.id,jour:e.jour,titre:e.titre==='Le blitz du mercredi'?titreBlitz(e.jour):e.titre,pres:{},pod:{1:{},2:{},3:{}},avant:0,act:act,vu:e.maj||null};
  Object.keys(r).forEach(function(j){if(!act[j])return;W.pres[j]=1;W.avant++;var k=({P1:1,P2:2,P3:3})[r[j]];if(k)W.pod[k][j]=1});aller('blitz-presents')}
ECRANS['blitz-soir']=function(){
  entete('Quel soir ?','Choisissez la date du blitz à saisir.');
  var dates_=D.epreuves.filter(function(e){return e.type==='blitz'&&e.jour}),pris={},act=idsActifs();dates_.forEach(function(e){pris[e.jour]=1});
  function nbDe(e){return D.points.filter(function(p){return p.epreuve===e.id&&act[p.joueur]}).length}
  var faits=dates_.filter(function(e){return e.cloturee||nbDe(e)>0});
  /* déjà au calendrier mais pas encore saisis : en tête */
  var att=dates_.filter(function(e){return faits.indexOf(e)<0});
  att.forEach(function(e){gros(e.titre,maj1(B.dateLongue(e.jour))+' · à saisir',function(){ouvrirBlitz(e)},'or')});
  if(att.length)inter('Un autre soir');
  var d=new Date();d=new Date(d.getFullYear(),d.getMonth(),d.getDate());while(d.getDay()!==3)d.setDate(d.getDate()-1);
  for(var i=0,n=0;i<8&&n<3;i++){var s=iso(d);if(!pris[s]){n++;(function(s){gros(maj1(B.dateLongue(s)),null,function(){neufBlitz(s)},att.length?'':'or')})(s)}d.setDate(d.getDate()-7)}
  var w=el('div','o-bloc'),lab=el('label',null,'Une autre date'),inp=el('input');inp.type='date';inp.id='o-date';lab.htmlFor='o-date';inp.min='2026-09-01';inp.max=iso(new Date());
  var ok=el('button','btn sec','Choisir cette date');ok.type='button';
  ok.addEventListener('click',function(){if(!inp.value){dire('Choisissez d’abord une date.',true);return}neufBlitz(inp.value)});
  w.appendChild(lab);w.appendChild(inp);w.appendChild(ok);app.appendChild(w);
  if(faits.length){inter('Corriger un blitz déjà saisi');
    faits.slice().reverse().forEach(function(e){var n=nbDe(e);
      gros(e.titre,maj1(B.dateLongue(e.jour))+' · '+pl(n,'présent','présents'),function(){ouvrirBlitz(e)})})}
  dire('')};

/* ---------- saisir un blitz : 2. qui a joué ---------- */
function ligneChoix(j,coche,fn){var b=el('button','o-l'+(coche?' on':''));b.type='button';b._id=j.id;b._nom=sansAccent(nomDe(j));b.setAttribute('aria-pressed',coche?'true':'false');
  var n=el('span','o-ln',j.nom);if(j.pseudo)n.appendChild(el('small',null,j.pseudo));b.appendChild(n);var c=el('span','o-lc',coche?'✓':'');c.setAttribute('aria-hidden','true');b.appendChild(c);
  b.addEventListener('click',function(){var on=!b.classList.contains('on');b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false');c.textContent=on?'✓':'';fn(on)});return b}
ECRANS['blitz-presents']=function(){
  entete('Qui a joué ?',W.titre+', '+B.dateLongue(W.jour)+'. Touchez chaque joueur présent. Le podium se choisit juste après.',true,'Étape 1 sur 3 · les présents');
  var liste=el('div','o-liste'),vide=el('p','o-n','Personne à ce nom dans la liste.');vide.hidden=true;
  var q=cherche('Chercher un nom',function(mots){vide.hidden=filtre(liste,mots)>0||!mots.length});
  var P;function compte(){var n=Object.keys(W.pres).length;P.t.textContent=pl(n,'présent','présents');P.b.disabled=!n}
  ajout(q,vide,function(id,msg){W.pres[id]=1;peindre();montrerLigne(id);dire(msg+' Compté présent.')});
  actifs().forEach(function(j){liste.appendChild(ligneChoix(j,!!W.pres[j.id],function(on){if(on)W.pres[j.id]=1;else{delete W.pres[j.id];[1,2,3].forEach(function(k){delete W.pod[k][j.id]})}compte()}))});
  app.appendChild(liste);app.appendChild(vide);
  P=pied('','Suite : le podium',function(){W.k=1;aller('blitz-podium')});compte()};

/* ---------- saisir un blitz : 3. le podium, une marche après l'autre ---------- */
var MARCHE={1:['Qui a fini 1er ?','Touchez le vainqueur de la soirée.'],2:['Qui a fini 2e ?','Touchez le deuxième.'],3:['Qui a fini 3e ?','Touchez le troisième.']};
ECRANS['blitz-podium']=function(){var k=W.k||1;
  entete(MARCHE[k][0],MARCHE[k][1]+' S’il y a des ex æquo, touchez-les tous.',true,'Étape 2 sur 3 · le podium');
  var liste=el('div','o-liste'),ailleurs={};[1,2,3].forEach(function(x){if(x!==k)Object.keys(W.pod[x]).forEach(function(j){ailleurs[j]=x})});
  actifs().filter(function(j){return W.pres[j.id]&&!ailleurs[j.id]}).forEach(function(j){
    liste.appendChild(ligneChoix(j,!!W.pod[k][j.id],function(on){if(on)W.pod[k][j.id]=1;else delete W.pod[k][j.id]}))});
  app.appendChild(liste);
  function suite(){if(k<3){W.k=k+1;aller('blitz-podium')}else aller('blitz-recap')}
  pied('','Continuer',suite,['Personne, ou je ne sais pas : passer',function(){W.pod[k]={};suite()}])};

/* ---------- saisir un blitz : 4. on vérifie, on enregistre ---------- */
function noms(ids){return actifs().filter(function(j){return ids[j.id]}).map(function(j){return j.nom})}
function lignesBlitz(){var L=[];Object.keys(W.pres).forEach(function(j){var r='P';[1,2,3].forEach(function(k){if(W.pod[k][j])r='P'+k});L.push({joueur:j,resultat:r})});return L}
ECRANS['blitz-recap']=function(){var bar=B.BAREME.blitz||{},n=Object.keys(W.pres).length;
  entete('On vérifie',W.titre+', '+B.dateLongue(W.jour)+'.',true,'Étape 3 sur 3 · on vérifie');
  var c=el('div','o-recap');
  function rang(t,v,d){var r=el('div','o-rr');r.appendChild(el('span','k',t));var x=el('span','v',v);if(d)x.appendChild(el('small',null,d));r.appendChild(x);c.appendChild(r)}
  rang('Présents',String(n),bar.P!=null?bar.P+' points'+(n>1?' chacun':''):'');
  [1,2,3].forEach(function(k){var L=noms(W.pod[k]);rang(k===1?'1er':k+'e',L.length?L.join(', '):'personne',L.length&&bar['P'+k]!=null?('+'+(bar['P'+k]-bar.P)+(L.length>1?' chacun (ex æquo)':'')):'')});
  app.appendChild(c);
  var d=el('details','o-det');d.appendChild(el('summary',null,n>1?'Voir les '+n+' présents':'Voir le présent'));d.appendChild(el('p',null,noms(W.pres).join(', ')));app.appendChild(d);
  if(W.id&&n<W.avant)note('Attention : ce blitz comptait '+pl(W.avant,'présent','présents')+'. Vous en enregistrez '+n+'.','alerte');
  pied('','Enregistrer',function(b){dire('Enregistrement…');
    /* on relit d'abord la base : un blitz déjà créé ce soir-là (deuxième appui, autre organisateur) est repris, jamais recréé */
    occupe(b,recharger().then(function(){
      var e=W.id?ep(W.id):D.epreuves.filter(function(x){return x.type==='blitz'&&x.jour===W.jour})[0];
      if(e&&!W.id){if(D.points.some(function(p){return p.epreuve===e.id}))throw new Error('Ce blitz vient d’être saisi par quelqu’un d’autre. Revenez à l’accueil, puis rouvrez-le dans « Saisir un blitz ».');W.id=e.id;W.vu=e.maj||null}
      if(e)return e;
      return B.rpc('orga_epreuve',{p_mdp:MDP,p_id:null,p_type:'blitz',p_titre:W.titre,p_jour:W.jour,p_quand:null,p_detail:(B.DETAIL||{}).blitz||null,p_ordre:ordreDe(W.jour,0),p_cloturee:true})
        .then(function(id){W.id=id;W.vu=null;return null})
    }).then(function(e){var L=garder(W.id,lignesBlitz());W.n=L.length;
      return B.rpc('orga_points',{p_mdp:MDP,p_epreuve:W.id,p_lignes:L,p_vu:W.vu}).then(function(){W.vu=undefined;
        if(e&&(!e.cloturee||e.titre!==W.titre))return B.rpc('orga_epreuve',{p_mdp:MDP,p_id:e.id,p_type:e.type,p_titre:W.titre,p_jour:e.jour,p_quand:e.quand,p_detail:e.detail,p_ordre:e.ordre,p_cloturee:true}).catch(function(){})})
    }).then(relire)).then(function(){FAIT={t:W.titre+' : '+pl(Object.keys(W.pres).length,'présent','présents')+'.',e:null};W=null;aller('fait',true)})
    .catch(function(x){dire(clair(x),true)})})};
/* les lignes des joueurs revenus au classement depuis l'ouverture de l'écran : on les garde telles quelles, sinon l'enregistrement les effacerait */
function garder(id,L){var dans={};L.forEach(function(l){dans[l.joueur]=1});
  D.points.forEach(function(p){var j=jo(p.joueur);if(p.epreuve===id&&j&&j.actif&&!W.act[p.joueur]&&!dans[p.joueur])L.push({joueur:p.joueur,resultat:p.resultat})});return L}

/* ---------- c'est fait ---------- */
ECRANS.fait=function(){var f=FAIT||{t:''};
  app.appendChild(el('div','o-ok','✓'));entete('C’est en ligne',f.t+' Le classement est à jour.',false);
  var e=f.e&&ep(f.e);
  if(e&&!e.cloturee){var w=el('div','o-bloc');w.appendChild(el('p','o-qq','C’est terminé pour « '+e.titre+' » ?'));
    w.appendChild(el('p','o-n','Répondez oui quand tous les résultats sont saisis : le classement affichera « À jour après : '+e.titre+' ».'));
    var oui=el('button','btn','Oui, c’est terminé');oui.type='button';var non=el('button','btn sec','Pas encore');non.type='button';
    oui.addEventListener('click',function(){occupe(oui,B.rpc('orga_epreuve',{p_mdp:MDP,p_id:e.id,p_type:e.type,p_titre:e.titre,p_jour:e.jour,p_quand:e.quand,p_detail:e.detail,p_ordre:e.ordre,p_cloturee:true}).then(relire))
      .then(function(){FAIT={t:f.t+' C’est noté comme terminé.',e:null};peindre()}).catch(function(x){dire(clair(x),true)})});
    non.addEventListener('click',function(){w.hidden=true});w.appendChild(oui);w.appendChild(non);app.appendChild(w)}
  var a=el('a','btn','Voir le classement');a.href='../route/';app.appendChild(a);
  var b=el('button','btn sec','Revenir à l’accueil');b.type='button';b.addEventListener('click',function(){FAIT=null;aller('accueil',true)});app.appendChild(b);dire('')};

/* ---------- saisir une ronde (ou LE SHOWMATCH) ---------- */
ECRANS['ronde-choix']=function(){
  entete('Quelle ronde ?','Tournoi Interne.');
  var R=D.epreuves.filter(function(e){return e.type==='ronde'}),cours=R.filter(function(e){return !e.cloturee}),finies=R.filter(function(e){return e.cloturee});
  function sous(e){var n=Object.keys(resDe(e.id)).length;return n?pl(n,'résultat saisi','résultats saisis'):'Rien de saisi pour l’instant'}
  if(cours[0])gros(cours[0].titre,sous(cours[0]),function(){ouvrirGrille(cours[0])},'or');
  if(finies.length){inter('Corriger une ronde terminée');finies.slice().reverse().forEach(function(e){gros(e.titre,sous(e),function(){ouvrirGrille(e)})})}
  if(cours.length>1){inter('Les rondes suivantes');cours.slice(1).forEach(function(e){gros(e.titre,sous(e),function(){ouvrirGrille(e)})})}
  dire('')};
function ouvrirGrille(e){var r=resDe(e.id),act=idsActifs();W={type:e.type,id:e.id,titre:e.titre,res:{},avant:0,act:act,vu:e.maj||null};
  Object.keys(r).forEach(function(j){if(act[j]){W.res[j]=r[j];W.avant++}});aller('ronde-grille')}
var MOTS={V:'Gagné',N:'Nul',D:'Perdu',F:'Forfait'};
ECRANS['ronde-grille']=function(){var e=ep(W.id),bar=B.BAREME[W.type];
  if(!e||!bar){entete('Page à recharger','Cette page n’est pas à jour. Rechargez-la, puis recommencez.');return}
  var opts=W.type==='ronde'?['V','N','D','F']:['V','N','D'];
  entete(W.titre,'Pour chaque joueur qui a joué, touchez son résultat. Pour l’effacer, touchez-le à nouveau. Laissez les autres vides.');
  note(opts.map(function(o){return MOTS[o]+' : '+bar[o]}).join(' · ')+(W.type==='ronde'?'. Forfait : le joueur ne s’est pas présenté.':'.'));
  var liste=el('div','o-liste'),vide=el('p','o-n','Personne à ce nom dans la liste.');vide.hidden=true;var P=null;
  var q=cherche('Chercher un nom',function(mots){vide.hidden=filtre(liste,mots)>0||!mots.length});
  ajout(q,vide,function(id,msg){peindre();montrerLigne(id);dire(msg+' Touchez maintenant son résultat.')});
  function compte(){var c={V:0,N:0,D:0,F:0},n=0;Object.keys(W.res).forEach(function(j){c[W.res[j]]=(c[W.res[j]]||0)+1;n++});
    P.t.textContent=pl(n,'résultat','résultats');
    var al='';if(n&&(c.V!==c.D+c.F||c.N%2))al=pl(c.V,'victoire','victoires')+', '+pl(c.D+c.F,'défaite ou forfait','défaites ou forfaits')+', '+pl(c.N,'nulle','nulles')+' : les comptes ne tombent pas juste. Il manque peut-être un résultat (sauf joueur exempt).';
    A.textContent=al;A.hidden=!al}
  actifs().forEach(function(j){var l=el('div','o-g');l._id=j.id;l._nom=sansAccent(nomDe(j));var n=el('div','o-ln',j.nom);if(j.capitaine)n.appendChild(el('small',null,'capitaine'));l.appendChild(n);
    var c=el('div','o-gb'),cur=W.res[j.id]||'',o2=opts.slice();if(cur&&o2.indexOf(cur)<0)o2.push(cur);
    o2.forEach(function(o){var b=el('button','o-c'+(cur===o?' on':'')+' r-'+o,MOTS[o]||o);b.type='button';b.setAttribute('aria-pressed',cur===o?'true':'false');
      b.addEventListener('click',function(){var on=W.res[j.id]!==o;[].forEach.call(c.children,function(x){x.classList.remove('on');x.setAttribute('aria-pressed','false')});
        if(on){W.res[j.id]=o;b.classList.add('on');b.setAttribute('aria-pressed','true')}else delete W.res[j.id];compte()});c.appendChild(b)});
    l.appendChild(c);liste.appendChild(l)});
  app.appendChild(liste);app.appendChild(vide);
  var A=note('','alerte');A.hidden=true;
  P=pied('','Enregistrer',function(b){var L=Object.keys(W.res).map(function(j){return {joueur:j,resultat:W.res[j]}});
    if(L.length<W.avant&&!confirm('Cette épreuve comptait '+pl(W.avant,'résultat','résultats')+'. Vous en enregistrez '+L.length+' : '+pl(W.avant-L.length,'résultat sera effacé','résultats seront effacés')+'. Continuer ?'))return;
    dire('Enregistrement…');
    occupe(b,recharger().then(function(){return B.rpc('orga_points',{p_mdp:MDP,p_epreuve:e.id,p_lignes:garder(e.id,L),p_vu:W.vu})}).then(function(){W.vu=undefined}).then(relire)).then(function(){
      FAIT={t:W.titre+' : '+pl(L.length,'résultat enregistré','résultats enregistrés')+'.',e:e.id};W=null;aller('fait',true)}).catch(function(x){dire(clair(x),true)})});
  compte()};

/* ---------- corriger un joueur ---------- */
ECRANS.joueurs=function(){JOUEUR=null;
  entete('Corriger un joueur','Cherchez le joueur, puis touchez son nom.');
  var liste=el('div','o-liste'),vide=el('p','o-n','Personne à ce nom. Vous pouvez l’ajouter plus bas.');vide.hidden=true;
  cherche('Chercher un nom',function(mots){vide.hidden=filtre(liste,mots)>0||!mots.length});
  D.joueurs.forEach(function(j){var b=el('button','o-l');b.type='button';b._nom=sansAccent(nomDe(j));var n=el('span','o-ln',j.nom);
    var s=[];if(j.pseudo)s.push(j.pseudo);if(j.capitaine)s.push('capitaine');if(!j.actif)s.push('hors du classement');if(s.length)n.appendChild(el('small',null,s.join(' · ')));
    b.appendChild(n);var f=el('span','o-gf','›');f.setAttribute('aria-hidden','true');b.appendChild(f);b.addEventListener('click',function(){JOUEUR=j.id;aller('joueur')});liste.appendChild(b)});
  app.appendChild(liste);app.appendChild(vide);
  var w=el('div','o-bloc'),lab=el('label',null,'Ajouter un joueur (Prénom NOM)'),inp=el('input');inp.type='text';inp.id='o-neuf';lab.htmlFor='o-neuf';inp.placeholder='Prénom NOM';inp.autocomplete='off';
  var ok=el('button','btn sec','Ajouter ce joueur');ok.type='button';
  entree(inp,ok);ok.addEventListener('click',function(){var v=inp.value.trim().replace(/\s+/g,' ');if(v.length<3){dire('Écrivez le prénom et le nom.',true);return}
    var x=existe(v);if(x){dire(x.nom+' est déjà dans la liste'+(x.actif?'.':', retiré du classement : touchez son nom pour le remettre.'),true);return}
    occupe(ok,B.rpc('orga_joueur',{p_mdp:MDP,p_id:null,p_nom:v,p_capitaine:false,p_actif:true}).then(relire)).then(function(){peindre();dire(v+' est ajouté.')}).catch(function(x){dire(clair(x),true)})});
  w.appendChild(lab);w.appendChild(inp);w.appendChild(ok);app.appendChild(w);dire('')};
function champ(lab,val,libelle,fn,opt){var w=el('div','o-bloc'),id='o-ch'+(champ.n=(champ.n||0)+1),l=el('label',null,lab),i=el('input');i.type='text';i.id=id;l.htmlFor=id;i.value=val||'';i.autocomplete='off';
  if(opt&&opt.max)i.maxLength=opt.max;if(opt&&opt.ph)i.placeholder=opt.ph;
  var b=el('button','btn sec',libelle);b.type='button';b.addEventListener('click',function(){fn(i.value.trim().replace(/\s+/g,' '),b)});entree(i,b);w.appendChild(l);w.appendChild(i);w.appendChild(b);app.appendChild(w);return i}
var OPT={blitz:[['P','Présent'],['P1','1er'],['P2','2e'],['P3','3e']],ronde:[['V','Gagné'],['N','Nul'],['D','Perdu'],['F','Forfait']],showmatch:[['V','Gagné'],['N','Nul'],['D','Perdu']]};
var RIEN={blitz:'Absent',ronde:'Pas joué',showmatch:'Pas joué'};
function majJoueur(j,ch,b,ok){return occupe(b,B.rpc('orga_joueur',{p_mdp:MDP,p_id:j.id,p_nom:ch.nom!=null?ch.nom:j.nom,p_capitaine:ch.capitaine!=null?ch.capitaine:j.capitaine,p_actif:ch.actif!=null?ch.actif:j.actif}).then(relire))
  .then(function(){peindre();dire(ok)}).catch(function(x){dire(clair(x),true)})}
ECRANS.joueur=function(){var j=jo(JOUEUR);if(!j){aller('joueurs',true);return}
  entete(j.nom,(j.capitaine?'Brassard de capitaine. ':'')+(j.actif?'':'Hors du classement pour l’instant. ')+'Chaque changement est enregistré tout de suite.');
  inter('Ses résultats');
  if(!j.actif)note(j.nom+' ne figure plus au classement. Pour corriger ses résultats, touchez d’abord « Remettre au classement », plus bas.');
  else{var liste=el('div','o-liste'),mes={};D.points.forEach(function(p){if(p.joueur===j.id)mes[p.epreuve]=p.resultat});
    D.epreuves.filter(function(e){return OPT[e.type]&&(e.cloturee||mes[e.id]||(e.type==='blitz'&&e.jour))}).forEach(function(e){
      var cur=mes[e.id]||'',lib=(OPT[e.type].filter(function(o){return o[0]===cur})[0]||[0,RIEN[e.type]])[1];
      var l=el('div','o-g'+(cur?'':' abs')),n=el('div','o-ln',e.titre);n.appendChild(el('small',null,lib+(cur&&B.BAREME[e.type]?' · '+pl(B.BAREME[e.type][cur],'point','points'):'')));l.appendChild(n);
      var c=el('div','o-gb w');OPT[e.type].concat([['',RIEN[e.type]]]).forEach(function(o){var b=el('button','o-c'+(cur===o[0]?' on':''),o[1]);b.type='button';b.setAttribute('aria-pressed',cur===o[0]?'true':'false');
        b.addEventListener('click',function(){if(o[0]===cur)return;dire('Enregistrement…');
          occupe(b,recharger().then(function(){var act=idsActifs(),e2=ep(e.id);if(!e2)throw new Error('Cette épreuve n’existe plus. Rechargez la page.');
            if(!act[j.id])throw new Error(j.nom+' n’est plus au classement. Rechargez la page.');
            var L=D.points.filter(function(p){return p.epreuve===e.id&&act[p.joueur]&&p.joueur!==j.id}).map(function(p){return {joueur:p.joueur,resultat:p.resultat}});
            if(o[0])L.push({joueur:j.id,resultat:o[0]});
            return B.rpc('orga_points',{p_mdp:MDP,p_epreuve:e.id,p_lignes:L,p_vu:e2.maj||null})}).then(relire)).then(function(){peindre();dire('Enregistré : '+e.titre+', '+o[1].toLowerCase()+'.')})
          .catch(function(x){dire(clair(x),true)})});c.appendChild(b)});
      l.appendChild(c);liste.appendChild(l)});
    if(!liste.children.length)note('Aucune épreuve jouée pour l’instant.');app.appendChild(liste)}
  inter('Son nom et son pseudo');
  champ('Nom affiché (Prénom NOM)',j.nom,'Enregistrer le nom',function(v,b){if(v.length<3){dire('Écrivez le prénom et le nom.',true);return}majJoueur(j,{nom:v},b,'Nom enregistré : '+v+'.')});
  champ('Pseudo (le joueur peut aussi le changer lui-même sur LA ROUTE)',j.pseudo,'Enregistrer le pseudo',function(v,b){
    occupe(b,B.rpc('orga_pseudo',{p_mdp:MDP,p_joueur:j.id,p_pseudo:v}).then(relire)).then(function(){peindre();dire(v?'Pseudo enregistré : '+v+'.':'Pseudo effacé.')}).catch(function(x){dire(clair(x),true)})},{max:30,ph:'Pas de pseudo'});
  inter('Plus rarement');
  var n=D.points.filter(function(p){return p.joueur===j.id}).length;
  var b1=el('button','btn sec'+(j.actif?' danger':''),j.actif?'Retirer du classement':'Remettre au classement');b1.type='button';
  b1.addEventListener('click',function(){if(j.actif&&!confirm('Retirer '+j.nom+' du classement ?'+(n?' Ses résultats ('+n+') sont gardés et reviennent si on remet '+j.nom+' au classement.':'')))return;
    majJoueur(j,{actif:!j.actif},b1,j.actif?j.nom+' ne figure plus au classement.':j.nom+' est de retour au classement.')});app.appendChild(b1);
  var b2=el('button','btn sec',j.capitaine?'Retirer le brassard de capitaine':'Donner le brassard de capitaine');b2.type='button';
  b2.addEventListener('click',function(){if(!confirm(j.capitaine?('Retirer le brassard de '+j.nom+' ? Ses points reviennent dans le classement.'):('Donner le brassard de capitaine à '+j.nom+' ? Sa place est acquise : ses points sortent du classement.')))return;
    majJoueur(j,{capitaine:!j.capitaine},b2,'Enregistré.')});app.appendChild(b2);
  dire('')};

/* ---------- calendrier et réglages ---------- */
ECRANS.reglages=function(){
  entete('Calendrier et réglages');
  gros('Le calendrier','Les dates et les textes affichés aux joueurs',function(){aller('calendrier')});
  inter('Mot de passe');
  champ('Nouveau mot de passe (huit caractères au moins). Il remplace l’ancien pour tous les organisateurs.','','Changer le mot de passe',function(v,b){
    if(v.replace(/\s/g,'').length<8){dire('Huit caractères au moins.',true);return}
    occupe(b,B.rpc('orga_choisir',{p_ancien:MDP,p_nouveau:v})).then(function(){MDP=v;try{localStorage.setItem(CLE,v)}catch(e){}peindre();dire('Mot de passe changé. Pensez à le transmettre à l’autre organisateur.')}).catch(function(x){dire(clair(x),true)})});
  var s=el('button','btn sec','Se déconnecter de cet appareil');s.type='button';s.addEventListener('click',function(){try{localStorage.removeItem(CLE)}catch(e){}location.hash='';location.reload()});app.appendChild(s);dire('')};
var TYPES={blitz:'Blitz',ronde:'Ronde du Tournoi Interne',showmatch:'LE SHOWMATCH',jalon:'Date clé, sans points'};
ECRANS.calendrier=function(){EPREUVE=null;
  entete('Le calendrier','Touchez une ligne pour changer sa date ou son texte.');
  D.epreuves.forEach(function(e){gros(e.titre,(e.jour||e.quand?maj1(B.quand(e)):(e.type==='ronde'?'Tournoi Interne':'Date à venir'))+(e.cloturee?' · terminé':''),function(){EPREUVE=e.id;aller('epreuve')})});
  inter('Ajouter une date clé');
  note('Une date sans points, comme une soirée ou une annonce. Les blitz se créent depuis « Saisir un blitz ».');
  var i=champ('Titre affiché','','Ajouter au calendrier',function(v,b){if(!v){dire('Donnez un titre.',true);return}
    var max=D.epreuves.reduce(function(m,e){return Math.max(m,e.ordre)},0);
    occupe(b,B.rpc('orga_epreuve',{p_mdp:MDP,p_id:null,p_type:'jalon',p_titre:v,p_jour:null,p_quand:'Date à venir',p_detail:null,p_ordre:max+1,p_cloturee:false}).then(function(id){return relire().then(function(){EPREUVE=id;aller('epreuve')})}))
    .catch(function(x){dire(clair(x),true)})},{ph:'Soirée de présentation'});
  dire('')};
ECRANS.epreuve=function(){var e=ep(EPREUVE);if(!e){aller('calendrier',true);return}
  entete(e.titre,TYPES[e.type]===e.titre?'':TYPES[e.type]||'');
  var w=el('div','o-bloc');function ch(lab,type,val,ph){var id='o-e'+(ch.n=(ch.n||0)+1),l=el('label',null,lab),i=el(type==='area'?'textarea':'input');if(type!=='area')i.type=type;i.id=id;l.htmlFor=id;i.value=val||'';if(ph)i.placeholder=ph;w.appendChild(l);w.appendChild(i);return i}
  var t=ch('Titre','text',e.titre),j=ch('Date (si elle est fixée)','date',e.jour),q=ch('Sinon, ce qu’on affiche à la place de la date','text',e.quand,'Fin janvier 2027'),d=ch('Texte sous le titre','area',e.detail);
  var lf=el('label','o-case'),cf=el('input');cf.type='checkbox';cf.checked=!!e.cloturee;lf.appendChild(cf);lf.appendChild(document.createTextNode(' C’est passé, terminé'));w.appendChild(lf);app.appendChild(w);
  var n=D.points.filter(function(p){return p.epreuve===e.id}).length;
  /* une ronde ou LE SHOWMATCH ne se supprime pas d'ici : l'interface ne saurait pas les recréer */
  var sup=null;
  if(e.type==='jalon'||e.type==='blitz'){sup=el('button','btn sec danger','Supprimer du calendrier');sup.type='button';
    sup.addEventListener('click',function(){if(!confirm('Supprimer « '+e.titre+' »'+(n?' et les points de '+pl(n,'joueur','joueurs'):'')+' ? Cette suppression ne s’annule pas.'))return;
      if(n&&!confirm('Dernière vérification : '+pl(n,'résultat sera effacé','résultats seront effacés')+' du classement. Supprimer quand même ?'))return;
      occupe(sup,B.rpc('orga_supprimer_epreuve',{p_mdp:MDP,p_id:e.id}).then(relire)).then(function(){EPREUVE=null;history.back()}).catch(function(x){dire(clair(x),true)})})}
  pied('','Enregistrer',function(b){if(!t.value.trim()){dire('Le titre ne peut pas être vide.',true);return}
    occupe(b,B.rpc('orga_epreuve',{p_mdp:MDP,p_id:e.id,p_type:e.type,p_titre:t.value.trim(),p_jour:j.value||null,p_quand:q.value.trim(),p_detail:d.value.trim(),p_ordre:ordreDe(j.value||null,e.ordre),p_cloturee:cf.checked}).then(relire))
    .then(function(){peindre();dire('Enregistré.')}).catch(function(x){dire(clair(x),true)})});
  if(sup)app.appendChild(sup);else note('Cette ligne porte des points du classement : elle ne se supprime pas d’ici.')};

/* ---------- la porte ---------- */
function direPorte(id,t,err){var m=$(id);if(m){m.textContent=t||'';m.className='msg'+(err?' err':'')}}
function entrer(mdp,silencieux){
  if(!B.branche()){direPorte('porte-msg','La base n’est pas encore branchée.',true);return}
  direPorte('porte-msg',silencieux?'':'Vérification…');
  B.rpc('orga_ok',{p_mdp:mdp}).then(function(ok){
    if(!ok){try{localStorage.removeItem(CLE)}catch(e){}direPorte('porte-msg',silencieux?'':'Mot de passe refusé. Vérifiez-le, puis réessayez.',true);return}
    MDP=mdp;try{localStorage.setItem(CLE,mdp)}catch(e){}
    return recharger().then(function(){$('porte').hidden=true;app.hidden=false;document.body.classList.add('o-dedans');aller('accueil',true)})
  }).catch(function(e){direPorte('porte-msg',clair(e),true)})}
function premiere(mdp){direPorte('premiere-msg','Création…');
  B.rpc('orga_choisir',{p_ancien:JETON,p_nouveau:mdp}).then(function(){$('premiere-f').hidden=true;$('porte-f').hidden=false;entrer(mdp)})
  .catch(function(e){direPorte('premiere-msg',clair(e),true)})}
document.addEventListener('DOMContentLoaded',function(){app=$('app');
  $('porte-f').addEventListener('submit',function(e){e.preventDefault();entrer($('porte-mdp').value)});
  $('premiere-f').addEventListener('submit',function(e){e.preventDefault();premiere($('premiere-mdp').value)});
  var m=null;try{m=localStorage.getItem(CLE)}catch(e){}
  if(!B.branche()){direPorte('porte-msg','La base n’est pas encore branchée.',true);return}
  B.rpc('orga_etat',{}).then(function(pose){
    if(!pose){$('porte-f').hidden=true;if(JETON)$('premiere-f').hidden=false;else $('ferme').hidden=false;return}
    if(m)entrer(m,true)}).catch(function(e){direPorte('porte-msg',clair(e),true)});
});
})();
