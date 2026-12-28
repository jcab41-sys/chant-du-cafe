// Prise de commande et caisse (espace gérant, toute l'équipe)
// Firestore : site/tables {lieux: [{id, nom, tables}]} et commandes/{lieu_table} {le, lieuId, lieu, table, tours}
// Une seule commande ouverte par table ; chaque envoi (commande puis ajouts) est un « tour ».
const $ = id => document.getElementById(id);
const {esc, prix} = CDC;
const LIEUX_DEPART = ['Salle', 'Terrasse', 'Espace coworking', 'Étage'].map((nom, i) => ({id: 'l' + i, nom, tables: []}));
const nouvelId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const vide = () => ({table: null, mod: null, theme: null, panier: {}, envoi: null});

let F, db, toast, messageErreur, arrets = [], occupe = false, connus = null, audio;
let lieux = [], themes = [], commandes = [], lieuId = null, edit = false, st = vide();

const lieuDe = id => lieux.find(l => l.id === id);
const idCmd = (l, t) => `${l}_${encodeURIComponent(t)}`;
const enCours = t => commandes.find(c => c.id === idCmd(lieuId, t));
const nomDe = c => `${lieuDe(c.lieuId)?.nom || c.lieu} · Table ${c.table}`;
const ou = () => st.mod ? nomDe(st.mod.cmd) : `${lieuDe(lieuId)?.nom} · Table ${st.table}`;
const total = ls => ls.reduce((s, l) => s + l.q * l.p, 0);
const totalCmd = c => total(c.tours.flatMap(t => t.lignes));
const heure = ms => { const d = new Date(ms), h = d.toLocaleTimeString('fr-FR', {hour: '2-digit', minute: '2-digit'});
  return d.toDateString() === new Date().toDateString() ? h : d.toLocaleDateString('fr-FR', {day: '2-digit', month: '2-digit'}) + ' ' + h; };
const cle = (theme, a) => theme.titre + '|' + a.nom;
const lignes = () => Object.entries(st.panier).filter(([, l]) => l.q > 0).map(([k, l]) => ({k, ...l}));
const htmlLignes = ls => ls.map(l => `<li><span>${Number(l.q)} × ${esc(l.n)}</span><span>${prix(l.q * l.p)}</span></li>`).join('');
const htmlTours = c => c.tours.map((t, i) => `<div class="cm-tour"><div class="cm-haut"><span>${i ? '➕ Ajout de' : 'Commande de'} ${heure(t.le)}${t.modif ? ` · ✏️ modifiée à ${heure(t.modif)}` : ''}</span>
  <button class="cm-lien" data-mod="${esc(c.id)}" data-tour="${esc(t.id)}">✏️ Modifier</button></div><ul>${htmlLignes(t.lignes)}</ul>${t.note ? `<p class="cm-mot">📝 ${esc(t.note)}</p>` : ''}</div>`).join('');

