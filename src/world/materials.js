import * as THREE from 'three';
import { makeRoofTileTexture, makeGlowTexture } from '../textures.js';

// Shared materials: fewer programs, one place to tune the palette & night glow.
export const roofTileTex = makeRoofTileTexture();
export const glowTex = makeGlowTexture();

function roofMat(color, metalness = 0.35, roughness = 0.42) {
  return new THREE.MeshStandardMaterial({
    color, map: roofTileTex, roughness, metalness, side: THREE.DoubleSide
  });
}

export const MATS = {
  roofGold: roofMat('#d09a3e', 0.5, 0.36),
  roofTeal: roofMat('#1e6a6b', 0.42, 0.4),
  roofJade: roofMat('#2f7a70', 0.38, 0.42),
  roofGray: roofMat('#3c5c6d', 0.3, 0.5),
  roofInk: roofMat('#2f4555', 0.28, 0.52),

  trimGold: new THREE.MeshStandardMaterial({ color: '#ecc06a', roughness: 0.3, metalness: 0.78, emissive: '#4a2f08', emissiveIntensity: 0.25 }),
  trimCopper: new THREE.MeshStandardMaterial({ color: '#b7814a', roughness: 0.42, metalness: 0.62 }),
  trimDark: new THREE.MeshStandardMaterial({ color: '#2b3338', roughness: 0.7, metalness: 0.2 }),

  columnRed: new THREE.MeshStandardMaterial({ color: '#923126', roughness: 0.58, metalness: 0.04 }),
  columnDeep: new THREE.MeshStandardMaterial({ color: '#6e2820', roughness: 0.62 }),
  columnDark: new THREE.MeshStandardMaterial({ color: '#3c2a22', roughness: 0.72 }),

  plaster: new THREE.MeshStandardMaterial({ color: '#e7dbc3', roughness: 0.9 }),
  plasterWhite: new THREE.MeshStandardMaterial({ color: '#f2ebdc', roughness: 0.88 }),
  woodDark: new THREE.MeshStandardMaterial({ color: '#3b251d', roughness: 0.78 }),
  woodMid: new THREE.MeshStandardMaterial({ color: '#6f4832', roughness: 0.75 }),
  woodWarm: new THREE.MeshStandardMaterial({ color: '#8a5a3a', roughness: 0.72 }),

  stone: new THREE.MeshStandardMaterial({ color: '#d8cfbb', roughness: 0.86 }),
  stoneWarm: new THREE.MeshStandardMaterial({ color: '#c9bca4', roughness: 0.88 }),
  stoneDark: new THREE.MeshStandardMaterial({ color: '#87857d', roughness: 0.92 }),
  stoneBlue: new THREE.MeshStandardMaterial({ color: '#647982', roughness: 0.9 }),
  stoneShadow: new THREE.MeshStandardMaterial({ color: '#495a63', roughness: 0.95 }),

  waterStone: new THREE.MeshStandardMaterial({ color: '#9aa39a', roughness: 0.92 }),
  rock: new THREE.MeshStandardMaterial({ color: '#596a70', roughness: 0.95, flatShading: true }),
  rockMoss: new THREE.MeshStandardMaterial({ color: '#4f7c60', roughness: 0.96, flatShading: true }),

  gold: new THREE.MeshStandardMaterial({ color: '#f0c56c', roughness: 0.28, metalness: 0.82, emissive: '#6b4510', emissiveIntensity: 0.28 }),
  bronze: new THREE.MeshStandardMaterial({ color: '#8c6b3d', roughness: 0.46, metalness: 0.62 }),
  pearl: new THREE.MeshStandardMaterial({ color: '#fff3cf', emissive: '#ffd079', emissiveIntensity: 2.2, roughness: 0.25 }),

  // Emissives (updated by theme)
  window: new THREE.MeshStandardMaterial({ color: '#3d2a18', emissive: '#ffb357', emissiveIntensity: 1.3, roughness: 0.7 }),
  windowDark: new THREE.MeshStandardMaterial({ color: '#27333a', roughness: 0.7 }),
  lantern: new THREE.MeshStandardMaterial({ color: '#c4261c', emissive: '#ff4e1d', emissiveIntensity: 1.7, roughness: 0.56 }),
  lanternCap: new THREE.MeshStandardMaterial({ color: '#e6b354', roughness: 0.36, metalness: 0.65 }),

  // Foliage
  pine: new THREE.MeshStandardMaterial({ color: '#2f6a55', roughness: 0.96, flatShading: true }),
  pineLight: new THREE.MeshStandardMaterial({ color: '#4a8764', roughness: 0.96, flatShading: true }),
  peachLeaf: new THREE.MeshStandardMaterial({ color: '#4b7f58', roughness: 0.95, flatShading: true }),
  blossomA: new THREE.MeshStandardMaterial({ color: '#ffc6d4', roughness: 0.9, flatShading: true, emissive: '#ff7d9f', emissiveIntensity: 0.12 }),
  blossomB: new THREE.MeshStandardMaterial({ color: '#f58eb0', roughness: 0.9, flatShading: true, emissive: '#e85684', emissiveIntensity: 0.1 }),
  blossomC: new THREE.MeshStandardMaterial({ color: '#ffdfe7', roughness: 0.9, flatShading: true, emissive: '#ff9fba', emissiveIntensity: 0.12 }),
  trunk: new THREE.MeshStandardMaterial({ color: '#4a3329', roughness: 0.95 }),
  trunkRed: new THREE.MeshStandardMaterial({ color: '#5d3a2b', roughness: 0.93 }),
  bamboo: new THREE.MeshStandardMaterial({ color: '#5d8a55', roughness: 0.9 }),
  bambooLeaf: new THREE.MeshStandardMaterial({ color: '#6da063', roughness: 0.95, flatShading: true }),

  // Daily-life props
  clothRed: new THREE.MeshStandardMaterial({ color: '#a9372a', roughness: 0.85, side: THREE.DoubleSide }),
  clothCream: new THREE.MeshStandardMaterial({ color: '#efe3c8', roughness: 0.85, side: THREE.DoubleSide }),
  clothGold: new THREE.MeshStandardMaterial({ color: '#d8aa54', roughness: 0.8, side: THREE.DoubleSide }),
  clothBlue: new THREE.MeshStandardMaterial({ color: '#35566f', roughness: 0.85, side: THREE.DoubleSide }),
  cropGold: new THREE.MeshStandardMaterial({ color: '#d7c25a', roughness: 0.9, flatShading: true }),
  cropGreen: new THREE.MeshStandardMaterial({ color: '#6ea35c', roughness: 0.92, flatShading: true }),
  lotusLeaf: new THREE.MeshStandardMaterial({ color: '#3f7d62', roughness: 0.85, side: THREE.DoubleSide }),
  lotusFlower: new THREE.MeshStandardMaterial({ color: '#ffb8cb', roughness: 0.8, emissive: '#ff7c9e', emissiveIntensity: 0.15, flatShading: true }),

  // Birds
  craneWhite: new THREE.MeshStandardMaterial({ color: '#f8f3e8', roughness: 0.8, emissive: '#fff2dc', emissiveIntensity: 0.12, side: THREE.DoubleSide }),
  craneBlack: new THREE.MeshStandardMaterial({ color: '#25282f', roughness: 0.85, side: THREE.DoubleSide }),
  craneRed: new THREE.MeshStandardMaterial({ color: '#d43228', roughness: 0.7, emissive: '#b3221b', emissiveIntensity: 0.25 }),
  craneBeak: new THREE.MeshStandardMaterial({ color: '#c9b27d', roughness: 0.7 })
};

export const MATERIAL_THEME = {
  window: MATS.window,
  windowDark: MATS.windowDark,
  lantern: MATS.lantern,
  pearl: MATS.pearl,
  blossomA: MATS.blossomA,
  blossomB: MATS.blossomB,
  blossomC: MATS.blossomC,
  lotusFlower: MATS.lotusFlower
};

export function applyMaterialTheme(theme) {
  MATS.window.emissiveIntensity = theme.fx.window;
  MATS.lantern.emissiveIntensity = theme.fx.lantern;
  MATS.pearl.emissiveIntensity = 1.1 + theme.fx.halo * 3.2;
  MATS.pearl.emissive.set(theme.id === 'moon' ? '#bcd5ff' : '#ffd079');
  MATS.blossomA.emissiveIntensity = 0.08 + theme.fx.petal * 0.1;
  MATS.blossomB.emissiveIntensity = 0.06 + theme.fx.petal * 0.1;
  MATS.blossomC.emissiveIntensity = 0.08 + theme.fx.petal * 0.12;
  MATS.lotusFlower.emissiveIntensity = 0.1 + theme.fx.petal * 0.15;
}
