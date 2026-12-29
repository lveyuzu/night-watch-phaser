import Phaser from 'phaser';
import { W, H } from './config/game.js';
import Boot from './scenes/BootScene.js';
import Menu from './scenes/MenuScene.js';
import Office from './scenes/OfficeScene.js';
import Patrol from './scenes/PatrolScene.js';
import Over from './scenes/GameOverScene.js';

// Canvas text needs the bundled fonts loaded first, or it silently falls back.
const fonts = Promise.all(['24px "VT323"', '18px "Special Elite"'].map((f) => document.fonts.load(f)));
const timeout = new Promise((resolve) => setTimeout(resolve, 2500));

Promise.race([fonts, timeout]).finally(() => {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: W,
    height: H,
    backgroundColor: '#000000',
    antialias: true,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, fullscreenTarget: 'game' },
    audio: { disableWebAudio: false },
    disableContextMenu: true,
    scene: [Boot, Menu, Office, Patrol, Over]
  });
  // ?debug exposes the game for testing (see README: Debug keys).
  if (new URLSearchParams(window.location.search).has('debug')) window.__game = game;
});