// ---------- Affichage ----------
function rendreOu() {
  const L = lieuDe(lieuId);
  const puces = `<div class="cm-lieux">${lieux.map(l => `<button data-l="${esc(l.id)}" class="${l.id === lieuId ? 'on' : ''}">${esc(l.nom)}</button>`).join('')}</div>`;
  if (edit) {
    $('cmOu').innerHTML = puces + '<div class="cm-edit">' + (L ? `<b>Nom de l'endroit</b><form data-f="renom"><input id="cmRenom" maxlength="30" value="${esc(L.nom)}" aria-label="Nom de l'endroit" autocomplete="off"><button>Renommer</button></form>
      <b>Tables : ${esc(L.nom)}</b><p class="note" style="margin:2px 0 8px">${L.tables.length ? 'Touche une table pour l\'enlever.' : 'Aucune table pour l\'instant : ajoute-les ci-dessous.'}</p>
      <div class="cm-tables">${L.tables.map(t => `<button data-x="${esc(t)}" aria-label="Enlever la table ${esc(t)}">${esc(t)} ✕</button>`).join('')}</div>
      <form data-f="table"><input id="cmTable" maxlength="12" placeholder="N° (vide = le suivant)" aria-label="Numéro de la nouvelle table" autocomplete="off"><button>+ Table</button></form>
      <button class="cm-sup" data-sl>🗑 Supprimer l'endroit « ${esc(L.nom)} »</button>` : '<b>Ajoute un premier endroit</b>') +
      `<form data-f="lieu"><input id="cmLieu" maxlength="30" placeholder="Nouvel endroit" aria-label="Nom du nouvel endroit" autocomplete="off"><button>+ Endroit</button></form>
      <button class="btn or" data-e>Terminé</button></div>`;
  } else if (st.mod) {
    $('cmOu').innerHTML = `<div class="cm-choix modif"><b>✏️ Modification · ${esc(ou())}</b><button class="cm-lien" data-an>Annuler</button></div>`;
  } else if (st.table) {
    const c = enCours(st.table);
    $('cmOu').innerHTML = `<div class="cm-choix"><b>${esc(ou())}</b><button class="cm-lien" data-c>Changer</button></div>` +
      (c ? `<div class="cm-deja"><b>Déjà commandé · ${prix(totalCmd(c))}</b>${htmlTours(c)}<p class="note">Ils recommandent ? Choisis les produits dessous : ils s'ajoutent à cette commande.</p></div>` : '');
  } else {
    $('cmOu').innerHTML = puces + `<div class="cm-tables">${(L ? L.tables : []).map(t => `<button data-t="${esc(t)}" class="${enCours(t) ? 'occ' : ''}">${esc(t)}</button>`).join('')}</div>
      ${L && !L.tables.length ? '<p class="note">Pas encore de table ici : ajoute-les avec le bouton ⚙️.</p>' : ''}
      ${L?.tables.some(enCours) ? '<p class="note">Table soulignée = commande en cours. Touche-la pour modifier ou ajouter.</p>' : ''}
      <button class="cm-lien" data-e style="margin-top:10px">⚙️ Modifier endroits et tables</button>`;
  }
}
function rendreProduits() {
  const nb = t => t.articles.reduce((n, a) => n + (st.panier[cle(t, a)]?.q || 0), 0);
  const t = themes[st.theme];
  if (!t) {
    $('cmProduits').innerHTML = '<div class="tuiles">' + themes.map((x, i) => `<button class="tuile" data-th="${i}">${nb(x) ? `<span class="cm-pris">${nb(x)}</span>` : ''}
      <span class="ic">${CDC.iconeTheme(x)}</span><b>${esc(x.titre)}</b><small>${x.articles.length} choix</small></button>`).join('') + '</div>';
    return;
  }
  const nom = x => `${CDC.iconeTheme(x)} ${esc(x.titre)}${nb(x) ? ' · ' + nb(x) : ''}`;
  $('cmProduits').innerHTML = `<div class="cm-chips">${themes.map((x, i) => `<button data-th="${i}" class="${x === t ? 'on' : ''}">${nom(x)}</button>`).join('')}</div>
    <div class="cm-nav"><select id="cmMenu" aria-label="Choisir un thème">${themes.map((x, i) => `<option value="${i}"${x === t ? ' selected' : ''}>${nom(x)}</option>`).join('')}</select><button class="retourTheme" data-th="">‹ Tuiles</button></div>
    <div class="cm-arts">${t.articles.map((a, i) => { const q = st.panier[cle(t, a)]?.q || 0, off = a.epuise ? 'disabled' : ''; return `<div class="cm-art ${q ? 'on' : ''} ${off}">
      <button class="n" data-p="${i}" ${off}><b>${esc(a.nom)}</b><small>${prix(a.prix)}${a.epuise ? ' · épuisé' : ''}</small></button>
      <span class="cm-pas"><button data-m="${i}" aria-label="Moins">−</button><output>${q}</output><button class="plus" data-p="${i}" ${off} aria-label="Plus">+</button></span></div>`; }).join('')}</div>`;
  const ch = $('cmProduits').firstElementChild, on = ch.querySelector('.on');
  ch.scrollLeft = on.offsetLeft - ch.offsetLeft - 40;
}
function rendrePanier() {
  const ls = lignes(), n = ls.reduce((s, l) => s + l.q, 0), b = $('cmEnvoyer');
  const existe = new Set(themes.flatMap(t => t.articles.map(a => cle(t, a))));
  $('cmPanier').hidden = (!n && !st.mod) || edit;
  // un article retiré de la carte depuis : on peut encore l'enlever d'ici
  $('cmLignes').innerHTML = ls.map(l => `<li><span>${Number(l.q)} × ${esc(l.n)}${existe.has(l.k) ? '' : ` <button class="cm-ote" data-ote="${esc(l.k)}">✕ enlever</button>`}</span><span>${prix(l.q * l.p)}</span></li>`).join('');
  $('cmResume').textContent = `${st.table || st.mod ? ou() : 'Table ?'} · ${n} produit${n > 1 ? 's' : ''}`;
  $('cmTotal').textContent = prix(total(ls));
  b.disabled = occupe || !(st.mod || (st.table && n));
  b.textContent = occupe ? 'Envoi…' : st.mod ? (n ? '✅ Enregistrer la modification' : '🗑 Tout enlever') : !st.table ? 'Choisis d\'abord la table'
    : enCours(st.table) ? '➕ Ajouter à la commande' : '✅ Envoyer la commande';
}
function rendreCaisse() {
  $('cmCommandes').innerHTML = commandes.map(c => `<div class="cm-cmd"><h3>${esc(nomDe(c))}</h3>${htmlTours(c)}
    <div class="cm-tot"><span>Total</span><span>${prix(totalCmd(c))}</span></div>
    <button class="btn vert" data-paye="${esc(c.id)}">✔ Table payée</button></div>`).join('') || '<p class="note" style="text-align:center;padding:20px 0">Aucune commande en attente.</p>';
  for (const id of ['nbCmd', 'nbCaisse']) { $(id).textContent = commandes.length; $(id).hidden = !commandes.length; }
}
const rendre = () => { rendreOu(); rendreProduits(); rendrePanier(); };
function onglet(caisse) {
  $('p-cmd').classList.toggle('caisse', caisse);
  $('cmOngPrise').classList.toggle('on', !caisse); $('cmOngCaisse').classList.toggle('on', caisse);
}
function vider() { st = vide(); $('cmNote').value = ''; }

