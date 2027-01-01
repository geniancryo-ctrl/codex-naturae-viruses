// Declarative plate-matched 3D presets & full 79-specimen 3DGS configs for Viruses (25), Bacteria (29), Minerals (25), and Exoplanets (29).
// Early Life stays permanently pure flat Victorian stone-lithograph (returns null).

export const EXOPLANET_3D = {
  hero: {
    type: 18,
    seed: 108.5,
    tilt: 0.36,
    r: 0.255,
    ell: 1.0,
    c1: [0.22, 0.14, 0.08],
    c2: [0.78, 0.56, 0.30],
    c3: [0.96, 0.84, 0.58],
    atm: [0.90, 0.68, 0.38],
    atmW: 0.09,
    light: [-0.62, 0.38, 0.69],
    clouds: 0.68,
    ringInner: 1.32,
    ringOuter: 2.58,
    initialView: { yaw: -0.35, pitch: 0.38, zoom: 1.0 },
  },
  e01: {
    type: 0, seed: 1.7, tilt: 0.40, r: 0.39, ell: 1.0,
    c1: [0.03, 0.14, 0.38], c2: [0.11, 0.30, 0.16], c3: [0.56, 0.48, 0.30],
    atm: [0.28, 0.62, 1.00], atmW: 0.085, light: [-0.66, 0.34, 0.67], clouds: 0.56,
  },
  e02: {
    type: 1, seed: 4.2, tilt: 0.42, r: 0.39, ell: 1.0,
    c1: [0.24, 0.08, 0.05], c2: [0.64, 0.25, 0.12], c3: [0.80, 0.48, 0.28],
    atm: [0.86, 0.48, 0.28], atmW: 0.055, light: [-0.68, 0.32, 0.66], clouds: 0.14,
  },
  e03: {
    type: 2, seed: 7.1, tilt: 0.18, r: 0.39, ell: 1.0,
    c1: [0.03, 0.19, 0.44], c2: [0.76, 0.84, 0.92], c3: [0.50, 0.24, 0.20],
    atm: [0.90, 0.42, 0.26], atmW: 0.08, light: [-0.46, 0.22, 0.86], clouds: 0.38,
  },
  e04: {
    type: 3, seed: 9.4, tilt: 0.26, r: 0.39, ell: 1.0,
    c1: [0.04, 0.16, 0.38], c2: [0.46, 0.26, 0.15], c3: [0.68, 0.46, 0.28],
    atm: [0.84, 0.46, 0.28], atmW: 0.08, light: [-0.64, 0.28, 0.72], clouds: 0.46,
  },
  e05: {
    type: 3, seed: 12.8, tilt: 0.32, r: 0.39, ell: 1.0,
    c1: [0.05, 0.14, 0.30], c2: [0.44, 0.15, 0.10], c3: [0.68, 0.32, 0.17],
    atm: [0.84, 0.50, 0.28], atmW: 0.075, light: [-0.66, 0.26, 0.70], clouds: 0.36,
  },
  e06: {
    type: 0, seed: 15.3, tilt: 0.34, r: 0.39, ell: 1.0,
    c1: [0.04, 0.22, 0.40], c2: [0.18, 0.36, 0.24], c3: [0.66, 0.52, 0.30],
    atm: [0.50, 0.74, 0.94], atmW: 0.085, light: [-0.64, 0.34, 0.69], clouds: 0.66,
  },
  e07: {
    type: 4, seed: 18.6, tilt: 0.22, r: 0.39, ell: 1.0,
    c1: [0.02, 0.22, 0.40], c2: [0.06, 0.48, 0.58], c3: [0.82, 0.92, 0.96],
    atm: [0.30, 0.76, 0.90], atmW: 0.095, light: [-0.64, 0.34, 0.69], clouds: 0.44,
  },
  e08: {
    type: 4, seed: 21.4, tilt: 0.18, r: 0.385, ell: 1.0,
    c1: [0.08, 0.20, 0.38], c2: [0.22, 0.44, 0.64], c3: [0.72, 0.85, 0.94],
    atm: [0.42, 0.68, 0.94], atmW: 0.11, light: [-0.64, 0.30, 0.71], clouds: 0.64,
  },
  e09: {
    type: 6, seed: 24.9, tilt: 0.14, r: 0.38, ell: 1.0,
    c1: [0.28, 0.44, 0.50], c2: [0.54, 0.68, 0.74], c3: [0.82, 0.88, 0.92],
    atm: [0.58, 0.78, 0.86], atmW: 0.125, light: [-0.62, 0.32, 0.72], clouds: 0.82,
  },
  e10: {
    type: 4, seed: 27.2, tilt: 0.26, r: 0.39, ell: 1.0,
    c1: [0.02, 0.09, 0.32], c2: [0.07, 0.24, 0.56], c3: [0.72, 0.84, 0.96],
    atm: [0.28, 0.54, 0.94], atmW: 0.095, light: [-0.66, 0.34, 0.67], clouds: 0.38,
  },
  e11: {
    type: 2, seed: 30.8, tilt: 0.20, r: 0.39, ell: 1.0,
    c1: [0.03, 0.16, 0.42], c2: [0.78, 0.86, 0.94], c3: [0.50, 0.60, 0.74],
    atm: [0.52, 0.74, 0.96], atmW: 0.08, light: [-0.42, 0.20, 0.89], clouds: 0.30,
  },
  e12: {
    type: 5, seed: 33.5, tilt: 0.18, r: 0.385, ell: 1.0,
    c1: [0.36, 0.26, 0.18], c2: [0.72, 0.58, 0.40], c3: [0.26, 0.33, 0.42],
    atm: [0.80, 0.64, 0.44], atmW: 0.09, light: [-0.68, 0.28, 0.68], clouds: 0.62,
  },
  e13: {
    type: 5, seed: 37.9, tilt: 0.22, r: 0.385, ell: 1.0,
    c1: [0.03, 0.13, 0.46], c2: [0.12, 0.36, 0.78], c3: [0.58, 0.78, 0.96],
    atm: [0.24, 0.56, 1.00], atmW: 0.105, light: [-0.66, 0.30, 0.69], clouds: 0.80,
  },
  e14: {
    type: 5, seed: 41.3, tilt: 0.12, r: 0.375, ell: 1.0,
    c1: [0.24, 0.40, 0.42], c2: [0.74, 0.60, 0.38], c3: [0.88, 0.82, 0.70],
    atm: [0.72, 0.74, 0.64], atmW: 0.125, light: [-0.62, 0.28, 0.73], clouds: 0.84,
  },
  e15: {
    type: 6, seed: 44.6, tilt: 0.18, r: 0.365, ell: 1.0,
    c1: [0.50, 0.34, 0.22], c2: [0.76, 0.56, 0.38], c3: [0.92, 0.76, 0.58],
    atm: [0.92, 0.66, 0.44], atmW: 0.16, light: [-0.62, 0.32, 0.72], clouds: 0.76,
  },
  e16: {
    type: 6, seed: 48.1, tilt: 0.12, r: 0.355, ell: 1.0,
    c1: [0.58, 0.46, 0.38], c2: [0.80, 0.68, 0.56], c3: [0.94, 0.86, 0.76],
    atm: [0.96, 0.78, 0.62], atmW: 0.185, light: [-0.60, 0.32, 0.73], clouds: 0.74,
  },
  e17: {
    type: 7, seed: 52.4, tilt: 0.20, r: 0.39, ell: 1.0,
    c1: [0.025, 0.022, 0.030], c2: [0.09, 0.055, 0.055], c3: [0.90, 0.18, 0.06],
    atm: [0.68, 0.16, 0.09], atmW: 0.075, light: [-0.66, 0.30, 0.69], clouds: 0.45,
  },
  e18: {
    type: 8, seed: 55.9, tilt: 0.16, r: 0.385, ell: 1.0,
    c1: [0.04, 0.05, 0.11], c2: [0.84, 0.38, 0.10], c3: [1.00, 0.82, 0.46],
    atm: [0.94, 0.52, 0.18], atmW: 0.10, light: [-0.88, 0.14, 0.45], clouds: 0.68,
  },
  e19: {
    type: 9, seed: 59.2, tilt: 0.28, r: 0.39, ell: 1.0,
    c1: [0.08, 0.06, 0.06], c2: [0.92, 0.28, 0.04], c3: [1.00, 0.78, 0.26],
    atm: [0.94, 0.40, 0.10], atmW: 0.08, light: [-0.62, 0.26, 0.74], clouds: 0.30,
  },
  e20: {
    type: 10, seed: 63.7, tilt: 0.24, r: 0.39, ell: 1.0,
    c1: [0.09, 0.07, 0.08], c2: [0.90, 0.34, 0.05], c3: [1.00, 0.84, 0.36],
    atm: [0.94, 0.56, 0.18], atmW: 0.085, light: [-0.82, 0.18, 0.54], clouds: 0.25,
  },
  e21: {
    type: 11, seed: 67.3, tilt: 0.20, r: 0.365, ell: 1.0,
    c1: [0.92, 0.48, 0.12], c2: [0.36, 0.64, 0.96], c3: [0.92, 0.95, 1.00],
    atm: [0.60, 0.82, 1.00], atmW: 0.165, light: [-0.56, 0.30, 0.77], clouds: 0.75,
  },
  e22: {
    type: 12, seed: 71.0, tilt: -0.20, r: 0.27, ell: 1.38,
    c1: [0.14, 0.06, 0.03], c2: [0.84, 0.32, 0.06], c3: [1.00, 0.78, 0.30],
    atm: [0.96, 0.52, 0.16], atmW: 0.12, light: [-0.72, 0.18, 0.67], clouds: 0.55,
    initialView: { yaw: 0.25, pitch: 0.14, zoom: 1.0 },
  },
  e23: {
    type: 13, seed: 74.5, tilt: -0.18, r: 0.265, ell: 1.0,
    c1: [0.10, 0.32, 0.50], c2: [0.62, 0.40, 0.26], c3: [0.60, 0.88, 0.96],
    atm: [0.46, 0.86, 1.00], atmW: 0.12, light: [-0.66, 0.26, 0.70], clouds: 0.64,
    initialView: { yaw: 0.22, pitch: 0.12, zoom: 1.0 },
  },
  e24: {
    type: 14, seed: 78.8, tilt: 0.20, r: 0.27, ell: 1.0,
    c1: [0.14, 0.38, 0.62], c2: [0.66, 0.46, 0.28], c3: [0.74, 0.90, 1.00],
    atm: [0.58, 0.82, 0.98], atmW: 0.13, light: [-0.64, 0.28, 0.71], clouds: 0.58,
    initialView: { yaw: 0.20, pitch: 0.12, zoom: 1.0 },
  },
  e25: {
    type: 15, seed: 82.1, tilt: 0.30, r: 0.365, ell: 1.0,
    c1: [0.10, 0.13, 0.15], c2: [0.24, 0.28, 0.30], c3: [0.16, 0.94, 0.68],
    atm: [0.18, 0.92, 0.66], atmW: 0.125, light: [-0.62, 0.28, 0.73], clouds: 0.35,
  },
  e26: {
    type: 16, seed: 86.6, tilt: 0.16, r: 0.385, ell: 1.0,
    c1: [0.05, 0.025, 0.035], c2: [0.56, 0.12, 0.06], c3: [0.96, 0.50, 0.14],
    atm: [0.76, 0.24, 0.10], atmW: 0.095, light: [-0.25, 0.25, 0.93], clouds: 0.72,
  },
  e27: {
    type: 16, seed: 90.4, tilt: 0.18, r: 0.385, ell: 1.0,
    c1: [0.20, 0.08, 0.03], c2: [0.80, 0.36, 0.08], c3: [0.98, 0.76, 0.32],
    atm: [0.92, 0.52, 0.14], atmW: 0.105, light: [-0.36, 0.24, 0.90], clouds: 0.78,
  },
  e28: {
    type: 17, seed: 95.2, tilt: 0.32, r: 0.39, ell: 1.0,
    c1: [0.26, 0.38, 0.54], c2: [0.58, 0.70, 0.82], c3: [0.88, 0.93, 0.98],
    atm: [0.62, 0.80, 0.96], atmW: 0.075, light: [-0.64, 0.34, 0.69], clouds: 0.20,
  },
};

