// Shared look: text, OSD buttons, icons, screen shake. Every scene builds its UI from these.
import { FONT, PAPER_FONT, C } from '../config/game.js';
import settings from '../systems/Settings.js';
import audio from '../systems/AudioManager.js';

export function text(scene, x, y, str, size = 20, color = C.ink, opts = {}) {
  const t = scene.add.text(x, y, str, {
    fontFamily: opts.paper ? PAPER_FONT : FONT,
    fontSize: `${size}px`,
    color,
    align: opts.align || 'left',
    lineSpacing: opts.lineSpacing ?? 2,
    wordWrap: opts.wrap ? { width: opts.wrap } : undefined,
    resolution: 2
  });
  if (!opts.paper && opts.shadow !== false) t.setShadow(0, 0, opts.glow || 'rgba(160,220,200,0.35)', 6, false, true);
  if (opts.origin !== undefined) t.setOrigin(...[].concat(opts.origin));
  if (opts.depth !== undefined) t.setDepth(opts.depth);
  return t;
}

export function icon(scene, x, y, name, scale = 2, tint) {
  const im = scene.add.image(x, y, 'osd', name).setScale(scale);
  if (tint !== undefined) im.setTint(tint);
  return im;
}

/**
 * An on-screen-display button. Keyboard hint shown right-aligned.
 * kind: 'plain' | 'danger' | 'accent'
 */
export function button(scene, x, y, w, h, label, onPress, o = {}) {
  const kind = o.kind || 'plain';
  const edge = kind === 'danger' ? C.redN : kind === 'accent' ? C.amberN : C.line;
  const depth = o.depth ?? 20;
  const g = scene.add.graphics().setDepth(depth);
  const ic = o.icon ? icon(scene, x + 16, y + h / 2, o.icon, 2).setDepth(depth + 1) : null;
  const lx = o.icon ? x + 32 : x + 12;
  const t = text(scene, lx, y + h / 2, label, o.size || 20, C.ink, { origin: [0, 0.5], depth: depth + 1 });
  const k = o.key ? text(scene, x + w - 8, y + h / 2, o.key, 16, C.faint, { origin: [1, 0.5], depth: depth + 1 }) : null;
  const zone = scene.add.zone(x, y, w, h).setOrigin(0).setDepth(depth + 2).setInteractive({ useHandCursor: true });
  const b = { hover: false, enabled: true, visible: true, active: false, x, y, w, h };
  const parts = [g, t, k, ic, zone].filter(Boolean);

  b.draw = () => {
    g.clear();
    if (!b.visible) return;
    const lit = b.enabled && (b.hover || b.active);
    g.fillStyle(C.panel, 0.82).fillRect(x, y, w, h);
    if (lit) g.fillStyle(edge, 0.16).fillRect(x, y, w, h);
    g.lineStyle(1, lit ? C.lineHi : edge, b.enabled ? 0.9 : 0.3).strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    g.fillStyle(edge, b.enabled ? 0.95 : 0.3).fillRect(x, y + 3, 2, h - 6);
    t.setAlpha(b.enabled ? 1 : 0.35);
    if (ic) ic.setAlpha(b.enabled ? 1 : 0.35);
    if (k) k.setAlpha(b.enabled ? 1 : 0.35);
  };
  zone.on('pointerover', () => { b.hover = true; if (b.enabled) audio.click(0.18); b.draw(); });
  zone.on('pointerout', () => { b.hover = false; b.draw(); });
  zone.on('pointerdown', () => b.press());
  b.press = () => { if (b.visible && b.enabled) { audio.click(0.55); onPress(); } };
  b.setEnabled = (v) => { if (b.enabled !== v) { b.enabled = v; b.draw(); } return b; };
  b.setActive = (v) => { if (b.active !== v) { b.active = v; b.draw(); } return b; };
  b.setLabel = (s) => { if (t.text !== s) t.setText(s); return b; };
  b.setVisible = (v) => {
    if (b.visible === v) return b;
    b.visible = v;
    parts.forEach((p) => p.setVisible(v));
    if (zone.input) zone.input.enabled = v;
    b.draw();
    return b;
  };
  b.destroy = () => parts.forEach((p) => p.destroy());
  b.draw();
  return b;
}

/** A vertical keyboard + mouse menu of big text items. Returns { select, items, destroy }. */
export function menuList(scene, x, y, entries, o = {}) {
  const step = o.step || 46, size = o.size || 34, depth = o.depth ?? 20;
  let sel = 0, enabled = true;
  const items = entries.map((e, i) => {
    const yy = y + i * step;
    const mark = scene.add.rectangle(x - 18, yy, 4, size * 0.7, C.redN).setOrigin(0, 0.5).setDepth(depth).setAlpha(0);
    const t = text(scene, x, yy, e.label, size, C.dim, { origin: [0, 0.5], depth });
    const zone = scene.add.zone(x - 24, yy - step / 2, o.width || 360, step).setOrigin(0).setDepth(depth + 1).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => { if (enabled && sel !== i) { api.select(i); audio.click(0.2); } });
    zone.on('pointerdown', () => { if (enabled) { api.select(i); api.activate(); } });
    return { mark, t, zone, e };
  });
  const api = {
    items,
    get sel() { return sel; },
    select(i) {
      sel = (i + items.length) % items.length;
      items.forEach((it, n) => {
        const on = n === sel;
        it.t.setColor(on ? '#f2f6f3' : it.e.disabled ? C.faint : C.dim);
        it.mark.setAlpha(on ? 1 : 0);
        scene.tweens.add({ targets: it.t, x: x + (on ? 12 : 0), duration: 110 });
      });
    },
    activate() { const it = items[sel]; if (enabled && !it.e.disabled) { audio.click(0.6); it.e.fn(); } else audio.play('buzz', { vol: 0.3 }); },
    setEnabled(v) { enabled = v; items.forEach((it) => { it.zone.input.enabled = v; }); },
    setLabel(i, s) { items[i].e.label = s; items[i].t.setText(s); },
    keys(kb) {
      const up = () => enabled && (api.select(sel - 1), audio.click(0.2));
      const down = () => enabled && (api.select(sel + 1), audio.click(0.2));
      const go = () => enabled && api.activate();
      const h = { 'keydown-UP': up, 'keydown-W': up, 'keydown-DOWN': down, 'keydown-S': down, 'keydown-ENTER': go, 'keydown-SPACE': go };
      Object.entries(h).forEach(([ev, fn]) => kb.on(ev, fn));
      return () => Object.entries(h).forEach(([ev, fn]) => kb.off(ev, fn));
    },
    destroy() { items.forEach((it) => { it.mark.destroy(); it.t.destroy(); it.zone.destroy(); }); }
  };
  api.select(0);
  return api;
}

export function shake(scene, duration, intensity) {
  if (settings.get('shake')) scene.cameras.main.shake(duration, intensity);
}

/** Fade the camera out, then start a scene. Guards against double triggers. */
export function goTo(scene, key, data, ms = 600) {
  if (scene._leaving) return;
  scene._leaving = true;
  scene.cameras.main.fadeOut(ms, 0, 0, 0);
  scene.cameras.main.once('camerafadeoutcomplete', () => scene.scene.start(key, data));
}