// ---------- Enregistrement ----------
const lire = async (tr, ref) => { const s = await tr.get(ref); return s.exists() ? JSON.parse(s.data().json) : null; };
const ecrire = (tr, ref, v) => tr.set(ref, {json: JSON.stringify(v)});
class Info extends Error {}
// Une seule action à la fois ; en cas d'échec rien n'est perdu à l'écran
async function action(f) {
  if (occupe) return;
  if (!navigator.onLine) return toast('Pas de connexion Internet : réessaie dans un instant', 5000);
  occupe = true; rendrePanier();
  try { await f(); }
  catch (e) { toast(e instanceof Info ? e.message : e.code === 'unavailable' ? 'Connexion coupée : réessaie' : messageErreur(e), 6000); }
  finally { occupe = false; rendre(); }
}
const majLieux = f => F.runTransaction(db, async tr => {
  const ref = F.doc(db, 'site/tables'), d = await lire(tr, ref), ls = d ? d.lieux : structuredClone(LIEUX_DEPART);
  f(ls); ecrire(tr, ref, {lieux: ls}); return ls;
}).then(ls => { lieux = ls; });

async function envoyer() {
  const ls = lignes(), nom = ou(), note = $('cmNote').value.trim(), mod = st.mod;
  if (mod && !ls.length && !await CDC.demander(`${nom} : enlever tous ces produits de la commande ?`, 'Oui, enlever', {danger: true})) return;
  const L = lieuDe(lieuId), table = st.table;
  st.envoi ||= nouvelId();   // gardé si on réessaie : jamais deux fois le même envoi
  const envoi = st.envoi;
  action(async () => {
    const ref = F.doc(db, 'commandes', mod ? mod.cmd.id : idCmd(L.id, table));
    const msg = await F.runTransaction(db, async tr => {
      const c = await lire(tr, ref);
      if (mod) {
        const t = c?.tours.find(x => x.id === mod.tour);
        if (!t) throw new Info(`${nom} : cette commande vient d'être supprimée`);
        if (JSON.stringify(t) !== mod.avant) throw new Info(`${nom} : un collègue vient de la modifier. Annule et recommence`);
        if (ls.length) Object.assign(t, {lignes: ls, note, modif: Date.now()});
        else c.tours = c.tours.filter(x => x !== t);
        if (c.tours.length) ecrire(tr, ref, c); else tr.delete(ref);
        return ls.length ? 'commande modifiée' : 'produits enlevés';
      }
      const t = {id: envoi, le: Date.now(), note, lignes: ls};
      const cmd = c || {le: t.le, lieuId: L.id, lieu: L.nom, table, tours: []};
      const i = cmd.tours.findIndex(x => x.id === envoi);
      if (i < 0) cmd.tours.push(t); else cmd.tours[i] = t;
      ecrire(tr, ref, cmd);
      return cmd.tours.length > 1 ? 'ajout envoyé' : 'commande envoyée';
    });
    vider(); toast(`✔ ${nom} : ${msg}`);
  });
}
function modifier(id, tour) {
  if (st.mod || lignes().length) { onglet(false); return toast('Termine d\'abord la commande en cours'); }
  const cmd = commandes.find(c => c.id === id), t = cmd?.tours.find(x => x.id === tour); if (!t) return;
  st = {...vide(), mod: {cmd, tour, avant: JSON.stringify(t)}, panier: Object.fromEntries(t.lignes.map(({k, ...l}) => [k, l]))};
  const i = themes.findIndex(x => x.articles.some(a => cle(x, a) === t.lignes[0].k)); st.theme = i < 0 ? null : i;
  $('cmNote').value = t.note || ''; edit = false; onglet(false); rendre(); scrollTo(0, 0);
}
async function payer(id) {
  const c = commandes.find(x => x.id === id); if (!c) return;
  if (!await CDC.demander(`${nomDe(c)} : ${prix(totalCmd(c))}\n\nVoulez-vous supprimer la commande ?`, 'Oui, supprimer', {danger: true})) return;
  const vu = JSON.stringify(c.tours);
  action(async () => {
    await F.runTransaction(db, async tr => {
      const ref = F.doc(db, 'commandes', id), x = await lire(tr, ref);
      if (x && JSON.stringify(x.tours) !== vu) throw new Info(`${nomDe(c)} : la commande vient de changer, vérifie le total`);
      if (x) tr.delete(ref);
    });
    toast(`${nomDe(c)} : commande supprimée`);
  });
}