// All 25 Viruses matched directly to assets/viruses/*.webp cryo-EM sculptural plates
export const VIRUS_3D = {
  hero: { form: 'phageT4',         animStyle: 'phage',  c1: [0.24, 0.36, 0.40], c2: [0.54, 0.70, 0.74], c3: [0.82, 0.90, 0.92], seed: 1,  initialView: { yaw: -0.28, pitch: 0.14, zoom: 1.04 } },
  v01:  { form: 'phageLambda',     animStyle: 'phage',  c1: [0.13, 0.40, 0.38], c2: [0.30, 0.66, 0.60], c3: [0.62, 0.86, 0.80], seed: 3,  initialView: { yaw: -0.22, pitch: 0.10, zoom: 1.04 } },
  v02:  { form: 'phiX174',         animStyle: 'pulse',  c1: [0.13, 0.38, 0.50], c2: [0.28, 0.60, 0.72], c3: [0.54, 0.82, 0.92], seed: 5,  initialView: { yaw: 0.25,  pitch: 0.18, zoom: 1.02 } },
  v03:  { form: 'm13Filament',     animStyle: 'ribbon', c1: [0.14, 0.46, 0.58], c2: [0.34, 0.72, 0.84], c3: [0.68, 0.92, 0.98], seed: 7,  initialView: { yaw: 0.10,  pitch: 0.06, zoom: 1.08 } },
  v04:  { form: 'adenovirus',      animStyle: 'pulse',  c1: [0.12, 0.30, 0.48], c2: [0.26, 0.52, 0.72], c3: [0.68, 0.82, 0.92], seed: 11, initialView: { yaw: 0.18,  pitch: 0.16, zoom: 1.02 } },
  v05:  { form: 'mimivirus',       animStyle: 'pulse',  c1: [0.16, 0.34, 0.32], c2: [0.30, 0.54, 0.48], c3: [0.70, 0.68, 0.40], seed: 13, initialView: { yaw: -0.20, pitch: 0.22, zoom: 1.02 } },
  v06:  { form: 'pandoravirus',    animStyle: 'pulse',  c1: [0.30, 0.25, 0.18], c2: [0.56, 0.48, 0.34], c3: [0.28, 0.56, 0.50], seed: 17, initialView: { yaw: 0.08,  pitch: 0.14, zoom: 1.04 } },
  v07:  { form: 'pithovirus',      animStyle: 'pulse',  c1: [0.42, 0.28, 0.14], c2: [0.74, 0.52, 0.24], c3: [0.90, 0.74, 0.44], seed: 19, initialView: { yaw: -0.18, pitch: 0.26, zoom: 1.04 } },
  v08:  { form: 'hsvCutaway',      animStyle: 'pulse',  c1: [0.38, 0.33, 0.24], c2: [0.70, 0.64, 0.46], c3: [0.34, 0.58, 0.80], seed: 23, initialView: { yaw: 0.00,  pitch: 0.08, zoom: 1.04 } },
  v09:  { form: 'vacciniaBrick',   animStyle: 'pulse',  c1: [0.40, 0.28, 0.18], c2: [0.68, 0.52, 0.36], c3: [0.84, 0.70, 0.52], seed: 29, initialView: { yaw: -0.24, pitch: 0.20, zoom: 1.04 } },
  v10:  { form: 'asfvIcosa',       animStyle: 'pulse',  c1: [0.46, 0.33, 0.12], c2: [0.78, 0.58, 0.24], c3: [0.94, 0.78, 0.42], seed: 31, initialView: { yaw: 0.20,  pitch: 0.12, zoom: 1.02 } },
  v11:  { form: 'hpvRosettes',     animStyle: 'pulse',  c1: [0.44, 0.32, 0.18], c2: [0.74, 0.58, 0.34], c3: [0.92, 0.78, 0.52], seed: 37, initialView: { yaw: -0.20, pitch: 0.16, zoom: 1.02 } },
  v12:  { form: 'hbvCutaway',      animStyle: 'pulse',  c1: [0.50, 0.26, 0.12], c2: [0.84, 0.50, 0.24], c3: [0.96, 0.78, 0.40], seed: 41, initialView: { yaw: 0.00,  pitch: 0.06, zoom: 1.04 } },
  v13:  { form: 'tmvRod',          animStyle: 'pulse',  c1: [0.48, 0.36, 0.12], c2: [0.78, 0.62, 0.26], c3: [0.94, 0.80, 0.44], seed: 43, initialView: { yaw: -0.35, pitch: 0.28, zoom: 1.06 } },
  v14:  { form: 'rotavirus',       animStyle: 'pulse',  c1: [0.50, 0.30, 0.12], c2: [0.82, 0.56, 0.24], c3: [0.96, 0.78, 0.46], seed: 47, initialView: { yaw: 0.14,  pitch: 0.16, zoom: 1.04 } },
  v15:  { form: 'sarsCov2',        animStyle: 'pulse',  c1: [0.34, 0.36, 0.39], c2: [0.76, 0.17, 0.16], c3: [0.94, 0.40, 0.36], seed: 53, initialView: { yaw: -0.22, pitch: 0.14, zoom: 1.04 } },
  v16:  { form: 'fluH1N1',         animStyle: 'pulse',  c1: [0.22, 0.32, 0.44], c2: [0.44, 0.62, 0.80], c3: [0.84, 0.42, 0.32], seed: 59, initialView: { yaw: 0.24,  pitch: 0.16, zoom: 1.04 } },
  v17:  { form: 'ebolaFigure8',    animStyle: 'ribbon', c1: [0.46, 0.17, 0.16], c2: [0.78, 0.36, 0.32], c3: [0.94, 0.64, 0.58], seed: 61, initialView: { yaw: 0.10,  pitch: 0.16, zoom: 1.06 } },
  v18:  { form: 'rabiesCutaway',   animStyle: 'pulse',  c1: [0.52, 0.22, 0.18], c2: [0.82, 0.42, 0.34], c3: [0.82, 0.64, 0.34], seed: 67, initialView: { yaw: -0.18, pitch: 0.14, zoom: 1.06 } },
  v19:  { form: 'hivCutaway',      animStyle: 'pulse',  c1: [0.38, 0.28, 0.16], c2: [0.74, 0.58, 0.34], c3: [0.88, 0.44, 0.18], seed: 71, initialView: { yaw: 0.00,  pitch: 0.08, zoom: 1.04 } },
  v20:  { form: 'dengueHerringbone', animStyle: 'pulse', c1: [0.12, 0.30, 0.58], c2: [0.88, 0.70, 0.22], c3: [0.28, 0.52, 0.84], seed: 73, initialView: { yaw: -0.25, pitch: 0.14, zoom: 1.02 } },
  v21:  { form: 'poliovirus',      animStyle: 'pulse',  c1: [0.44, 0.52, 0.58], c2: [0.74, 0.82, 0.86], c3: [0.94, 0.96, 0.98], seed: 79, initialView: { yaw: 0.18,  pitch: 0.16, zoom: 1.02 } },
  v22:  { form: 'vsvBullet',       animStyle: 'pulse',  c1: [0.24, 0.34, 0.42], c2: [0.52, 0.64, 0.74], c3: [0.78, 0.86, 0.92], seed: 83, initialView: { yaw: -0.24, pitch: 0.18, zoom: 1.06 } },
  v23:  { form: 'atvSpindle',      animStyle: 'pulse',  c1: [0.54, 0.36, 0.14], c2: [0.84, 0.62, 0.28], c3: [0.95, 0.84, 0.58], seed: 89, initialView: { yaw: -0.10, pitch: 0.12, zoom: 1.08 } },
  v24:  { form: 'norovirus',       animStyle: 'pulse',  c1: [0.50, 0.44, 0.34], c2: [0.78, 0.72, 0.58], c3: [0.94, 0.90, 0.80], seed: 97, initialView: { yaw: 0.20,  pitch: 0.14, zoom: 1.04 } },
};

