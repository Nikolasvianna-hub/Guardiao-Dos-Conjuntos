/* Cena principal, no estilo Magic Touch: o mago fica parado embaixo, inimigos descem presos
   a baloes com desafios de conjuntos, e o jogador DESENHA o simbolo da resposta para explodir. */
class MagicScene extends Phaser.Scene {
  constructor() { super('MagicScene'); }

  init(data) {
    this.index = (data && data.index) || 0;
    this.lv = GDC.Challenges.LEVELS[this.index];
  }

  create() {
    const { W, H } = GDC;
    this.hitY = 800;
    this.cameras.main.fadeIn(300, 10, 6, 24);
    this.add.image(W / 2, 0, 'bg_tower').setOrigin(0.5, 0).setScale(H / 1376);
    // linha de defesa discreta
    const ln = this.add.graphics().setDepth(2);
    for (let x = 0; x < W; x += 26) ln.fillStyle(0xFFF3D1, 0.45).fillRect(x, this.hitY, 14, 3);

    this.wizard = this.add.image(W / 2, H - 6, 'wizard_idle').setOrigin(0.5, 1).setDepth(5);
    this.wizScale = 250 / this.wizard.height; this.wizard.setScale(this.wizScale);
    this.tweens.add({ targets: this.wizard, scaleY: this.wizScale * 1.025, scaleX: this.wizScale * 0.985, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    this.queue = GDC.Challenges.generate(this.index, (Math.random() * 1e9) | 0);
    this.total = this.queue.length;
    this.enemies = []; this.target = null; this.killed = 0;
    this.lives = GDC.LIVES; this.livesLost = 0; this.score = 0; this.combo = 0; this.bestCombo = 0;
    this.spawnClock = 1.2; this.spawned = 0; this.lastX = -999;
    this.freezeT = 0; this.sinceP = GDC.POWER_EVERY - 2; this.powerDue = -1; this.iceFx = null;
    this.stroke = null; this.pending = null; this.ghost = null;
    this.state = 'intro';

    this.buildHud();
    this.trail = this.add.graphics().setDepth(900);
    this.input.on('pointerdown', (p, over) => this.onDown(p, over));
    this.input.on('pointermove', (p) => this.onMove(p));
    this.input.on('pointerup', (p) => this.onUp(p));
    this.input.on('pointerupoutside', (p) => this.onUp(p));
    GDC.Audio.playMusic(this, 'game');

    if (this.index === 0) this.intro(); else this.levelCard();
  }

  hints() { return GDC.Settings.data.hints; }

  /* ---------- interface (enxuta, como no Magic Touch) ---------- */
  buildHud() {
    const { W } = GDC;
    this.heartImgs = [];
    for (let i = 0; i < GDC.LIVES; i++) this.heartImgs.push(this.add.image(30 + i * 36, 34, 'hud_heart').setScale(0.52).setDepth(101));
    this.add.image(W / 2, 40, 'hud_score').setScale(0.55).setDepth(100);
    this.scoreTxt = this.add.text(W / 2, 39, '0', { fontFamily: GDC.FONT_BODY, fontSize: '28px', color: GDC.CSS.gold, stroke: GDC.CSS.ink, strokeThickness: 5 }).setOrigin(0.5).setDepth(101);
    this.add.image(W / 2, 98, 'hud_wave').setScale(0.55).setDepth(100);
    this.waveTxt = this.add.text(W / 2, 97, '', { fontFamily: GDC.FONT_BODY, fontSize: '20px', color: GDC.CSS.cream, stroke: GDC.CSS.ink, strokeThickness: 4 }).setOrigin(0.5).setDepth(101);
    this.comboTxt = this.add.text(W / 2 + 90, 98, '', { fontFamily: GDC.FONT_BODY, fontSize: '22px', color: GDC.CSS.cyan, stroke: GDC.CSS.ink, strokeThickness: 5 }).setOrigin(0, 0.5).setDepth(101);
    // pausa: quadrado teal com barras douradas, desenhado em codigo
    const pb = this.add.container(W - 40, 40).setDepth(102);
    const g = this.add.graphics();
    g.fillStyle(GDC.C.ink, 1).fillRoundedRect(-27, -27, 54, 58, 14);
    g.fillStyle(GDC.C.gold, 1).fillRoundedRect(-24, -24, 48, 50, 12);
    g.fillStyle(0x0f7a8a, 1).fillRoundedRect(-19, -19, 38, 40, 9);
    g.fillStyle(GDC.C.gold, 1).fillRoundedRect(-9, -9, 6, 20, 2).fillRoundedRect(3, -9, 6, 20, 2);
    pb.add(g);
    const hit = this.add.rectangle(0, 0, 64, 68, 0xffffff, 0.001).setInteractive({ useHandCursor: true });
    pb.add(hit); hit.on('pointerup', () => { GDC.Audio.sfx(this, 'click'); this.pause(); });
    if (this.hints()) {
      const hb = this.helpBtn = this.add.image(30, 92, 'icon_help').setDepth(102).setInteractive({ useHandCursor: true });
      hb.setScale(46 / hb.height); hb.on('pointerup', () => { GDC.Audio.sfx(this, 'click'); this.hint(); });
    }
    this.updateHud();
  }

  updateHud() {
    this.heartImgs.forEach((h, i) => { h.setAlpha(i < this.lives ? 1 : 0.25); });
    this.scoreTxt.setText(String(this.score));
    this.waveTxt.setText(`${Math.min(this.killed + 1, this.total)} / ${this.total}`);
    this.comboTxt.setText(this.combo >= 3 ? `x${this.combo}` : '');
  }

  intro() {
    this.state = 'dialog';
    this.dlg = GDC.UI.dialog(this, 'COMO JOGAR', GDC.HOWTO,
      [{ label: 'ENTENDI', onClick: (c) => { c.destroy(); this.levelCard(); } }], { height: 760, fontSize: 19 });
  }

  // cartao de cada fase: historia curta + como responder (deixa claro como iniciar e avancar)
  levelCard() {
    this.state = 'dialog';
    this.dlg = GDC.UI.dialog(this, `FASE ${this.lv.id}`,
      `${this.lv.name.toUpperCase()}\n\n${this.lv.story}\n\nCOMO RESPONDER:\n${this.lv.how}\n\nNOVO: balões com a MESMA resposta estouram juntos com um só traço. Balões mágicos ❄ ⚡ ❤ dão poderes!`,
      [{ label: 'COMEÇAR', onClick: (c) => { c.destroy(); this.beginLevel(); } }], { height: 720, fontSize: 20 });
  }

  beginLevel() {
    this.state = 'play';
    const t = GDC.UI.title(this, GDC.W / 2, 400, 'VAI!', 90).setDepth(950);
    this.tweens.add({ targets: t, alpha: 0, y: 360, scale: 1.3, delay: 500, duration: 500, onComplete: () => t.destroy() });
  }

  pause() {
    if (this.state !== 'play') return;
    this.state = 'dialog';
    const s = GDC.Settings.data;
    this.dlg = GDC.UI.dialog(this, 'PAUSA', 'O jogo está parado.', [
      { label: 'CONTINUAR', onClick: (c) => { c.destroy(); this.state = 'play'; } },
      { label: `DICAS: ${s.hints ? 'LIGADAS' : 'DESLIGADAS'}`, onClick: (c, b) => { s.hints = !s.hints; GDC.Settings.save(); b.setLabel(`DICAS: ${s.hints ? 'LIGADAS' : 'DESLIGADAS'}`); this.hideGhost(); if (!s.hints && this.helpBtn) this.helpBtn.setVisible(false); } },
      { label: `VELOCIDADE: ${s.slow ? 'LENTA' : 'NORMAL'}`, onClick: (c, b) => { s.slow = !s.slow; GDC.Settings.save(); b.setLabel(`VELOCIDADE: ${s.slow ? 'LENTA' : 'NORMAL'}`); } },
      { label: 'COMO JOGAR', onClick: (c) => { c.destroy(); this.howto(); } },
      { label: 'GLOSSÁRIO', onClick: (c) => { c.destroy(); this.glossary(); } },
      { label: 'MENU', onClick: (c) => { c.destroy(); this.leave('MenuScene'); } },
    ], { height: 770 });
  }

  howto() {
    this.dlg = GDC.UI.dialog(this, 'COMO JOGAR', `${GDC.HOWTO}\n\nFASE ${this.lv.id}: ${this.lv.how}`, [{ label: 'VOLTAR', onClick: (c) => { c.destroy(); this.state = 'play'; this.pause(); } }], { height: 820, fontSize: 18 });
  }

  glossary() {
    this.dlg = GDC.UI.dialog(this, 'GLOSSÁRIO', GDC.GLOSSARY, [{ label: 'VOLTAR', onClick: (c) => { c.destroy(); this.state = 'play'; this.pause(); } }], { height: 760, fontSize: 19 });
  }

  leave(key, data) { GDC.UI.goTo(this, key, data); }

  /* ---------- inimigos: balao dourado com placa de texto, preso a um servo ---------- */
  spawn(power) {
    const want = power && this.target && !this.target.dead ? this.target.items[this.target.idx].answer : null;
    const item = power ? { items: [GDC.Challenges.powerItem((Math.random() * 1e9) | 0, want && want[0] !== 'd' && Math.random() < 0.6 ? want : null)], boss: false } : this.queue.shift();
    let x = 0;
    for (let k = 0; k < 20; k++) { x = 150 + Math.random() * 240; if (Math.abs(x - this.lastX) > 110) break; }
    this.lastX = x;
    const boss = item.boss;
    const c = this.add.container(x, -140).setDepth(20);
    const glow = this.add.image(0, 0, 'spark_big').setBlendMode('ADD').setTint(GDC.C.gold).setAlpha(0.0);
    const rope = this.add.graphics();
    const balloon = this.add.image(0, 0, boss ? 'paradox' : power ? 'balloon_' + power : 'balloon_gold');
    const plate = this.add.graphics();
    const foeKey = (boss || power) ? null : ['foe_goblin', 'foe_skeleton', 'foe_imp', 'foe_orc'][this.spawned % 4 === 0 && Math.random() < 0.5 ? 0 : Math.floor(Math.random() * 4)];
    const foe = foeKey ? this.add.image(0, 0, foeKey).setOrigin(0.5, 0) : null;
    const content = this.add.container(0, 0);
    let badge = null;
    if (power) {
      const P = GDC.Challenges.POWERS[power];
      glow.setTint(P.tint).setAlpha(0.55);
      this.tweens.add({ targets: glow, alpha: { from: 0.3, to: 0.7 }, duration: 500, yoyo: true, repeat: -1 });
      badge = this.add.text(0, 0, `${P.icon} ${P.label}`, { fontFamily: GDC.FONT_BODY, fontSize: '26px', color: GDC.CSS.cream, stroke: GDC.CSS.ink, strokeThickness: 6 }).setOrigin(0.5, 0);
      this.tweens.add({ targets: badge, angle: { from: -6, to: 6 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    c.add([glow, rope, ...(foe ? [foe] : []), ...(badge ? [badge] : []), balloon, plate, content]);
    const e = { c, glow, rope, balloon, plate, foe, badge, power: power || null, content, items: item.items, idx: 0, boss, wrong: 0,
      assist: !power && this.index === 0 && this.spawned < 3 && this.hints(), w: 0, h: 0,
      speed: this.lv.speed * (boss ? 0.7 : power ? 0.85 : 1) * (!power && this.index === 0 && this.spawned === 0 ? 0.65 : 1), dead: false };
    if (!power) this.spawned++;
    this.setItem(e);
    c.x = Phaser.Math.Clamp(c.x, e.bw / 2 + 6, GDC.W - e.bw / 2 - 6);
    if (foe) this.tweens.add({ targets: foe, angle: { from: -4, to: 4 }, duration: 700 + Math.random() * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: balloon, scaleY: { from: balloon.scaleY, to: balloon.scaleY * 1.03 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.enemies.push(e);
    this.retarget();
  }

  setItem(e) {
    e.content.removeAll(true);
    const it = e.items[e.idx];
    const parts = []; let w = 0;
    if (it.venn) { const im = this.add.image(0, 0, it.venn); parts.push([im, im.height]); w = Math.max(w, im.width); }
    it.lines.forEach((ln) => {
      const t = this.add.text(0, 0, ln.t, { fontFamily: GDC.FONT_BODY, fontSize: ln.k === 'main' ? '23px' : '19px', color: ln.k === 'main' ? '#1B1F4B' : '#5B3FA0' }).setOrigin(0.5);
      parts.push([t, t.height]); w = Math.max(w, t.width);
    });
    const total = parts.reduce((s, p) => s + p[1], 0);
    let y = -total / 2;
    parts.forEach(([o, hh]) => { o.setY(y + hh / 2); e.content.add(o); y += hh; });
    e.w = Math.max(120, w + 26); e.h = total + 22;
    if (e.items.length > 1) {
      for (let k = 0; k < e.items.length; k++) e.content.add(this.add.circle((k - (e.items.length - 1) / 2) * 16, e.h / 2 + 8, 5, k < e.idx ? GDC.C.cyan : (k === e.idx ? GDC.C.gold : GDC.C.grey)).setStrokeStyle(2, GDC.C.ink));
    }
    // balao oval do tamanho da placa
    const bw = Math.max(175, e.w + 52), bh = Math.max(150, e.h + 70);
    e.bw = bw; e.bh = bh;
    e.balloon.setDisplaySize(bw, bh);
    e.glow.setDisplaySize(bw * 1.5, bh * 1.5);
    const py = e.boss ? bh / 2 - 10 : -4;
    e.content.setY(py); e.plateY = py;
    this.drawPlate(e);
    if (e.foe) { e.foe.setScale(92 / e.foe.height); e.foe.setY(bh / 2 + 22); }
    e.rope.clear().lineStyle(3, GDC.C.ink, 1).lineBetween(0, bh / 2 - 6, 0, bh / 2 + 34);
    if (e.badge) { e.badge.setY(-bh / 2 - 34); e.rope.clear(); }
    e.bottom = e.boss ? bh / 2 + 36 : e.badge ? bh / 2 + 10 : bh / 2 + 22 + 92;
  }

  drawPlate(e) {
    const g = e.plate; g.clear();
    const w = e.w, h = e.h, y = e.plateY;
    g.fillStyle(GDC.C.ink, 1).fillRoundedRect(-w / 2 - 4, y - h / 2 - 4, w + 8, h + 8, 18);
    g.fillStyle(GDC.C.cream, 1).fillRoundedRect(-w / 2, y - h / 2, w, h, 15);
  }

  retarget() {
    const prev = this.target;
    const regs = this.enemies.filter((e) => !e.power);
    this.target = (regs.length ? regs : this.enemies).reduce((m, e) => (!m || e.c.y > m.c.y ? e : m), null);
    if (prev !== this.target) {
      if (prev && !prev.dead && !prev.power) prev.glow.setAlpha(0);
      if (this.target) { this.target.glow.setAlpha(0.35); }
      this.pending = null; this.refreshGhost();
    }
  }

  /* ---------- laco principal ---------- */
  update(time, delta) {
    if (this.state !== 'play') return;
    const dt = Math.min(delta, 60) / 1000;
    if (this.freezeT > 0) { this.freezeT -= dt; if (this.freezeT <= 0) this.unfreeze(); }
    const slow = this.freezeT > 0 ? 0.15 : 1;
    this.spawnClock -= dt * slow;
    const regs = this.enemies.filter((e) => !e.power).length;
    if (this.queue.length && ((this.spawnClock <= 0 && regs < this.lv.maxOn) || !regs)) {
      this.spawn(); this.spawnClock = this.lv.gap;
      if (++this.sinceP >= GDC.POWER_EVERY && this.queue.length) { this.sinceP = 0; this.powerDue = 1.4; }
    }
    // balao magico, estilo Magic Touch
    if (this.powerDue > 0) {
      this.powerDue -= dt;
      if (this.powerDue <= 0) {
        const opts = ['gelo', 'raio', 'gelo', 'raio'];
        if (this.lives < GDC.LIVES) opts.push('vida', 'vida');
        this.spawn(Phaser.Utils.Array.GetRandom(opts));
      }
    }
    const blink = Math.floor(time / 140) % 2 === 0;
    for (const e of this.enemies.slice()) {
      e.c.y += e.speed * dt * (1 + this.killed * GDC.SPEED_RAMP) * slow * (GDC.Settings.data.slow ? GDC.SLOW_FACTOR : 1);
      // perto da linha, o balao pisca em vermelho (alerta de perigo)
      if (!e.power) e.balloon.setTint(e.c.y + e.bottom > this.hitY - 150 && blink ? 0xff7a7a : (this.freezeT > 0 ? 0xbff0ff : 0xffffff));
      if (e.c.y + e.bottom >= this.hitY) { if (e.power) this.losePower(e); else this.hurt(e); }
    }
    if (this.state === 'play' && !this.queue.length && !this.enemies.some((e) => !e.power)) {
      this.enemies.slice().forEach((e) => this.losePower(e));
      this.win();
    }
  }

  /* ---------- entrada: o jogador desenha ---------- */
  onDown(p, over) {
    if (this.state !== 'play' || (over && over.length)) return;
    if (this.pending) { this.stroke = this.pending.points.slice(); this.pending.timer.remove(); this.pending = null; }
    else { this.stroke = []; this.trail.clear(); this.trail.setAlpha(1); }
    this.stroke.push([p.x, p.y]);
  }

  onMove(p) {
    if (!this.stroke || !p.isDown) return;
    const l = this.stroke[this.stroke.length - 1];
    if (Math.hypot(p.x - l[0], p.y - l[1]) < 3) return;
    this.stroke.push([p.x, p.y]);
    const g = this.trail; g.clear();
    [[14, GDC.C.ink, 1], [8, GDC.C.cyan, 1], [3, 0xffffff, 0.9]].forEach(([w, col, a]) => {
      g.lineStyle(w, col, a).beginPath().moveTo(this.stroke[0][0], this.stroke[0][1]);
      for (let i = 1; i < this.stroke.length; i++) g.lineTo(this.stroke[i][0], this.stroke[i][1]);
      g.strokePath();
    });
  }

  onUp() {
    if (!this.stroke) return;
    const pts = this.stroke; this.stroke = null;
    if (this.state !== 'play' || !this.target) { this.trail.clear(); return; }
    const res = GDC.Gestures.recognize(pts);
    if (!res) { this.trail.clear(); return; }
    // como no Magic Touch: o simbolo desenhado estoura TODOS os baloes que pedem essa resposta
    const hits = this.enemies.filter((x) => !x.dead && GDC.Gestures.accepts(res, x.items[x.idx].answer));
    if (hits.length) { this.fadeTrail(); this.successMany(hits); return; }
    const e = this.target;
    // pode ser um simbolo de dois tracos (como o vazio): espera um pouco antes de contar o erro
    this.pending = { points: pts, res, timer: this.time.delayedCall(450, () => { this.pending = null; this.fadeTrail(); this.fail(e, res); }) };
  }

  fadeTrail() { this.tweens.add({ targets: this.trail, alpha: 0, duration: 260, onComplete: () => { this.trail.clear(); this.trail.setAlpha(1); } }); }

  /* ---------- acerto, erro, dano ---------- */
  successMany(hits) {
    const n = hits.length;
    GDC.Audio.sfx(this, 'cast'); GDC.Audio.sfx(this, 'right');
    hits.sort((a, b) => b.c.y - a.c.y).forEach((e, i) => this.success(e, n, i === 0));
    if (n >= 2) {
      GDC.Audio.sfx(this, 'collect');
      const t = GDC.UI.title(this, GDC.W / 2, 330, `MULTI x${n}!`, 76).setDepth(960).setScale(0.3);
      this.tweens.add({ targets: t, scale: 1, duration: 260, ease: 'Back.easeOut' });
      this.tweens.add({ targets: t, alpha: 0, y: 290, delay: 650, duration: 400, onComplete: () => t.destroy() });
    }
  }

  success(e, n, first) {
    if (e.dead) return;
    n = n || 1;
    const it = e.items[e.idx];
    this.combo++; this.bestCombo = Math.max(this.bestCombo, this.combo);
    const pts = (100 * Math.min(this.combo, 5) + (e.wrong === 0 ? 20 : 0)) * n;
    this.score += pts;
    this.cast(e.c.x, e.c.y);
    this.floatText(e.c.x, e.c.y - 20, `+${pts}`, GDC.CSS.gold);
    if (this.hints() && first !== false) this.banner(it.expl);
    this.hideGhost();
    e.idx++; e.wrong = 0;
    if (e.power) { this.usePower(e); this.kill(e, true); this.updateHud(); return; }
    if (e.idx < e.items.length) {
      this.boom(e.c.x, e.c.y, 0.5);
      this.tweens.add({ targets: e.c, scale: { from: 1.12, to: 1 }, duration: 200 });
      this.setItem(e); this.refreshGhost();
    } else {
      this.kill(e, true);
    }
    this.updateHud();
  }

  fail(e, res) {
    if (e.dead || this.state !== 'play') return;
    GDC.Audio.sfx(this, 'wrong');
    this.combo = 0; e.wrong++;
    this.score = Math.max(0, this.score - 5);
    if (this.hints()) {
      const shown = res && res.best ? GDC.Challenges.charOf(res.best) : '?';
      this.floatText(e.c.x, e.c.y + 10, `parece ${shown}`, '#ff8d92');
    }
    this.tweens.add({ targets: e.c, x: { from: e.c.x - 10, to: e.c.x }, duration: 260, ease: 'Bounce.easeOut' });
    const flash = this.add.rectangle(GDC.W / 2, GDC.H / 2, GDC.W, GDC.H, 0xE5484D, 0.16).setDepth(800);
    this.tweens.add({ targets: flash, alpha: 0, duration: 260, onComplete: () => flash.destroy() });
    if (e.wrong >= 2) this.refreshGhost();
    this.updateHud();
  }

  hurt(e) {
    if (e.dead) return;
    GDC.Audio.sfx(this, 'hurt');
    // o aluno nao perde a chance de aprender: mostra qual era a resposta e por que
    if (this.hints()) {
      const it = e.items[e.idx];
      this.banner(`A resposta era ${GDC.Challenges.charOf(it.answer)}. ${it.expl}`, 'rgba(120,20,30,0.85)');
    }
    this.lives--; this.livesLost++; this.combo = 0;
    this.cameras.main.shake(250, 0.012);
    const flash = this.add.rectangle(GDC.W / 2, GDC.H / 2, GDC.W, GDC.H, 0xE5484D, 0.35).setDepth(800);
    this.tweens.add({ targets: flash, alpha: 0, duration: 400, onComplete: () => flash.destroy() });
    this.kill(e, false);
    this.updateHud();
    if (this.lives <= 0) this.lose();
  }

  kill(e, good) {
    e.dead = true;
    this.enemies.splice(this.enemies.indexOf(e), 1);
    if (good && !e.power) { this.killed++; this.coin(e.c.x, e.c.y); }
    this.boom(e.c.x, e.c.y, good ? 0.9 : 0.5);
    // o balao estoura e o servo cai girando
    [e.balloon, e.plate, e.content, e.rope, e.glow, ...(e.badge ? [e.badge] : [])].forEach((o) => this.tweens.add({ targets: o, alpha: 0, scale: o === e.balloon ? o.scaleX * 1.25 : o.scale, duration: 160 }));
    if (e.foe) this.tweens.add({ targets: e.foe, y: e.foe.y + 420, angle: 220, alpha: 0, duration: 650, ease: 'Quad.easeIn' });
    this.time.delayedCall(700, () => e.c.destroy());
    this.retarget();
    this.updateHud();
  }

  /* ---------- baloes magicos (gelo, raio, vida) ---------- */
  usePower(e) {
    const P = GDC.Challenges.POWERS[e.power];
    GDC.Audio.sfx(this, 'door');
    const t = GDC.UI.title(this, GDC.W / 2, 420, `${P.icon} ${P.label}!`, 70).setDepth(960).setScale(0.4);
    this.tweens.add({ targets: t, scale: 1, duration: 240, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, delay: 800, duration: 400, onComplete: () => t.destroy() });
    if (e.power === 'gelo') {
      this.freezeT = GDC.FREEZE_SECONDS;
      if (!this.iceFx) {
        this.iceFx = this.add.rectangle(GDC.W / 2, GDC.H / 2, GDC.W, GDC.H, 0x9fe8ff, 0).setDepth(3);
        this.tweens.add({ targets: this.iceFx, fillAlpha: 0.18, duration: 250 });
      }
    } else if (e.power === 'raio') {
      const regs = this.enemies.filter((x) => !x.power && !x.dead);
      const v = regs.reduce((m, x) => (!m || x.c.y > m.c.y ? x : m), null);
      if (v) {
        const g = this.add.graphics().setDepth(45);
        let x = v.c.x, y = 0; const pts = [{ x, y }];
        while (y < v.c.y) { y += 50; x = v.c.x + Phaser.Math.Between(-28, 28); pts.push({ x, y: Math.min(y, v.c.y) }); }
        [[14, GDC.C.lilac, 0.6], [5, 0xffffff, 1]].forEach(([w, col, a]) => { g.lineStyle(w, col, a).strokePoints(pts); });
        this.tweens.add({ targets: g, alpha: 0, duration: 380, onComplete: () => g.destroy() });
        this.cameras.main.shake(140, 0.006);
        this.score += 100; this.combo++;
        this.kill(v, true);
      }
    } else if (e.power === 'vida') {
      if (this.lives < GDC.LIVES) { this.lives++; this.floatText(e.c.x, e.c.y + 30, '+1 ❤', '#ff8d92'); }
      else { this.score += 300; this.floatText(e.c.x, e.c.y + 30, '+300', GDC.CSS.gold); }
    }
    this.updateHud();
  }

  unfreeze() {
    this.freezeT = 0;
    if (!this.iceFx) return;
    const fx = this.iceFx; this.iceFx = null;
    this.tweens.add({ targets: fx, fillAlpha: 0, duration: 300, onComplete: () => fx.destroy() });
  }

  // balao magico que passa da linha some sem tirar coracao
  losePower(e) {
    if (e.dead) return;
    e.dead = true;
    this.enemies.splice(this.enemies.indexOf(e), 1);
    this.tweens.add({ targets: e.c, alpha: 0, y: e.c.y - 40, duration: 400, onComplete: () => e.c.destroy() });
    this.retarget();
  }

  // moeda que voa ate o placar a cada inimigo derrotado
  coin(x, y) {
    const c = this.add.image(x, y, 'hud_coin').setDepth(710).setScale(0.6);
    this.tweens.add({ targets: c, y: y - 60, duration: 220, ease: 'Quad.easeOut', onComplete: () => {
      this.tweens.add({ targets: c, x: GDC.W / 2 - 62, y: 40, scale: 0.35, duration: 420, ease: 'Quad.easeIn', onComplete: () => {
        c.destroy();
        this.tweens.add({ targets: this.scoreTxt, scale: { from: 1.35, to: 1 }, duration: 180 });
      } });
    } });
  }

  cast(x, y) {
    this.tweens.add({ targets: this.wizard, angle: { from: -3, to: 0 }, duration: 220, ease: 'Back.easeOut' });
    const sx = this.wizard.x - 80, sy = this.wizard.y - 232;
    const bolt = this.add.image(sx, sy, 'spark_big').setScale(0.5).setDepth(30).setBlendMode('ADD');
    this.tweens.add({ targets: bolt, x, y: y + 30, duration: 170, ease: 'Quad.easeIn', onComplete: () => bolt.destroy() });
  }

  boom(x, y, s) {
    const b = this.add.image(x, y + 20, Math.random() < 0.5 ? 'boom1' : 'boom2').setDepth(40).setScale(0.2 * s).setBlendMode('NORMAL');
    this.tweens.add({ targets: b, scale: 1.1 * s, alpha: 0, angle: Phaser.Math.Between(-25, 25), duration: 420, ease: 'Cubic.easeOut', onComplete: () => b.destroy() });
    const p = this.add.particles(x, y, 'spark_star', { speed: { min: 120, max: 320 }, lifespan: 600, scale: { start: 0.45, end: 0 }, angle: { min: 0, max: 360 }, blendMode: 'ADD', emitting: false }).setDepth(41);
    p.explode(Math.round(12 * s));
    this.time.delayedCall(800, () => p.destroy());
  }

  floatText(x, y, str, color) {
    const t = this.add.text(x, y, str, { fontFamily: GDC.FONT_BODY, fontSize: '30px', color, stroke: GDC.CSS.ink, strokeThickness: 6 }).setOrigin(0.5).setDepth(700);
    this.tweens.add({ targets: t, y: y - 70, alpha: 0, duration: 900, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  }

  banner(str, bg) {
    if (this.bannerTxt) this.bannerTxt.destroy();
    const t = this.add.text(GDC.W / 2, 140, str, { fontFamily: GDC.FONT_BODY, fontSize: '20px', color: GDC.CSS.cream, backgroundColor: bg || 'rgba(10,6,24,0.78)', padding: { x: 14, y: 9 }, align: 'center', wordWrap: { width: 480 } }).setOrigin(0.5, 0).setDepth(300);
    this.bannerTxt = t;
    // 3,2 s (antes 1,8 s): da tempo de ler a explicacao depois do acerto
    this.tweens.add({ targets: t, alpha: 0, delay: 3200, duration: 400, onComplete: () => { if (this.bannerTxt === t) this.bannerTxt = null; t.destroy(); } });
  }

  /* ---------- traco-guia (dicas) ---------- */
  hint() {
    if (this.state !== 'play' || !this.target || !this.hints()) return;
    this.target.assist = true; this.refreshGhost();
  }

  refreshGhost() {
    this.hideGhost();
    const e = this.target;
    if (!this.hints() || !e || e.dead || !(e.assist || e.wrong >= 2)) return;
    const glyph = e.items[e.idx].answer;
    const pts = GDC.Gestures.pointsFor(glyph, 0), S = 170, cx = GDC.W / 2 - 40, cy = 600;
    const norm = pts.map(([x, y]) => [cx - S / 2 + x * S, cy - S / 2 + y * S]);
    const g = this.add.graphics().setDepth(250);
    const objs = [g];
    if (this.textures.exists('sym_' + glyph)) {
      const sb = this.add.image(cx + S / 2 + 75, cy, 'sym_' + glyph).setDepth(250).setScale(0.85);
      this.tweens.add({ targets: sb, y: cy - 8, yoyo: true, repeat: -1, duration: 800, ease: 'Sine.easeInOut' });
      objs.push(sb);
    } else {
      objs.push(this.add.text(cx + S / 2 + 70, cy, GDC.Challenges.charOf(glyph), { fontFamily: GDC.FONT_BODY, fontSize: '64px', color: GDC.CSS.gold, stroke: GDC.CSS.ink, strokeThickness: 8 }).setOrigin(0.5).setDepth(250));
    }
    const st = { p: 0 };
    const tw = this.tweens.add({
      targets: st, p: 1, duration: 1700, repeat: -1, repeatDelay: 600, ease: 'Sine.easeInOut',
      onUpdate: () => {
        g.clear();
        const k = Math.max(2, Math.floor(st.p * norm.length));
        [[12, GDC.C.ink, 0.6], [7, 0xffffff, 0.85]].forEach(([w, col, a]) => {
          g.lineStyle(w, col, a).beginPath().moveTo(norm[0][0], norm[0][1]);
          for (let i = 1; i < k; i++) g.lineTo(norm[i][0], norm[i][1]);
          g.strokePath();
        });
        g.fillStyle(GDC.C.gold, 1).fillCircle(norm[k - 1][0], norm[k - 1][1], 11);
      },
    });
    this.ghost = { objs, tw };
  }

  hideGhost() {
    if (!this.ghost) return;
    this.ghost.tw.remove(); this.ghost.objs.forEach((o) => o.destroy()); this.ghost = null;
  }

  /* ---------- fim de fase ---------- */
  win() {
    this.state = 'end';
    this.unfreeze();
    this.hideGhost();
    GDC.Audio.sfx(this, 'win');
    const stars = this.livesLost === 0 ? 3 : this.livesLost <= 2 ? 2 : 1;
    const S = GDC.Settings;
    S.data.stars[this.lv.id] = Math.max(S.data.stars[this.lv.id] || 0, stars);
    S.unlock(this.lv.id + 1); S.save();
    const last = this.index >= GDC.Challenges.LEVELS.length - 1;
    const btns = [];
    if (last) btns.push({ label: 'FINAL DA HISTÓRIA', onClick: (c) => { c.destroy(); this.leave('StoryScene', { epilogue: true }); } });
    else btns.push({ label: 'PRÓXIMA FASE', onClick: (c) => { c.destroy(); this.leave('MagicScene', { index: this.index + 1 }); } });
    btns.push({ label: 'JOGAR DE NOVO', onClick: (c) => { c.destroy(); this.leave('MagicScene', { index: this.index }); } });
    btns.push({ label: 'MENU', onClick: (c) => { c.destroy(); this.leave('MenuScene'); } });
    this.time.delayedCall(600, () => {
      this.dlg = GDC.UI.dialog(this, 'FASE CONCLUÍDA!',
        `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}\n\nPontos: ${this.score}\nMaior combo: x${this.bestCombo}\nCorações restantes: ${this.lives}`, btns, { height: 700, fontSize: 24 });
    });
  }

  lose() {
    this.state = 'end';
    this.unfreeze();
    this.hideGhost();
    this.time.delayedCall(500, () => {
      this.dlg = GDC.UI.dialog(this, 'O CASTELO CAIU...',
        'Os servos do Paradoxo passaram pela linha de defesa. Treine os símbolos e tente de novo!', [
          { label: 'TENTAR DE NOVO', onClick: (c) => { c.destroy(); this.leave('MagicScene', { index: this.index }); } },
          { label: 'MENU', onClick: (c) => { c.destroy(); this.leave('MenuScene'); } },
        ], { height: 560 });
    });
  }
}