// ---------- Actions ----------
function brancher() {
  $('cmOngPrise').onclick = () => onglet(false); $('cmOngCaisse').onclick = () => onglet(true);
  $('cmOu').onclick = async e => {
    const b = e.target.closest('button'); if (!b || b.form) return; const d = b.dataset, L = lieuDe(lieuId);
    if (d.mod) return modifier(d.mod, d.tour);
    if ('an' in d) vider();
    else if (d.l) { lieuId = d.l; st.table = null; }
    else if (d.t) st.table = d.t;
    else if ('c' in d) st.table = null;
    else if ('e' in d) { edit = !edit; st.table = null; }
    else if (d.x) { if (enCours(d.x)) return toast('Cette table a une commande en cours');
      return action(() => majLieux(ls => { const l = ls.find(x => x.id === L.id); if (l) l.tables = l.tables.filter(t => t !== d.x); })); }
    else if ('sl' in d) { if (L.tables.some(enCours)) return toast('Cet endroit a une commande en cours');
      if (!await CDC.demander(`Supprimer l'endroit « ${L.nom} » et ses ${L.tables.length} tables ?`, 'Oui, supprimer', {danger: true})) return;
      return action(async () => { await majLieux(ls => { const i = ls.findIndex(x => x.id === L.id); if (i >= 0) ls.splice(i, 1); }); lieuId = lieux[0]?.id; }); }
    rendre();
  };
  $('cmOu').onsubmit = e => {
    e.preventDefault(); const f = e.target.dataset.f, id = lieuId; let v = e.target.querySelector('input').value.trim();
    if (!v && f !== 'table') return toast('Écris le nom de l\'endroit');
    action(async () => {
      let nouveau = id;
      await majLieux(ls => {
        const L = ls.find(x => x.id === id);
        if (f === 'table') {
          if (!L) throw new Info('Cet endroit n\'existe plus');
          const n = v || String(Math.max(0, ...ls.flatMap(l => l.tables).map(t => parseInt(t, 10) || 0)) + 1);
          if (L.tables.includes(n)) throw new Info(`La table ${n} existe déjà ici`);
          L.tables.push(n); L.tables.sort((a, b) => a.localeCompare(b, 'fr', {numeric: true})); return;
        }
        if (ls.some(l => !(f === 'renom' && l === L) && l.nom.toLowerCase() === v.toLowerCase())) throw new Info('Cet endroit existe déjà');
        if (f === 'renom') { if (L) L.nom = v; } else { nouveau = nouvelId(); ls.push({id: nouveau, nom: v, tables: []}); }
      });
      lieuId = nouveau; if (f === 'renom') { rendreCaisse(); toast(`Endroit renommé : ${v}`); }
    }).then(() => { if (f === 'table') $('cmTable')?.focus(); });
  };
  $('cmProduits').onchange = e => { if (e.target.id === 'cmMenu') { st.theme = +e.target.value; rendreProduits(); $('cmMenu').focus(); } };
  $('cmProduits').onclick = e => {
    const b = e.target.closest('button'); if (!b || occupe) return; const d = b.dataset;
    if (d.th !== undefined) st.theme = d.th === '' ? null : +d.th;
    else {
      const t = themes[st.theme], a = t.articles[d.p ?? d.m], k = cle(t, a), l = st.panier[k] ||= {n: a.nom, p: Number(a.prix), q: 0};
      l.q = Math.max(0, l.q + (d.p !== undefined ? 1 : -1)); if (!l.q) delete st.panier[k];
    }
    rendreProduits(); rendrePanier();
  };
  $('cmLignes').onclick = e => { const k = e.target.dataset.ote; if (k) { delete st.panier[k]; rendrePanier(); } };
  $('cmEnvoyer').onclick = envoyer;
  $('cmCommandes').onclick = e => { const d = e.target.closest('button')?.dataset; if (d?.mod) modifier(d.mod, d.tour); else if (d?.paye) payer(d.paye); };
  // les navigateurs n'autorisent le son qu'après un premier appui sur la page
  document.addEventListener('pointerdown', () => { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); });
}
function sonner() {
  if (!audio) return;
  [880, 1175].forEach((f, i) => { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .18;
    o.frequency.value = f; g.gain.setValueAtTime(.25, t); g.gain.exponentialRampToValueAtTime(.001, t + .35);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .35); });
}
const caisseVisible = () => $('p-cmd').classList.contains('active') && $('cmCaisse').offsetParent !== null;