// All 29 Bacteria matched directly to assets/bacteria/*.webp darkfield glass-gel plates
export const BACTERIA_3D = {
  hero: { form: 'giantSulfurFilament', behavior: 'corkscrew', ribbonWave: true, c1: [0.34, 0.68, 0.82], c2: [0.88, 0.94, 0.98], c3: [0.96, 0.84, 0.48], seed: 2,  initialView: { yaw: 0.08,  pitch: 0.08, zoom: 1.12 } },
  b01:  { form: 'ecoliHalo',           behavior: 'swimmer',                      c1: [0.20, 0.58, 0.82], c2: [0.46, 0.86, 0.98], c3: [0.82, 0.96, 1.00], seed: 4,  initialView: { yaw: -0.20, pitch: 0.14, zoom: 1.06 } },
  b02:  { form: 'staphCluster',        behavior: 'divider',                      c1: [0.78, 0.52, 0.12], c2: [0.96, 0.76, 0.28], c3: [1.00, 0.92, 0.56], seed: 6,  initialView: { yaw: 0.22,  pitch: 0.18, zoom: 1.02 } },
  b03:  { form: 'bacillusSpore',       behavior: 'divider',                      c1: [0.18, 0.58, 0.38], c2: [0.46, 0.88, 0.60], c3: [0.94, 0.96, 0.82], seed: 8,  initialView: { yaw: -0.18, pitch: 0.12, zoom: 1.04 } },
  b04:  { form: 'pseudoPolar',         behavior: 'swimmer',                      c1: [0.12, 0.60, 0.54], c2: [0.36, 0.88, 0.80], c3: [0.76, 0.98, 0.94], seed: 10, initialView: { yaw: -0.15, pitch: 0.12, zoom: 1.08 } },
  b05:  { form: 'vibrioComma',         behavior: 'swimmer',                      c1: [0.18, 0.62, 0.78], c2: [0.48, 0.88, 0.96], c3: [0.82, 0.96, 1.00], seed: 12, initialView: { yaw: 0.14,  pitch: 0.12, zoom: 1.08 } },
  b06:  { form: 'helicobacterTuft',    behavior: 'swimmer',                      c1: [0.68, 0.46, 0.14], c2: [0.94, 0.72, 0.30], c3: [1.00, 0.90, 0.58], seed: 14, initialView: { yaw: -0.16, pitch: 0.12, zoom: 1.08 } },
  b07:  { form: 'treponemaCoil',       behavior: 'corkscrew',                    c1: [0.60, 0.68, 0.74], c2: [0.86, 0.92, 0.96], c3: [0.96, 0.98, 1.00], seed: 16, initialView: { yaw: -0.12, pitch: 0.16, zoom: 1.12 } },
  b08:  { form: 'borreliaWave',        behavior: 'corkscrew',                    c1: [0.28, 0.64, 0.76], c2: [0.58, 0.90, 0.96], c3: [0.86, 0.98, 1.00], seed: 18, initialView: { yaw: 0.12,  pitch: 0.14, zoom: 1.12 } },
  b09:  { form: 'tbCord',              behavior: 'divider',                      c1: [0.62, 0.24, 0.30], c2: [0.88, 0.46, 0.52], c3: [0.98, 0.76, 0.80], seed: 20, initialView: { yaw: -0.16, pitch: 0.16, zoom: 1.08 } },
  b10:  { form: 'pneumoDiplococci',    behavior: 'divider',                      c1: [0.22, 0.44, 0.76], c2: [0.50, 0.74, 0.96], c3: [0.84, 0.92, 1.00], seed: 22, initialView: { yaw: 0.10,  pitch: 0.14, zoom: 1.04 } },
  b11:  { form: 'botulinumRacket',     behavior: 'divider',                      c1: [0.60, 0.38, 0.16], c2: [0.88, 0.64, 0.30], c3: [0.98, 0.90, 0.64], seed: 24, initialView: { yaw: -0.14, pitch: 0.10, zoom: 1.06 } },
  b12:  { form: 'lactoChain',          behavior: 'divider',                      c1: [0.56, 0.62, 0.50], c2: [0.82, 0.86, 0.74], c3: [0.96, 0.98, 0.90], seed: 26, initialView: { yaw: 0.08,  pitch: 0.12, zoom: 1.08 } },
  b13:  { form: 'bifidoCluster',       behavior: 'divider',                      c1: [0.44, 0.66, 0.58], c2: [0.72, 0.90, 0.82], c3: [0.92, 0.98, 0.94], seed: 28, initialView: { yaw: -0.18, pitch: 0.18, zoom: 1.04 } },
  b14:  { form: 'streptoTree',         behavior: 'divider',                      c1: [0.16, 0.42, 0.70], c2: [0.38, 0.70, 0.94], c3: [0.76, 0.90, 1.00], seed: 30, initialView: { yaw: -0.12, pitch: 0.10, zoom: 1.06 } },
  b15:  { form: 'deinoTetrad',         behavior: 'divider',                      c1: [0.68, 0.24, 0.22], c2: [0.92, 0.46, 0.42], c3: [1.00, 0.78, 0.74], seed: 32, initialView: { yaw: 0.14,  pitch: 0.16, zoom: 1.02 } },
  b16:  { form: 'fischeriTrio',        behavior: 'swimmer',   biolum: true,      c1: [0.14, 0.62, 0.80], c2: [0.42, 0.92, 0.98], c3: [0.82, 1.00, 1.00], seed: 34, initialView: { yaw: 0.12,  pitch: 0.14, zoom: 1.06 } },
  b17:  { form: 'thermusCross',        behavior: 'divider',                      c1: [0.72, 0.54, 0.14], c2: [0.94, 0.80, 0.32], c3: [1.00, 0.94, 0.66], seed: 36, initialView: { yaw: -0.14, pitch: 0.10, zoom: 1.06 } },
  b18:  { form: 'magnetoSpiral',       behavior: 'swimmer',   magnetic: true,    c1: [0.20, 0.60, 0.58], c2: [0.48, 0.86, 0.82], c3: [0.84, 0.94, 0.96], seed: 38, initialView: { yaw: -0.10, pitch: 0.16, zoom: 1.10 } },
  b19:  { form: 'cauloStalk',          behavior: 'divider',                      c1: [0.22, 0.62, 0.50], c2: [0.48, 0.88, 0.74], c3: [0.84, 0.98, 0.90], seed: 40, initialView: { yaw: -0.12, pitch: 0.10, zoom: 1.08 } },
  b20:  { form: 'spirulinaCoil',       behavior: 'corkscrew',                    c1: [0.14, 0.56, 0.30], c2: [0.36, 0.84, 0.48], c3: [0.72, 0.96, 0.72], seed: 42, initialView: { yaw: -0.16, pitch: 0.18, zoom: 1.10 } },
  b21:  { form: 'nostocNecklace',      behavior: 'divider',                      c1: [0.22, 0.58, 0.40], c2: [0.48, 0.82, 0.58], c3: [0.94, 0.78, 0.30], seed: 44, initialView: { yaw: 0.14,  pitch: 0.18, zoom: 1.08 } },
  b22:  { form: 'prochloroTrio',       behavior: 'divider',                      c1: [0.16, 0.60, 0.44], c2: [0.40, 0.88, 0.70], c3: [0.80, 0.98, 0.88], seed: 46, initialView: { yaw: 0.12,  pitch: 0.16, zoom: 1.04 } },
  b23:  { form: 'myxoSwarm',           behavior: 'divider',                      c1: [0.64, 0.44, 0.14], c2: [0.90, 0.70, 0.28], c3: [0.98, 0.86, 0.52], seed: 48, initialView: { yaw: -0.22, pitch: 0.18, zoom: 1.06 } },
  b24:  { form: 'bdelloPredator',      behavior: 'swimmer',                      c1: [0.36, 0.58, 0.70], c2: [0.66, 0.86, 0.94], c3: [0.88, 0.96, 1.00], seed: 50, initialView: { yaw: -0.16, pitch: 0.12, zoom: 1.08 } },
  b25:  { form: 'mycoFlask',           behavior: 'divider',                      c1: [0.18, 0.52, 0.62], c2: [0.46, 0.80, 0.88], c3: [0.80, 0.94, 0.98], seed: 52, initialView: { yaw: -0.20, pitch: 0.12, zoom: 1.04 } },
  b26:  { form: 'rhodoTrio',           behavior: 'divider',                      c1: [0.54, 0.16, 0.22], c2: [0.82, 0.34, 0.40], c3: [0.96, 0.66, 0.70], seed: 54, initialView: { yaw: 0.16,  pitch: 0.14, zoom: 1.06 } },
  b27:  { form: 'rhizoTrio',           behavior: 'divider',                      c1: [0.62, 0.52, 0.32], c2: [0.86, 0.76, 0.52], c3: [0.98, 0.92, 0.74], seed: 56, initialView: { yaw: -0.14, pitch: 0.16, zoom: 1.04 } },
  b28:  { form: 'acidiPyrite',         behavior: 'divider',                      c1: [0.64, 0.36, 0.12], c2: [0.90, 0.60, 0.26], c3: [0.80, 0.72, 0.44], seed: 58, initialView: { yaw: 0.34,  pitch: 0.26, zoom: 1.04 } },
};

