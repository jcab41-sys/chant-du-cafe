// Animations de saison (choisies dans l'espace gérant → Options → 🎉 Animation de saison)
const SAISONS = {
  noel:       {nom: '🎄 Noël',           chute: ['❄', '❅', '❆'], blanc: true, deco: ['🎄', '⛄'], guirlande: true, n: 34},
  nouvelan:   {nom: '🎆 Nouvel An',       chute: ['✨', '🎉', '🎊'], deco: ['🥂', '🍾'], guirlande: true, n: 12, feux: true,
    bandeau: an => [`🎆 Bonne année ${an} !`, '☕ Santé, bonheur et bon café', '🥂 Meilleurs vœux de toute l\'équipe', '❤️ Merci pour votre fidélité', `✨ Que ${an} pétille !`]},
  valentin:   {nom: '💝 Saint-Valentin', monte: ['❤️', '💕', '💖'], deco: ['💝', '🌹'], n: 18},
  paques:     {nom: '🐣 Pâques',         chute: ['🥚', '🐣', '🌷'], deco: ['🐰', '🥚'], n: 16},
  printemps:  {nom: '🌸 Printemps',      chute: ['🌸', '🌼', '🍃'], deco: ['🌷', '🦋'], n: 20},
  ete:        {nom: '☀️ Été',            monte: ['🫧', '✨'], deco: ['☀️', '🍹'], n: 16},
  automne:    {nom: '🍂 Automne',        chute: ['🍂', '🍁', '🍃'], deco: ['🍁', '🍄'], n: 20},
  halloween:  {nom: '🎃 Halloween',      vol: ['🦇'], chute: ['🕸️'], deco: ['🎃', '👻'], n: 12}
};

