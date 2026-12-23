/* LA BAGARRE : espace orga. Saisie des contributions, des joueurs et de l'agenda. */
(function(){
"use strict";
var B=window.BAGARRE,el=B.el,D=null,MDP='',CLE='bagarre_orga';
function $(id){return document.getElementById(id)}
function dire(id,t,err){var m=$(id);if(!m)return;m.textContent=t||'';m.className='msg'+(err?' err':'');
  if(t&&m.scrollIntoView)try{m.scrollIntoView({block:'nearest'})}catch(e){}}
function clair(x){var t=x&&x.message||String(x);return /duplicate|unique/i.test(t)?'Ce nom existe déjà.':t}
function occupe(b,p){b.disabled=true;function fin(){b.disabled=false}return p.then(function(v){fin();return v},function(e){fin();throw e})}
function isoJour(){var n=new Date();function z(v){return (v<10?'0':'')+v}return n.getFullYear()+'-'+z(n.getMonth()+1)+'-'+z(n.getDate())}
var JETON=(location.hash.match(/installer=([\w-]+)/)||[])[1]||'';
var TYPES={blitz:'Blitz du mercredi',ronde:'Ronde du Tournoi Interne',showmatch:'LE SHOWMATCH',jalon:'Date clé, sans points'};
var EPOQUE=new Date(2026,8,1);
function ordreDe(jour,defaut){if(!jour)return defaut;var p=jour.split('-');return Math.round((new Date(+p[0],+p[1]-1,+p[2])-EPOQUE)/864e5)}

function recharger(){return B.charger().then(function(d){
  if(!d.direct)throw new Error('La base ne répond pas : rien ne peut être enregistré pour le moment.');
  D=d;D.epreuves.sort(function(a,b){return a.ordre-b.ordre});D.joueurs.sort(B.parNom);return d})}

/* ---------- la porte ---------- */
function entrer(mdp,silencieux){
  if(!B.branche()){dire('porte-msg','La base n’est pas encore branchée.',true);return}
  dire('porte-msg',silencieux?'':'Vérification…');
  B.rpc('orga_ok',{p_mdp:mdp}).then(function(ok){
    if(!ok){try{localStorage.removeItem(CLE)}catch(e){};dire('porte-msg',silencieux?'':'Mot de passe refusé.',true);return}
    MDP=mdp;try{localStorage.setItem(CLE,mdp)}catch(e){}
    return recharger().then(function(){$('porte').hidden=true;$('atelier').hidden=false;onglet('res')})
  }).catch(function(e){dire('porte-msg',e.message,true)})}

function premiere(mdp){
  dire('premiere-msg','Création…');
  B.rpc('orga_choisir',{p_ancien:JETON,p_nouveau:mdp}).then(function(){$('premiere-f').hidden=true;$('porte-f').hidden=false;
    try{history.replaceState(null,'',location.pathname)}catch(e){};entrer(mdp)})
  .catch(function(e){dire('premiere-msg',e.message,true)})}
function changer(){
  var v=prompt('Nouveau mot de passe de l’espace orga (huit caractères au moins). Il remplace l’ancien pour tout le monde.');
  if(v==null)return;
  B.rpc('orga_choisir',{p_ancien:MDP,p_nouveau:v}).then(function(){MDP=v;try{localStorage.setItem(CLE,v)}catch(e){}
    dire('atelier-msg','Mot de passe changé. Pensez à le transmettre aux autres organisateurs.')})
  .catch(function(e){dire('atelier-msg',e.message,true)})}

/* ---------- les onglets ---------- */
function onglet(n){['res','jou','age'].forEach(function(k){$('p-'+k).hidden=k!==n;$('o-'+k).setAttribute('aria-selected',k===n?'true':'false')});
  if(n==='res')peindreResultats();if(n==='jou')peindreJoueurs();if(n==='age')peindreAgenda()}

/* ---------- résultats ---------- */
function peindreResultats(garder){
  var s=$('res-ep'),avant=garder||s.value;s.textContent='';
  var o0=el('option',null,'Choisir une épreuve…');o0.value='';s.appendChild(o0);
  D.epreuves.filter(function(e){return e.type!=='jalon'}).forEach(function(e){
    var o=el('option',null,e.titre+(e.jour?' · '+B.dateLongue(e.jour):'')+(e.cloturee?' (saisie)':''));o.value=e.id;s.appendChild(o)});
  var on=el('option',null,'＋ Nouvelle épreuve…');on.value='+';s.appendChild(on);
  s.value=avant&&[].some.call(s.options,function(o){return o.value===avant})?avant:'';
  choisirEpreuve();
}
function choisirEpreuve(){
  var v=$('res-ep').value;$('res-neuf').hidden=v!=='+';$('res-grille').hidden=!v||v==='+';dire('res-msg','');
  if(v&&v!=='+')peindreGrille(v);
}
function peindreGrille(id){
  var e=D.epreuves.filter(function(x){return x.id===id})[0],h=$('res-liste');h.textContent='';if(!e)return;
  var deja={};D.points.forEach(function(p){if(p.epreuve===id)deja[p.joueur]=p.resultat||''});
  var bar=(B.BAREME||{})[e.type],blitz=e.type==='blitz';
  $('res-ok').disabled=!bar;
  if(!bar){$('res-aide').textContent='';dire('res-msg','Cette page n’est pas à jour. Rechargez-la avant de saisir.',true);return}
  $('res-aide').textContent=blitz?('Présent : '+bar.P+' points. 1er, 2e, 3e de la soirée : '+(bar.P1-bar.P)+', '+(bar.P2-bar.P)+' et '+(bar.P3-bar.P)+' de plus (un joueur du podium est présent d’office ; des ex æquo peuvent partager une marche). Le tiret : absent.'):
    ('V victoire ('+bar.V+'), N nulle ('+bar.N+'), D défaite jouée ('+bar.D+')'+(e.type==='ronde'?', F forfait perdu ('+bar.F+')':'')+'. Le tiret : pas joué, aucun point.');
  $('res-fin').checked=!!e.cloturee;
  var opts=blitz?[['','–'],['P','Présent'],['P1','1er'],['P2','2e'],['P3','3e']]:[['','–'],['V','V'],['N','N'],['D','D']];
  if(e.type==='ronde')opts.push(['F','F']);
  D.joueurs.filter(function(j){return j.actif}).forEach(function(j){
    var l=el('div','sais large');l.setAttribute('data-j',j.id);var n=el('span','n',j.nom);if(j.capitaine)n.appendChild(el('small',null,'capitaine'));l.appendChild(n);
    var c=el('div','choix'),cour=deja[j.id]||'',o2=opts;
    if(cour&&!opts.some(function(o){return o[0]===cour}))o2=opts.concat([[cour,cour]]);
    o2.forEach(function(o){var lb=el('label'),i=el('input');i.type='radio';i.name='p-'+j.id;i.value=o[0];i.checked=o[0]===cour;
      lb.appendChild(i);lb.appendChild(el('span',null,o[1]));c.appendChild(lb)});
    l.appendChild(c);h.appendChild(l)});
}
function enregistrerPoints(){
  var id=$('res-ep').value,e=D.epreuves.filter(function(x){return x.id===id})[0];if(!e)return;
  var rangs=document.querySelectorAll('#res-liste .sais');
  if(!rangs.length||!(B.BAREME||{})[e.type]){dire('res-msg','La grille ne s’est pas affichée : rechargez la page, rien n’a été enregistré.',true);return}
  var actifs={};D.joueurs.forEach(function(j){if(j.actif)actifs[j.id]=1});
  var lignes=[],nb={};[].forEach.call(rangs,function(l){
    var i=l.querySelector('input:checked');if(i&&i.value!==''){lignes.push({joueur:l.getAttribute('data-j'),resultat:i.value});nb[i.value]=(nb[i.value]||0)+1}});
  if(e.type==='blitz'){ /* un podium inhabituel se confirme, il ne se refuse pas : les ex æquo existent */
    var q=[];if((nb.P1||0)>1)q.push(nb.P1+' joueurs 1ers ex æquo');if((nb.P2||0)>1)q.push(nb.P2+' joueurs 2es ex æquo');if((nb.P3||0)>1)q.push(nb.P3+' joueurs 3es ex æquo');
    if(!nb.P1&&(nb.P2||nb.P3))q.push('pas de 1er');if(nb.P1&&!nb.P2&&nb.P3)q.push('pas de 2e');
    if(q.length&&!confirm('Podium de la soirée : '+q.join(', ')+'. C’est bien ça ?'))return}
  var avant=D.points.filter(function(p){return p.epreuve===id&&actifs[p.joueur]}).length;
  if(lignes.length<avant&&!confirm('Attention : cette épreuve a aujourd’hui '+avant+' résultat'+(avant>1?'s':'')+', et vous allez en enregistrer '+lignes.length+'. '+(avant-lignes.length)+' résultat'+(avant-lignes.length>1?'s seront effacés':' sera effacé')+'. Continuer ?'))return;
  dire('res-msg','Enregistrement…');
  occupe($('res-ok'),B.rpc('orga_points',{p_mdp:MDP,p_epreuve:id,p_lignes:lignes,p_vu:e.maj||null})).then(function(){
    var fin=$('res-fin').checked;
    if(fin===!!e.cloturee)return;
    return B.rpc('orga_epreuve',{p_mdp:MDP,p_id:e.id,p_type:e.type,p_titre:e.titre,p_jour:e.jour,p_quand:e.quand,p_detail:e.detail,p_ordre:e.ordre,p_cloturee:fin})
  }).then(recharger).then(function(){peindreResultats(id);dire('res-msg','Enregistré : '+lignes.length+' résultat'+(lignes.length>1?'s':'')+'. Le classement est à jour.')})
  .catch(function(x){dire('res-msg',x.message,true)})}
function creerEpreuve(){
  var type=$('neuf-type').value,titre=$('neuf-titre').value.trim(),jour=$('neuf-jour').value||null,quand=$('neuf-quand').value.trim();
  if(!titre){dire('res-msg','Donnez un titre à l’épreuve.',true);return}
  var max=D.epreuves.reduce(function(m,e){return Math.max(m,e.ordre)},0);
  occupe($('neuf-ok'),B.rpc('orga_epreuve',{p_mdp:MDP,p_id:null,p_type:type,p_titre:titre,p_jour:jour,p_quand:quand,p_detail:$('neuf-detail').value.trim(),
    p_ordre:ordreDe(jour,type==='jalon'?max+1:ordreDe(isoJour(),max+1)),p_cloturee:false})).then(function(id){return recharger().then(function(){
      $('neuf-titre').value='';$('neuf-jour').value='';$('neuf-quand').value='';$('neuf-detail').value='';
      peindreResultats(type==='jalon'?'':id);dire('res-msg','Épreuve créée.')})}).catch(function(x){dire('res-msg',x.message,true)})}

/* ---------- joueurs ---------- */
function majJoueur(j,ch){return B.rpc('orga_joueur',{p_mdp:MDP,p_id:j.id,p_nom:ch.nom!=null?ch.nom:j.nom,
  p_capitaine:ch.capitaine!=null?ch.capitaine:j.capitaine,p_actif:ch.actif!=null?ch.actif:j.actif})
  .then(recharger).then(function(){peindreJoueurs();dire('jou-msg','Enregistré : '+(ch.nom||j.nom)+'.')}).catch(function(x){dire('jou-msg',clair(x),true)})}
function nbRes(j){return D.points.filter(function(p){return p.joueur===j.id}).length}
function peindreJoueurs(){
  var h=$('jou-liste');h.textContent='';$('jou-nb').textContent=D.joueurs.length+' joueurs';
  D.joueurs.forEach(function(j){var l=el('div','sais large');var n=el('span','n',j.nom);if(!j.actif)n.appendChild(el('small',null,'retiré'));l.appendChild(n);
    var c=el('div','choix');
    var b1=el('button','petit'+(j.capitaine?' on':''),'Capitaine');b1.type='button';b1.addEventListener('click',function(){
      if(confirm(j.capitaine?('Retirer le brassard de '+j.nom+' ? Il revient dans le classement.'):('Faire de '+j.nom+' un capitaine ? Il sort du classement : sa place est acquise.')))majJoueur(j,{capitaine:!j.capitaine})});
    var b2=el('button','petit','Renommer');b2.type='button';b2.addEventListener('click',function(){var v=prompt('Nom affiché (Prénom NOM)',j.nom);if(v&&v.trim())majJoueur(j,{nom:v.trim()})});
    var b3=el('button','petit'+(j.actif?'':' on'),j.actif?'Retirer':'Remettre');b3.type='button';b3.addEventListener('click',function(){var n=nbRes(j);
      if(!j.actif||confirm('Retirer '+j.nom+' ? Il n’apparaît plus au classement'+(n?' ; ses '+n+' résultat'+(n>1?'s sont gardés et reviennent':' est gardé et revient')+' si on le remet.':'.')))majJoueur(j,{actif:!j.actif})});
    c.appendChild(b1);c.appendChild(b2);c.appendChild(b3);l.appendChild(c);h.appendChild(l)})}
function ajouterJoueur(){var v=$('jou-nom').value.trim();if(!v){dire('jou-msg','Écrivez un nom.',true);return}
  B.rpc('orga_joueur',{p_mdp:MDP,p_id:null,p_nom:v,p_capitaine:false,p_actif:true}).then(recharger)
  .then(function(){$('jou-nom').value='';peindreJoueurs();dire('jou-msg',v+' est ajouté.')})
  .catch(function(x){dire('jou-msg',clair(x),true)})}

/* ---------- agenda ---------- */
function peindreAgenda(){
  var h=$('age-liste');h.textContent='';
  D.epreuves.forEach(function(e){
    var b=el('div','bloc');b.appendChild(el('div','k',TYPES[e.type]||e.type));
    function champ(lab,type,val){var l=el('label',null,lab),i=el(type==='area'?'textarea':'input');if(type!=='area')i.type=type;i.value=val||'';l.appendChild(i);b.appendChild(l);return i}
    var t=champ('Titre','text',e.titre),j=champ('Date précise (si elle est fixée)','date',e.jour),q=champ('Sinon, ce qu’on affiche (ex. Fin janvier 2027)','text',e.quand),d=champ('Détail','area',e.detail);
    var lf=el('label'),cf=el('input');cf.type='checkbox';cf.checked=!!e.cloturee;lf.appendChild(cf);lf.appendChild(document.createTextNode(' Terminée'));b.appendChild(lf);
    var r=el('div','rang'),ok=el('button','petit on','Enregistrer'),sup=el('button','petit danger','Supprimer');ok.type='button';sup.type='button';
    ok.addEventListener('click',function(){B.rpc('orga_epreuve',{p_mdp:MDP,p_id:e.id,p_type:e.type,p_titre:t.value.trim(),p_jour:j.value||null,p_quand:q.value.trim(),
      p_detail:d.value.trim(),p_ordre:ordreDe(j.value||null,e.ordre),p_cloturee:cf.checked}).then(recharger).then(function(){dire('age-msg','Enregistré : '+t.value.trim()+'.')})
      .catch(function(x){dire('age-msg',x.message,true)})});
    sup.addEventListener('click',function(){var n=D.points.filter(function(p){return p.epreuve===e.id}).length;
      if(!confirm('Supprimer « '+e.titre+' »'+(n?' et les points de '+n+' joueur'+(n>1?'s':''):'')+' ?'))return;
      B.rpc('orga_supprimer_epreuve',{p_mdp:MDP,p_id:e.id}).then(recharger).then(function(){peindreAgenda();dire('age-msg','Supprimé.')}).catch(function(x){dire('age-msg',x.message,true)})});
    r.appendChild(ok);r.appendChild(sup);b.appendChild(r);h.appendChild(b)})}

document.addEventListener('DOMContentLoaded',function(){
  $('porte-f').addEventListener('submit',function(e){e.preventDefault();entrer($('porte-mdp').value)});
  ['res','jou','age'].forEach(function(k){$('o-'+k).addEventListener('click',function(){onglet(k)})});
  $('res-ep').addEventListener('change',choisirEpreuve);
  $('res-ok').addEventListener('click',enregistrerPoints);
  $('neuf-ok').addEventListener('click',creerEpreuve);
  $('jou-f').addEventListener('submit',function(e){e.preventDefault();ajouterJoueur()});
  $('sortir').addEventListener('click',function(){try{localStorage.removeItem(CLE)}catch(e){};location.reload()});
  $('premiere-f').addEventListener('submit',function(e){e.preventDefault();premiere($('premiere-mdp').value)});
  $('changer').addEventListener('click',changer);
  var m=null;try{m=localStorage.getItem(CLE)}catch(e){}
  if(!B.branche()){dire('porte-msg','La base n’est pas encore branchée.',true);return}
  B.rpc('orga_etat',{}).then(function(pose){
    if(!pose){$('porte-f').hidden=true;
      if(JETON)$('premiere-f').hidden=false;
      else{$('ferme').hidden=false}
      return}
    if(m)entrer(m,true)}).catch(function(e){dire('porte-msg',e.message,true)});
});
})();