// All 25 Minerals matched to assets/minerals/*.webp crystal habits, matrices, and optical shaders
export const MINERAL_3D = {
  hero: { form: 'emeraldCluster',     growthHabit: 'hexPrism',        c1: [0.06, 0.52, 0.28], c2: [0.16, 0.78, 0.46], c3: [0.52, 0.96, 0.72], matrixCol: [0.22, 0.22, 0.23], seed: 101, initialView: { yaw: -0.32, pitch: 0.26, zoom: 1.04 } },
  m01:  { form: 'azuriteBlades',      growthHabit: 'blade',           c1: [0.06, 0.16, 0.54], c2: [0.14, 0.34, 0.82], c3: [0.42, 0.62, 0.98], matrixCol: [0.22, 0.24, 0.28], seed: 103, initialView: { yaw: 0.24,  pitch: 0.28, zoom: 1.04 } },
  m02:  { form: 'lazuriteMassive',    growthHabit: 'cube',            c1: [0.08, 0.20, 0.62], c2: [0.18, 0.38, 0.84], c3: [0.88, 0.74, 0.30], matrixCol: [0.76, 0.75, 0.72], seed: 105, initialView: { yaw: -0.26, pitch: 0.24, zoom: 1.04 } },
  m03:  { form: 'aquaTower',          growthHabit: 'hexPrism',        c1: [0.38, 0.74, 0.88], c2: [0.66, 0.90, 0.97], c3: [0.90, 0.98, 1.00], matrixCol: [0.82, 0.80, 0.76], seed: 107, initialView: { yaw: 0.20,  pitch: 0.20, zoom: 1.04 } },
  m04:  { form: 'celestineGeode',     growthHabit: 'point',           c1: [0.48, 0.68, 0.86], c2: [0.72, 0.86, 0.96], c3: [0.90, 0.95, 1.00], matrixCol: [0.64, 0.63, 0.60], seed: 109, initialView: { yaw: -0.18, pitch: 0.34, zoom: 1.04 } },
  m05:  { form: 'fluoriteCubes',      growthHabit: 'cube',            c1: [0.16, 0.56, 0.50], c2: [0.34, 0.78, 0.70], c3: [0.68, 0.94, 0.88], matrixCol: [0.24, 0.28, 0.28], seed: 111, initialView: { yaw: 0.38,  pitch: 0.30, zoom: 1.04 } },
  m06:  { form: 'malachiteBotryoidal',growthHabit: 'dome',            c1: [0.06, 0.36, 0.18], c2: [0.18, 0.64, 0.36], c3: [0.44, 0.86, 0.56], matrixCol: [0.12, 0.22, 0.16], seed: 113, initialView: { yaw: -0.22, pitch: 0.30, zoom: 1.04 } },
  m07:  { form: 'dioptaseCluster',    growthHabit: 'rhomb',           c1: [0.04, 0.48, 0.42], c2: [0.12, 0.72, 0.62], c3: [0.44, 0.94, 0.84], matrixCol: [0.84, 0.82, 0.77], seed: 115, initialView: { yaw: 0.24,  pitch: 0.28, zoom: 1.04 } },
  m08:  { form: 'peridotCluster',     growthHabit: 'point',           c1: [0.34, 0.54, 0.10], c2: [0.58, 0.80, 0.20], c3: [0.84, 0.96, 0.46], matrixCol: [0.34, 0.32, 0.24], seed: 117, initialView: { yaw: -0.28, pitch: 0.26, zoom: 1.04 } },
  m09:  { form: 'sulfurDipyramids',   growthHabit: 'octa',            c1: [0.76, 0.66, 0.10], c2: [0.94, 0.86, 0.22], c3: [1.00, 0.96, 0.54], matrixCol: [0.68, 0.64, 0.46], seed: 119, initialView: { yaw: 0.26,  pitch: 0.26, zoom: 1.04 } },
  m10:  { form: 'goldDendrite',       growthHabit: 'goldLeaf',        c1: [0.78, 0.56, 0.14], c2: [0.96, 0.78, 0.28], c3: [1.00, 0.92, 0.56], matrixCol: [0.82, 0.80, 0.75], seed: 121, initialView: { yaw: -0.22, pitch: 0.22, zoom: 1.04 } },
  m11:  { form: 'pyriteCubes',        growthHabit: 'cube',            c1: [0.64, 0.58, 0.34], c2: [0.84, 0.76, 0.48], c3: [0.96, 0.92, 0.72], matrixCol: [0.46, 0.44, 0.38], seed: 123, initialView: { yaw: 0.42,  pitch: 0.32, zoom: 1.04 } },
  m12:  { form: 'citrineCluster',     growthHabit: 'point',           c1: [0.66, 0.40, 0.08], c2: [0.90, 0.64, 0.18], c3: [1.00, 0.86, 0.44], matrixCol: [0.54, 0.46, 0.32], seed: 125, initialView: { yaw: -0.24, pitch: 0.26, zoom: 1.04 } },
  m13:  { form: 'wulfenitePlates',    growthHabit: 'plate',           c1: [0.78, 0.34, 0.06], c2: [0.96, 0.54, 0.12], c3: [1.00, 0.78, 0.34], matrixCol: [0.56, 0.44, 0.30], seed: 127, initialView: { yaw: 0.28,  pitch: 0.28, zoom: 1.04 } },
  m14:  { form: 'vanadiniteBarrels',  growthHabit: 'barrel',          c1: [0.68, 0.14, 0.08], c2: [0.90, 0.28, 0.14], c3: [1.00, 0.54, 0.30], matrixCol: [0.80, 0.73, 0.65], seed: 129, initialView: { yaw: -0.24, pitch: 0.30, zoom: 1.04 } },
  m15:  { form: 'rhodoRhomb',         growthHabit: 'rhomb',           c1: [0.76, 0.14, 0.24], c2: [0.94, 0.30, 0.38], c3: [1.00, 0.60, 0.66], matrixCol: [0.24, 0.23, 0.24], seed: 131, initialView: { yaw: 0.22,  pitch: 0.24, zoom: 1.04 } },
  m16:  { form: 'cinnabarTwins',      growthHabit: 'rhomb',           c1: [0.56, 0.08, 0.09], c2: [0.82, 0.16, 0.16], c3: [0.98, 0.40, 0.36], matrixCol: [0.84, 0.82, 0.78], seed: 133, initialView: { yaw: -0.24, pitch: 0.26, zoom: 1.04 } },
  m17:  { form: 'rubyBarrel',         growthHabit: 'hexPrism',        c1: [0.60, 0.08, 0.22], c2: [0.88, 0.18, 0.36], c3: [1.00, 0.48, 0.62], matrixCol: [0.86, 0.85, 0.82], seed: 135, initialView: { yaw: 0.26,  pitch: 0.24, zoom: 1.04 } },
  m18:  { form: 'tourmalinePair',     growthHabit: 'tourmalinePrism', c1: [0.16, 0.62, 0.36], c2: [0.88, 0.28, 0.48], c3: [0.94, 0.88, 0.86], matrixCol: [0.32, 0.34, 0.32], seed: 137, initialView: { yaw: -0.18, pitch: 0.22, zoom: 1.04 } },
  m19:  { form: 'realgarBlades',      growthHabit: 'blade',           c1: [0.72, 0.14, 0.08], c2: [0.94, 0.28, 0.14], c3: [1.00, 0.58, 0.30], matrixCol: [0.64, 0.62, 0.58], seed: 139, initialView: { yaw: 0.22,  pitch: 0.26, zoom: 1.04 } },
  m20:  { form: 'labradoriteSlab',    growthHabit: 'iridSlab',        c1: [0.18, 0.21, 0.26], c2: [0.16, 0.62, 0.96], c3: [0.96, 0.78, 0.26], matrixCol: [0.16, 0.18, 0.21], seed: 141, initialView: { yaw: -0.18, pitch: 0.20, zoom: 1.04 } },
  m21:  { form: 'blackOpalSeam',      growthHabit: 'opalGem',         c1: [0.09, 0.11, 0.15], c2: [0.14, 0.92, 0.64], c3: [0.96, 0.36, 0.24], matrixCol: [0.11, 0.12, 0.15], seed: 143, initialView: { yaw: 0.20,  pitch: 0.22, zoom: 1.04 } },
  m22:  { form: 'stibniteSwords',     growthHabit: 'sword',           c1: [0.46, 0.50, 0.55], c2: [0.74, 0.78, 0.84], c3: [0.94, 0.96, 1.00], matrixCol: [0.24, 0.25, 0.28], seed: 145, initialView: { yaw: -0.18, pitch: 0.18, zoom: 1.04 } },
  m23:  { form: 'galenaCubes',        growthHabit: 'cube',            c1: [0.38, 0.41, 0.46], c2: [0.64, 0.68, 0.74], c3: [0.88, 0.90, 0.94], matrixCol: [0.22, 0.23, 0.25], seed: 147, initialView: { yaw: 0.38,  pitch: 0.30, zoom: 1.04 } },
  m24:  { form: 'diamondOcta',        growthHabit: 'diamond',         c1: [0.82, 0.90, 0.96], c2: [0.96, 0.98, 1.00], c3: [1.00, 1.00, 1.00], matrixCol: [0.20, 0.21, 0.22], seed: 149, initialView: { yaw: -0.20, pitch: 0.24, zoom: 1.04 } },
};