const Saison = {
  actuelle: null, canvas: null, ctx: null, parts: [], raf: 0, cache: {},
  // Image d'un emoji / caractère, dessinée une fois puis réutilisée
  glyphe(t, taille, blanc) {
    const k = t + taille + blanc; if (this.cache[k]) return this.cache[k];
    const c = document.createElement('canvas'); c.width = c.height = Math.ceil(taille * 1.4);
    const g = c.getContext('2d'); g.font = `${taille}px system-ui, "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (blanc) { g.fillStyle = '#fff'; g.shadowColor = 'rgba(120,150,190,.6)'; g.shadowBlur = 3; }
    g.fillText(t, c.width / 2, c.height / 2);
    return (this.cache[k] = c);
  },
  demarrer(cle) {
    this.arreter();
    const s = SAISONS[cle]; if (!s) return;
    this.actuelle = cle;
    // Décor dans l'en-tête
    const ent = document.querySelector('.entete');
    if (ent) {
      const d = document.createElement('div'); d.className = 'saison-deco';
      d.innerHTML = `<span class="g">${s.deco[0]}</span><span class="d">${s.deco[1]}</span>` +
        (s.guirlande ? `<div class="guirlande">${Array.from({length: 13}, (_, i) => `<i style="animation-delay:${(i % 4) * .35}s"></i>`).join('')}</div>` : '');
      ent.appendChild(d);
      if (s.bandeau) {   // messages qui défilent sous l'en-tête ; de juillet à décembre on souhaite l'année suivante
        const j = new Date(), txt = s.bandeau(j.getFullYear() + (j.getMonth() > 5 ? 1 : 0)).map(m => `<span>${m}</span>`).join('');
        ent.insertAdjacentHTML('afterend', `<div class="saison-bandeau"><div>${txt}</div><div aria-hidden="true">${txt}</div></div>`);
      }
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;   // pas d'animation si le téléphone le demande
    const c = this.canvas = document.createElement('canvas'); c.className = 'saison-canvas';
    document.body.appendChild(c); this.ctx = c.getContext('2d');
    const taille = () => { const r = Math.min(devicePixelRatio || 1, 2); c.width = innerWidth * r; c.height = innerHeight * r; this.ctx.setTransform(r, 0, 0, r, 0, 0); };
    taille(); this._taille = taille; addEventListener('resize', taille);
    const types = [...(s.chute || []).map(t => ['chute', t]), ...(s.monte || []).map(t => ['monte', t]), ...(s.vol || []).map(t => ['vol', t])];
    this.parts = Array.from({length: s.n}, (_, i) => this.nouvelle(types[i % types.length], s.blanc, true));
    let avant = performance.now();
    const boucle = maint => {
      const dt = Math.min(50, maint - avant) / 16.7; avant = maint;
      const g = this.ctx, W = innerWidth, H = innerHeight; g.clearRect(0, 0, W, H);
      for (const p of this.parts) {
        p.t += 0.02 * dt;
        if (p.mode === 'chute') { p.y += p.v * dt; p.x += Math.sin(p.t + p.ph) * 0.6 * dt; }
        else if (p.mode === 'monte') { p.y -= p.v * dt; p.x += Math.sin(p.t + p.ph) * 0.5 * dt; }
        else { p.x += p.v * 1.6 * dt; p.y += Math.sin(p.t * 3 + p.ph) * 1.2 * dt; }
        const sort = p.mode === 'chute' ? p.y > H + 30 : p.mode === 'monte' ? p.y < -30 : p.x > W + 40;
        if (sort) Object.assign(p, this.nouvelle([p.mode, p.txt], s.blanc, false));
        g.globalAlpha = p.a; g.save(); g.translate(p.x, p.y); g.rotate(Math.sin(p.t + p.ph) * p.rot);
        g.drawImage(p.img, -p.img.width / 2, -p.img.height / 2); g.restore();
      }
      if (s.feux) this.feuArtifice(g, dt, W, H);
      g.globalAlpha = 1;
      this.raf = requestAnimationFrame(boucle);
    };
    this.raf = requestAnimationFrame(boucle);
    this._vis = () => { if (document.hidden) cancelAnimationFrame(this.raf); else { avant = performance.now(); this.raf = requestAnimationFrame(boucle); } };
    document.addEventListener('visibilitychange', this._vis);
  },
  nouvelle([mode, txt], blanc, depart) {
    const W = innerWidth, H = innerHeight, t = (blanc ? 10 : 16) + Math.random() * (blanc ? 12 : 10);
    return {mode, txt, img: this.glyphe(txt, Math.round(t), blanc), t: 0, ph: Math.random() * 6.3, rot: mode === 'vol' ? 0.15 : 0.5,
      a: blanc ? 0.75 + Math.random() * 0.25 : 0.55 + Math.random() * 0.25, v: 0.5 + Math.random() * 0.9,
      x: mode === 'vol' ? -40 - Math.random() * W * (depart ? 1 : 0.3) : Math.random() * W,
      y: mode === 'vol' ? 40 + Math.random() * H * 0.6 : mode === 'chute' ? (depart ? Math.random() * H : -20) - 10 : (depart ? Math.random() * H : H + 20)};
  },
  // Feu d'artifice : une fusée monte, puis éclate en étincelles
  fusees: [], etincelles: [], attente: 0,
  feuArtifice(g, dt, W, H) {
    const COUL = ['#e0a100', '#e5397f', '#0f9fb5', '#3f9b3a', '#ee6b1f', '#7b4bd6'], hasard = l => l[Math.floor(Math.random() * l.length)];
    if ((this.attente -= dt) <= 0) {
      this.attente = 45 + Math.random() * 50;
      this.fusees.push({x: W * (.12 + Math.random() * .76), y: H, but: H * (.12 + Math.random() * .4), c: hasard(COUL)});
    }
    g.lineCap = 'round';
    this.fusees = this.fusees.filter(f => {
      f.y -= H / 55 * dt; g.globalAlpha = .8; g.strokeStyle = f.c; g.lineWidth = 3;
      g.beginPath(); g.moveTo(f.x, f.y); g.lineTo(f.x, f.y + 18); g.stroke();
      if (f.y > f.but) return true;
      const c2 = hasard(COUL), n = 44, force = 3 + Math.random() * 2;
      for (let i = 0; i < n; i++) { const a = i / n * 6.283, v = force * (i % 2 ? 1 : .6); this.etincelles.push({x: f.x, y: f.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vie: 1, c: i % 2 ? f.c : c2}); }
      return false;
    });
    this.etincelles = this.etincelles.filter(p => {
      const f = Math.pow(.965, dt); p.vx *= f; p.vy = p.vy * f + .035 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vie -= .014 * dt;
      if (p.vie <= 0) return false;
      g.globalAlpha = Math.min(1, p.vie * 1.4); g.strokeStyle = p.c; g.lineWidth = 3.2;
      g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 3, p.y - p.vy * 3); g.stroke(); return true;
    });
  },
  arreter() {
    this.fusees = []; this.etincelles = []; this.attente = 0;
    cancelAnimationFrame(this.raf); this.actuelle = null;
    if (this.canvas) { this.canvas.remove(); this.canvas = null; removeEventListener('resize', this._taille); }
    if (this._vis) document.removeEventListener('visibilitychange', this._vis);
    document.querySelectorAll('.saison-deco, .saison-bandeau').forEach(e => e.remove());
  },
  // Le 1er janvier à minuit (heure du téléphone), le Nouvel An remplace l'animation choisie pendant « nouvelAn » jours ;
  // Noël laissé allumé se range seul en janvier et revient en novembre.
  choisir(a, d = new Date()) {
    if (!a) return null;
    if (d.getMonth() === 0 && d.getDate() <= Number(a.nouvelAn)) return 'nouvelan';
    return a.actif && SAISONS[a.theme] && !(a.theme === 'noel' && d.getMonth() < 10) ? a.theme : null;
  },
  appliquer(opt) {
    this.opt = opt && opt.animation;
    this.minuit ||= setInterval(() => this.verifier(), 5000);   // appli restée ouverte à minuit
    this.verifier();
  },
  verifier() {
    const cle = this.choisir(this.opt);
    if (cle !== this.actuelle) cle ? this.demarrer(cle) : this.arreter();
  }
};
