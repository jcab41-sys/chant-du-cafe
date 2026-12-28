// Fonctions partagées entre l'appli client (index.html) et l'espace gérant (gerant.html)

const CDC = {
  prix(p) { return Number(p).toFixed(2).replace('.', ',') + ' €'; },

  esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  },

  // Cellule CSV ; l'apostrophe empêche Excel d'exécuter une « formule » glissée dans un nom
  csv(v) { v = String(v ?? ''); return '"' + (/^[=+\-@\t\r]/.test(v) ? "'" : '') + v.replace(/"/g, '""') + '"'; },

  // Fenêtre de question aux couleurs du café (celle du navigateur affiche l'adresse du site).
  // Renvoie true / false, ou avec « champ » le texte écrit (null si annulé).
  demander(question, oui = 'Oui', {champ, danger} = {}) {
    if (document.querySelector('dialog.question')) return Promise.resolve(champ === undefined ? false : null);
    const d = document.createElement('dialog'); d.className = 'question';
    d.innerHTML = `<form method="dialog"><p>${CDC.esc(question)}</p>${champ === undefined ? '' : `<input value="${CDC.esc(champ)}" aria-label="${CDC.esc(question)}">`}
      <div><button type="button" class="non">${champ === undefined ? 'Non' : 'Annuler'}</button><button value="oui" class="oui${danger ? ' danger' : ''}">${CDC.esc(oui)}</button></div></form>`;
    document.body.appendChild(d); d.querySelector('.non').onclick = () => d.close('');
    d.showModal(); (d.querySelector('input') || d.querySelector('.non')).focus();
    return new Promise(ok => d.addEventListener('close', () => { const r = d.returnValue === 'oui', v = d.querySelector('input')?.value; d.remove(); ok(champ === undefined ? r : r ? v : null); }));
  },

  // Carte : depuis Firebase si configuré (avec copie locale pour le hors-ligne), sinon carte.json
  async chargerCarte() {
    const cfg = window.FIREBASE_CONFIG;
    if (cfg && cfg.projectId) {
      try {
        const c = await CDC.carteFirebase(cfg.projectId);
        try { localStorage.setItem('cdc_carte', JSON.stringify(c)); } catch (e) {}
        return c;
      } catch (e) {
        const s = localStorage.getItem('cdc_carte'); if (s) return JSON.parse(s);
      }
    }
    const base = (document.querySelector('script[src*="commun.js"]') || {}).src || location.href;
    const r = await fetch(new URL('carte.json', base).href + '?t=' + Date.now(), {cache: 'no-store'});
    if (!r.ok) throw new Error('carte introuvable');
    return r.json();
  },

  // Chaque document Firestore contient un champ texte « json »
  async carteFirebase(projet) {
    const base = `https://firestore.googleapis.com/v1/projects/${projet}/databases/(default)/documents`;
    const lire = async chemin => {
      const r = await fetch(`${base}/${chemin}`);
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('Firebase ' + r.status);
      return JSON.parse((await r.json()).fields.json.stringValue);
    };
    const [carte, infos, modo, fid, options] = await Promise.all(['site/carte', 'site/infos', 'site/infosModo', 'site/fidelite', 'site/options'].map(lire));
    if (!carte) throw new Error('carte vide');
    let photos = [];
    try {
      const r = await fetch(`${base}/photos?pageSize=100`);
      if (r.ok) photos = ((await r.json()).documents || []).map(d => JSON.parse(d.fields.json.stringValue))
        .sort((a, b) => (a.ordre || 0) - (b.ordre || 0)).map(p => ({src: p.data, legende: p.legende}));
    } catch (e) {}
    let vrac = [];
    try {
      const r = await fetch(`${base}/vrac?pageSize=200`);
      if (r.ok) vrac = ((await r.json()).documents || []).map(d => JSON.parse(d.fields.json.stringValue)).sort((a, b) => (a.ordre || 0) - (b.ordre || 0));
    } catch (e) {}
    return {options: options || {}, vrac, infos: {...(infos || {}), ...(modo || {})}, fidelite: fid || {tampons: 10},
      categories: carte.categories || [], instagramPosts: carte.instagramPosts || [], photos};
  },

  // ---------- base64url ----------
  b64u(buf) {
    let s = ''; new Uint8Array(buf).forEach(b => s += String.fromCharCode(b));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  deb64u(str) {
    str = str.replace(/-/g, '+').replace(/_/g, '/'); while (str.length % 4) str += '=';
    return Uint8Array.from(atob(str), c => c.charCodeAt(0));
  },

  // ---------- Les deux cartes de fidélité ----------
  // C = consommations, S = thé / café en sachet ou vrac
  CARTES: ['C', 'S'],
  cartesFid(f) {
    f = f || {};
    const def = {
      C: {nom: 'Consommations', tampons: 10, recompense: '1 consommation offerte'},
      S: {nom: 'Thé / café en sachet ou vrac', tampons: 10, recompense: '1 sachet de 250 g offert'}
    };
    const c = f.cartes || {};
    // ancien format (une seule carte) : il devient la carte Consommations
    if (!f.cartes && f.tampons) c.C = {tampons: f.tampons, recompense: f.recompense};
    const res = {};
    for (const k of CDC.CARTES) {
      const x = c[k] || {};
      res[k] = {nom: x.nom || def[k].nom, tampons: Math.max(1, parseInt(x.tampons, 10) || def[k].tampons), recompense: x.recompense || def[k].recompense};
    }
    return res;
  },
  autreCarte: k => k === 'C' ? 'S' : 'C',

  // ---------- Thèmes de la carte : icônes ----------
  ICONES: ['☕', '🍵', '🧊', '🥤', '🧃', '🍫', '🥛', '🍋', '🍽️', '🥪', '🥗', '🍳', '🧇', '🥞', '🍰', '🧁', '🍪', '🥐', '🍩', '🍨', '🍦', '🍓', '🍷', '🍺', '🎁', '⭐'],
  iconeTheme(c) {
    if (c.icone) return CDC.esc(c.icone);
    const t = (c.titre || '').toLowerCase();
    return /chaud/.test(t) ? '☕' : /froid/.test(t) ? '🧊' : /gourmand/.test(t) ? '🍫' : /formule|midi|menu/.test(t) ? '🍽️'
      : /sucr|dessert|glace/.test(t) ? '🍨' : /gaufre|sal/.test(t) ? '🧇' : /crêpe|crepe/.test(t) ? '🥞' : /thé|the/.test(t) ? '🍵' : '⭐';
  },

  // ---------- Options activables (espace gérant → Options) ----------
  ALLERGENES: ['Gluten', 'Crustacés', 'Œufs', 'Poissons', 'Arachides', 'Soja', 'Lait', 'Fruits à coque',
    'Céleri', 'Moutarde', 'Sésame', 'Sulfites', 'Lupin', 'Mollusques'],
  options(o) {
    o = o || {};
    const d = {
      message: {actif: false, titre: '', texte: '', id: ''},
      platDuJour: {actif: false, titre: '', description: '', prix: 0, photo: ''},
      anniversaire: {actif: false, cadeau: '1 boisson offerte', jours: 7},
      parrainage: {actif: false},
      allergenes: {actif: false},
      vrac: {actif: false},
      avis: {actif: false, lien: ''},
      wifi: {actif: true, reseau: 'le-chant-du-cafe', motdepasse: 'lechantducafe'},
      idees: {actif: false},
      animation: {actif: false, theme: 'noel', nouvelAn: 15}
    };
    for (const k in d) d[k] = {...d[k], ...(o[k] || {})};
    return d;
  },

  // ---------- Codes fidélité signés ----------
  // Format du QR : CDC2|horodatage|carte(C/S)|action(T=tampon, R=récompense, X=déplacer vers l'autre carte, A=cadeau anniversaire)|nombre|code unique|signature
  ALGO: {name: 'ECDSA', namedCurve: 'P-256'},
  SIGN: {name: 'ECDSA', hash: 'SHA-256'},
  VALIDITE_S: 120,

  async signer(clePrivee, carte, action, nombre) {
    const t = Math.floor(Date.now() / 1000);
    const n = CDC.b64u(crypto.getRandomValues(new Uint8Array(6)));
    const msg = `${t}|${carte}|${action}|${nombre}|${n}`;
    const sig = await crypto.subtle.sign(CDC.SIGN, clePrivee, new TextEncoder().encode(msg));
    return `CDC2|${msg}|${CDC.b64u(sig)}`;
  },

  // Renvoie {carte, action, nombre, code} si le QR est authentique et récent, sinon lève une erreur lisible
  async verifier(texte, clePubliqueJwk) {
    const p = String(texte).trim().split('|');
    if (p.length !== 7 || p[0] !== 'CDC2') throw new Error("Ce QR code n'est pas un code fidélité du Chant du café.");
    if (!clePubliqueJwk) throw new Error("La fidélité n'est pas encore activée par le café.");
    const [, t, carte, action, nombre, n, sig] = p;
    const cle = await crypto.subtle.importKey('jwk', clePubliqueJwk, CDC.ALGO, false, ['verify']);
    const ok = await crypto.subtle.verify(CDC.SIGN, cle, CDC.deb64u(sig), new TextEncoder().encode(`${t}|${carte}|${action}|${nombre}|${n}`));
    if (!ok) throw new Error('Code non valide.');
    if (Math.abs(Date.now() / 1000 - Number(t)) > CDC.VALIDITE_S) throw new Error('Code expiré : demande un nouveau QR code au comptoir.');
    if (!CDC.CARTES.includes(carte) || !'TRXA'.includes(action)) throw new Error('Code inconnu.');
    return {carte, action, nombre: Math.max(1, Math.min(10, parseInt(nombre, 10) || 1)), code: n};
  },

  // ---------- Boîte à idées ----------
  CATEGORIES_IDEES: {appli: '📱 L\'appli', magasin: '🏠 Le café, la boutique', service: '🤝 Le service', menu: '🍰 Une idée pour la carte', autre: '💬 Autre'},
  async envoyerIdee(projet, i) {
    const url = `https://firestore.googleapis.com/v1/projects/${projet}/databases/(default)/documents/idees`;
    const corps = {fields: {nom: {stringValue: i.nom}, email: {stringValue: i.email}, categorie: {stringValue: i.categorie},
      texte: {stringValue: i.texte}, mailing: {booleanValue: !!i.mailing}, date: {timestampValue: new Date().toISOString()}}};
    const rep = await fetch(url, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(corps)});
    if (!rep.ok) throw new Error('envoi ' + rep.status);
  },

  // ---------- Récompense : enregistrement nom + e-mail (suivi comptable) ----------
  async envoyerRecompense(projet, r) {
    const url = `https://firestore.googleapis.com/v1/projects/${projet}/databases/(default)/documents/recompenses?documentId=${encodeURIComponent(r.code)}`;
    const corps = {fields: {nom: {stringValue: r.nom}, email: {stringValue: r.email}, carte: {stringValue: r.carte},
      recompense: {stringValue: r.recompense}, code: {stringValue: r.code}, date: {timestampValue: r.date}}};
    const rep = await fetch(url, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(corps)});
    if (rep.status === 409) return;           // déjà enregistrée (sinon : on réessaiera plus tard)
    if (!rep.ok) throw new Error('envoi ' + rep.status);
  },

  // ---------- Dessiner un QR code dans un élément ----------
  dessinerQR(el, texte, taille = 260) {
    const qr = qrcode(0, 'M'); qr.addData(texte); qr.make();
    const n = qr.getModuleCount(), marge = 4, cell = Math.max(2, Math.floor(taille / (n + marge * 2)));
    const c = document.createElement('canvas'); c.width = c.height = cell * (n + marge * 2);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) g.fillRect((x + marge) * cell, (y + marge) * cell, cell, cell);
    c.style.width = c.style.height = taille + 'px'; c.style.imageRendering = 'pixelated';
    el.innerHTML = ''; el.appendChild(c); return c;
  },

  // ---------- Scanner un QR code avec la caméra ----------
  // Renvoie une fonction pour arrêter. onTexte(texte) est appelé une seule fois.
  async scanner(video, onTexte, onErreur) {
    let flux, fini = false, detecteur = null;
    try {
      flux = await navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment'}, audio: false});
    } catch (e) { onErreur("Impossible d'ouvrir la caméra. Autorise l'accès à la caméra pour cette appli."); return () => {}; }
    video.srcObject = flux; video.setAttribute('playsinline', ''); await video.play();
    if ('BarcodeDetector' in window) { try { detecteur = new BarcodeDetector({formats: ['qr_code']}); } catch (e) {} }
    const c = document.createElement('canvas'), g = c.getContext('2d', {willReadFrequently: true});
    const arreter = () => { fini = true; flux.getTracks().forEach(t => t.stop()); video.srcObject = null; };
    const boucle = async () => {
      if (fini) return;
      if (video.readyState >= 2) {
        let txt = null;
        if (detecteur) { try { const r = await detecteur.detect(video); if (r.length) txt = r[0].rawValue; } catch (e) { detecteur = null; } }
        else {
          const w = 480, h = Math.round(480 * video.videoHeight / video.videoWidth) || 360;
          c.width = w; c.height = h; g.drawImage(video, 0, 0, w, h);
          const r = jsQR(g.getImageData(0, 0, w, h).data, w, h, {inversionAttempts: 'dontInvert'});
          if (r) txt = r.data;
        }
        if (txt && !fini) { arreter(); onTexte(txt); return; }
      }
      setTimeout(boucle, 120);
    };
    boucle();
    return arreter;
  }
};