export function getSpecimen3DPreset(bookId, specimen) {
  if (!specimen) return null;
  const id = specimen.id;
  if (bookId === 'exoplanets') return EXOPLANET_3D[id] || EXOPLANET_3D.e01;
  if (bookId === 'viruses') return VIRUS_3D[id] || VIRUS_3D.v15;
  if (bookId === 'bacteria') return BACTERIA_3D[id] || BACTERIA_3D.b01;
  if (bookId === 'minerals') return MINERAL_3D[id] || MINERAL_3D.hero;
  // Early Life stays permanently pure flat Victorian stone-lithograph
  return null;
}

// Full 79-specimen 3D Gaussian Splatting (TripoSplat SPZ v3) configuration across Vols I–III
// 3 flagship demos keep exact tuned camera angles & emerald crystal slots; m20/m21 override play-of-color tint.
const METALLIC_MINERALS = new Set(['m10', 'm11', 'm22', 'm23']);

function rgbToHex(rgb) {
  const toByte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  return (toByte(rgb[0]) << 16) | (toByte(rgb[1]) << 8) | toByte(rgb[2]);
}

const SPLAT_3D_OVERRIDES = {
  'viruses:hero': {
    initYaw: 0.10,
    initPitch: 0.08,
    camDist: 2.04,
  },
  'viruses:v05': {
    initYaw: 0.12,
    initPitch: 0.10,
    camDist: 2.04,
  },
  'viruses:v15': {
    initYaw: 0.42,
    initPitch: 0.34,
    initZoom: 1.0,
    camDist: 1.88,
  },
  'bacteria:b03': {
    rootRotX: Math.PI * 1.5,
    initYaw: 0.04,
    initPitch: 0.10,
    camDist: 1.84,
  },
  'bacteria:b05': {
    tiltZ: 0.42,
    initYaw: 0.04,
    initPitch: 0.06,
    initZoom: 1.05,
    camDist: 1.65,
  },
  'bacteria:b14': {
    rootRotX: Math.PI * 1.5,
    initYaw: 0.04,
    initPitch: 0.08,
    camDist: 1.88,
  },
  'bacteria:b15': {
    rootRotX: Math.PI * 0.5,
    initYaw: 0.10,
    initPitch: 0.10,
    camDist: 1.88,
  },
  'bacteria:b22': {
    rootRotX: Math.PI * 1.5,
    initYaw: 0.06,
    initPitch: 0.08,
    camDist: 1.84,
  },
  'minerals:hero': {
    initYaw: -0.05,
    initPitch: 0.14,
    initZoom: 1.02,
    camDist: 1.78,
    crystalColor: 0x045d36,
    crystalSlots: [
      { pos: [-0.28, -0.10,  0.14], dir: [-0.48, 0.84,  0.26], r: 0.042, h: 0.24 },
      { pos: [ 0.25, -0.12,  0.14], dir: [ 0.44, 0.84,  0.32], r: 0.040, h: 0.22 },
      { pos: [-0.16, -0.22,  0.20], dir: [-0.26, 0.84,  0.48], r: 0.036, h: 0.20 },
      { pos: [ 0.14, -0.24,  0.21], dir: [ 0.22, 0.82,  0.54], r: 0.034, h: 0.19 },
      { pos: [-0.36, -0.15, -0.04], dir: [-0.66, 0.74,  0.12], r: 0.038, h: 0.21 },
      { pos: [ 0.32, -0.15, -0.06], dir: [ 0.62, 0.76, -0.18], r: 0.038, h: 0.20 },
      { pos: [-0.20, -0.04, -0.20], dir: [-0.36, 0.86, -0.36], r: 0.044, h: 0.23 },
      { pos: [ 0.20, -0.06, -0.20], dir: [ 0.36, 0.84, -0.40], r: 0.042, h: 0.21 },
      { pos: [-0.02, -0.28,  0.23], dir: [-0.04, 0.74,  0.67], r: 0.032, h: 0.17 },
      { pos: [-0.32, -0.24,  0.10], dir: [-0.60, 0.70,  0.38], r: 0.030, h: 0.16 },
      { pos: [ 0.30, -0.24,  0.12], dir: [ 0.56, 0.72,  0.40], r: 0.031, h: 0.16 },
      { pos: [ 0.02, -0.08, -0.24], dir: [ 0.06, 0.82, -0.57], r: 0.040, h: 0.20 },
    ],
  },
  'minerals:m10': { camDist: 1.92 },
  'minerals:m20': { crystalColor: 0x1b6ca8 }, // Labradorite iridescence
  'minerals:m21': { crystalColor: 0x18a878 }, // Black opal play-of-color
};