export function arreterCommandes() { arrets.forEach(f => f()); arrets = []; connus = null; }
export function demarrerCommandes(o) {
  arreterCommandes(); if (!F) { ({F, db, toast, messageErreur} = o); brancher(); }
  vider(); edit = false;
  const err = e => { $('cmErreur').hidden = false; $('cmErreur').textContent = 'Commandes : ' + messageErreur(e); };
  const ecouter = (ref, f) => arrets.push(F.onSnapshot(ref, f, err));
  const val = s => s.exists() ? JSON.parse(s.data().json) : null;
  ecouter(F.doc(db, 'site/carte'), s => { themes = (val(s)?.categories || []).map(c => ({...c, articles: c.articles || []})); rendreProduits(); rendrePanier(); });
  ecouter(F.doc(db, 'site/tables'), s => { lieux = val(s)?.lieux || structuredClone(LIEUX_DEPART); if (!lieuDe(lieuId)) { lieuId = lieux[0]?.id; if (!st.mod) st.table = null; }
    if (!edit || !document.activeElement?.closest('#cmOu form')) rendreOu(); rendrePanier(); rendreCaisse(); });
  ecouter(F.collection(db, 'commandes'), s => {
    commandes = s.docs.map(d => ({id: d.id, ...JSON.parse(d.data().json)})).sort((a, b) => a.le - b.le);
    const vus = new Set(commandes.flatMap(c => c.tours.map(t => t.id + (t.modif || ''))));
    if (connus && caisseVisible() && [...vus].some(x => !connus.has(x))) sonner();
    connus = vus; $('cmErreur').hidden = true;
    if (!edit) rendreOu(); rendrePanier(); rendreCaisse();
  });
  if (['#commandes', '#caisse'].includes(location.hash)) { document.querySelector('.menu [data-p=cmd]').click(); onglet(location.hash === '#caisse'); }
}
