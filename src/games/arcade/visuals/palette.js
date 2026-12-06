export const PALETTES = {
  runner: {
    skyTop: 0x9fe3ff,
    skyBottom: 0xfff4c9,
    sun: 0xffe27a,
    hillFar: 0xb9ecce,
    hillMid: 0x8fdcb4,
    hillNear: 0x66c98f,
    ground: 0x7fcf6a,
    groundDark: 0x4a9e55,
    gate: 0x2ec27e,
    gateGlow: 0x9cf7c9,
    wall: 0xff6b6b,
    wallDark: 0xd64545,
    ink: 0x17324d,
    cloud: 0xffffff,
  },
  catcher: {
    skyTop: 0xbfe6ff,
    skyBottom: 0xffe8f4,
    hillFar: 0xc9e7ff,
    hillNear: 0x9fd6c8,
    ground: 0x8bd17c,
    groundDark: 0x4f9c5f,
    platform: 0x5ec6f5,
    platformDark: 0x2f8fd0,
    chip: 0xffffff,
    ink: 0x17324d,
  },
  asteroid: {
    skyTop: 0x2b1e5e,
    skyMid: 0x5b3fa8,
    skyBottom: 0xffb3d9,
    nebulaA: 0x8f6bff,
    nebulaB: 0xff8fc7,
    planet: 0x7fe0d0,
    shield: 0x5ef2d6,
    laser: 0x67e8f9,
    meteor: 0xb98a6a,
    meteorDark: 0x6f4a34,
    ink: 0x1a1038,
  },
};

export function hexNumberToCss(value) {
  return `#${Number(value).toString(16).padStart(6, '0')}`;
}