export const SPLAT_3D_ASSETS = SPLAT_3D_OVERRIDES;

export function getSpecimenSplatConfig(bookId, id) {
  if (!bookId || !id) return null;
  const ov = SPLAT_3D_OVERRIDES[`${bookId}:${id}`] || null;

  if (bookId === 'viruses') {
    const preset = VIRUS_3D[id];
    if (!preset) return null;
    return {
      url: `./assets/splats/viruses-${id}.bin`,
      mode: 'divide',
      behavior: 'virus',
      animStyle: preset.animStyle || 'pulse',
      maxCount: 16,
      rotY: Math.PI / 2,
      rootRotX: Math.PI,
      tiltZ: 0,
      initYaw: 0.14,
      initPitch: 0.10,
      initZoom: 1.0,
      camDist: 1.84,
      ...(ov || {}),
    };
  }

  if (bookId === 'bacteria') {
    const preset = BACTERIA_3D[id];
    if (!preset) return null;
    const beh = preset.behavior || 'divider';
    const isSwim = beh === 'swimmer' || beh === 'corkscrew';
    return {
      url: `./assets/splats/bacteria-${id}.bin`,
      mode: isSwim ? 'swim' : 'divide',
      behavior: beh,
      maxCount: isSwim ? undefined : 8,
      rotY: Math.PI / 2,
      rootRotX: Math.PI,
      tiltZ: 0,
      initYaw: 0.08,
      initPitch: 0.08,
      initZoom: 1.02,
      camDist: 1.74,
      ...(ov || {}),
    };
  }

  if (bookId === 'minerals') {
    const preset = MINERAL_3D[id];
    if (!preset) return null;
    const blended = [
      preset.c1[0] * 0.55 + preset.c2[0] * 0.45,
      preset.c1[1] * 0.55 + preset.c2[1] * 0.45,
      preset.c1[2] * 0.55 + preset.c2[2] * 0.45,
    ];
    return {
      url: `./assets/splats/minerals-${id}.bin`,
      mode: 'grow',
      behavior: 'crystal',
      growthHabit: preset.growthHabit || 'hexPrism',
      maxCount: 12,
      metallic: METALLIC_MINERALS.has(id),
      crystalColor: rgbToHex(blended),
      rotY: Math.PI / 2,
      rootRotX: Math.PI,
      tiltZ: 0,
      initYaw: -0.06,
      initPitch: 0.14,
      initZoom: 1.02,
      camDist: 1.78,
      ...(ov || {}),
    };
  }

  // Exoplanets uses unified GLSL raymarching; Early Life remains permanently pure flat stone-lithograph.
  return null;
}
