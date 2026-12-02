// ---- humanoid torso, head, hair and beard ------------------------------------------------------
// Face and hair offsets are fractions of the head radius, so they follow the build.

const EYE_COLOR = 0x1e1612;
const MOUTH_COLOR = 0x8a4a3a;

const TORSO = {
  hipsWidth: 0.92,
  hipsHeight: 0.45,
  chestY: 0.38,
  chestHeight: 0.62,
  chestDepth: 1.05,
  chestAo: 0.15,
  beltY: 0.32,
  beltWidth: 0.96,
  beltHeight: 0.07,
  beltDepth: 1.1,
  buckleY: 0.33,
  buckleZ: 0.56,
  apronDrop: 0.6,
  apronZ: 0.55,
  apronWidth: 0.75,
  apronHeight: 1.15,
  skirtDrop: 0.8,
  skirtHemWidth: 0.82,
  skirtKneeWidth: 0.62,
  skirtKneeHeight: 0.55,
  skirtWaistWidth: 0.5,
  skirtTop: 0.02,
  skirtSegments: 9,
  mailY: 0.05,
  mailWidth: 1.04,
  mailHeight: 0.55,
  mailDepth: 1.08,
};

function drawTorso(look: ActorLookFull, p: HumanoidProportions): void {
  const { torsoH, torsoW, torsoD, legH } = p;
  box(
    0,
    0,
    0,
    torsoW * TORSO.hipsWidth,
    torsoH * TORSO.hipsHeight,
    torsoD,
    look.dress ?? look.pants,
    PAT.NOISE,
  );
  box(
    0,
    torsoH * TORSO.chestY,
    0,
    torsoW,
    torsoH * TORSO.chestHeight,
    torsoD * TORSO.chestDepth,
    look.shirt,
    PAT.NOISE,
    { ao: TORSO.chestAo },
  );
  box(
    0,
    torsoH * TORSO.beltY,
    0,
    torsoW * TORSO.beltWidth,
    TORSO.beltHeight,
    torsoD * TORSO.beltDepth,
    look.belt,
    0,
  );
  box(0, torsoH * TORSO.buckleY, torsoD * TORSO.buckleZ, 0.06, 0.05, 0.02, MET.brass, PAT.METAL);
  if (look.apron) {
    box(
      0,
      -torsoH * TORSO.apronDrop,
      torsoD * TORSO.apronZ,
      torsoW * TORSO.apronWidth,
      torsoH * TORSO.apronHeight,
      0.02,
      look.apron,
      PAT.NOISE,
    );
  }
  if (look.dress) drawSkirt(look.dress, torsoW, legH);
  if (look.mail) {
    box(
      0,
      torsoH * TORSO.mailY,
      0,
      torsoW * TORSO.mailWidth,
      torsoH * TORSO.mailHeight,
      torsoD * TORSO.mailDepth,
      MET.steel,
      PAT.METAL,
    );
  }
}

function drawSkirt(color: number, torsoW: number, legH: number): void {
  const skirtBottom = legH * TORSO.skirtDrop;
  lathe(
    0,
    -skirtBottom,
    0,
    [
      [torsoW * TORSO.skirtHemWidth, 0],
      [torsoW * TORSO.skirtKneeWidth, legH * TORSO.skirtKneeHeight],
      [torsoW * TORSO.skirtWaistWidth, skirtBottom + TORSO.skirtTop],
      [0.001, skirtBottom + TORSO.skirtTop],
    ],
    TORSO.skirtSegments,
    color,
    PAT.NOISE,
  );
}

const NECK = { topRadius: 0.05, baseRadius: 0.06, height: 0.07, segments: 6 };
const SKULL = { stretchY: 1.08, widthSegments: 12, heightSegments: 9 };
const FACE = {
  eyeSpread: 0.36,
  eyeY: 0.08,
  eyeZ: 0.9,
  eyeRadius: 0.13,
  eyeSegments: { ws: 6, hs: 4 },
  browY: 0.3,
  browZ: 0.92,
  browWidth: 0.32,
  browHeight: 0.018,
  browDepth: 0.02,
  earSpread: 0.98,
  earY: -0.05,
  earRadius: 0.18,
  earFlatten: 0.5,
  noseY: -0.25,
  noseZ: 0.98,
  noseRadius: 0.13,
  noseLength: 0.32,
  noseSegments: 5,
  noseShade: 0.92,
  mouthY: -0.48,
  mouthZ: 0.9,
  mouthWidth: 0.38,
};

function drawHead(look: ActorLookFull, p: HumanoidProportions): void {
  const { torsoH, headR, headY, scale } = p;
  cyl(
    0,
    torsoH,
    0,
    NECK.topRadius * scale,
    NECK.baseRadius * scale,
    NECK.height,
    NECK.segments,
    look.skin,
    0,
  );
  ball(0, headY - headR, 0, headR, look.skin, 0, {
    sy: SKULL.stretchY,
    ws: SKULL.widthSegments,
    hs: SKULL.heightSegments,
  });
  for (const side of [-1, 1]) {
    ball(
      side * headR * FACE.eyeSpread,
      headY + headR * FACE.eyeY,
      headR * FACE.eyeZ,
      headR * FACE.eyeRadius,
      EYE_COLOR,
      0,
      FACE.eyeSegments,
    );
    box(
      side * headR * FACE.eyeSpread,
      headY + headR * FACE.browY,
      headR * FACE.browZ,
      headR * FACE.browWidth,
      FACE.browHeight,
      FACE.browDepth,
      look.brow ?? look.hair,
      0,
    );
    ball(
      side * headR * FACE.earSpread,
      headY + headR * FACE.earY,
      0,
      headR * FACE.earRadius,
      look.skin,
      0,
      {
        ...FACE.eyeSegments,
        sx: FACE.earFlatten,
      },
    );
  }
  cone(
    0,
    headY + headR * FACE.noseY,
    headR * FACE.noseZ,
    headR * FACE.noseRadius,
    headR * FACE.noseLength,
    FACE.noseSegments,
    shade(look.skin, FACE.noseShade),
    0,
    { rx: PI / 2 },
  );
  box(
    0,
    headY + headR * FACE.mouthY,
    headR * FACE.mouthZ,
    headR * FACE.mouthWidth,
    0.02,
    0.02,
    MOUTH_COLOR,
    0,
  );
}

const HAIR = {
  capLift: 0.12,
  capBack: -0.06,
  capRadius: 1.06,
  capStretchY: 1.02,
  fringeY: 0.15,
  fringeZ: 0.55,
  fringeWidth: 1.7,
  fringeHeight: 0.42,
  fringeDepth: 0.5,
  fringeTilt: -0.25,
  longY: -2.4,
  longZ: -0.45,
  longWidth: 1.9,
  longHeight: 2.2,
  longDepth: 0.9,
  bunY: 0.75,
  bunZ: -0.6,
  bunRadius: 0.45,
  ponyKnotY: 0.2,
  ponyKnotZ: -1.0,
  ponyKnotRadius: 0.3,
  ponyTailY: -1.6,
  ponyTailZ: -1.1,
  ponyTailWidth: 0.4,
  ponyTailLength: 1.7,
  ponyTailTilt: 0.15,
  braidSpread: 0.7,
  braidY: -2.2,
  braidZ: 0.1,
  braidWidth: 0.32,
  braidLength: 1.9,
};

function drawHair(look: ActorLookFull, p: HumanoidProportions): void {
  const { headR, headY } = p;
  const color = look.hair;
  const style = look.hairStyle;
  if (style !== "bald") {
    ball(
      0,
      headY - headR + headR * HAIR.capLift,
      headR * HAIR.capBack,
      headR * HAIR.capRadius,
      color,
      PAT.NOISE,
      {
        sy: HAIR.capStretchY,
        ws: 12,
        hs: 8,
      },
    );
    box(
      0,
      headY + headR * HAIR.fringeY,
      headR * HAIR.fringeZ,
      headR * HAIR.fringeWidth,
      headR * HAIR.fringeHeight,
      headR * HAIR.fringeDepth,
      color,
      PAT.NOISE,
      { rx: HAIR.fringeTilt },
    );
  }
  if (style === "long") {
    box(
      0,
      headY + headR * HAIR.longY,
      headR * HAIR.longZ,
      headR * HAIR.longWidth,
      headR * HAIR.longHeight,
      headR * HAIR.longDepth,
      color,
      PAT.NOISE,
    );
  }
  if (style === "bun") {
    ball(0, headY + headR * HAIR.bunY, headR * HAIR.bunZ, headR * HAIR.bunRadius, color, PAT.NOISE);
  }
  if (style === "pony") {
    ball(
      0,
      headY + headR * HAIR.ponyKnotY,
      headR * HAIR.ponyKnotZ,
      headR * HAIR.ponyKnotRadius,
      color,
      PAT.NOISE,
    );
    box(
      0,
      headY + headR * HAIR.ponyTailY,
      headR * HAIR.ponyTailZ,
      headR * HAIR.ponyTailWidth,
      headR * HAIR.ponyTailLength,
      headR * HAIR.ponyTailWidth,
      color,
      PAT.NOISE,
      { rx: HAIR.ponyTailTilt },
    );
  }
  if (style === "braids") {
    for (const side of [-1, 1]) {
      box(
        side * headR * HAIR.braidSpread,
        headY + headR * HAIR.braidY,
        headR * HAIR.braidZ,
        headR * HAIR.braidWidth,
        headR * HAIR.braidLength,
        headR * HAIR.braidWidth,
        color,
        PAT.NOISE,
      );
    }
  }
}

const DEFAULT_HORN_COLOR = 0x2a1a14;
const ELF_EAR = { spread: 0.95, y: -0.1, radius: 0.14, length: 0.7, segments: 4, splay: 1.1 };
const HORN = {
  spread: 0.55,
  y: 0.55,
  z: 0.1,
  radius: 0.2,
  length: 0.85,
  segments: 5,
  splay: 0.45,
  tilt: -0.2,
};

// Pointed elf ears and curved horns; a helmet carries its own horns.
function drawEarsAndHorns(look: ActorLookFull, p: HumanoidProportions): void {
  const { headR, headY } = p;
  if (look.ears === "elf") {
    for (const side of [-1, 1]) {
      cone(
        side * headR * ELF_EAR.spread,
        headY + headR * ELF_EAR.y,
        0,
        headR * ELF_EAR.radius,
        headR * ELF_EAR.length,
        ELF_EAR.segments,
        look.skin,
        0,
        { rz: -side * ELF_EAR.splay },
      );
    }
  }
  if (look.horns && look.hat !== "helmet") {
    for (const side of [-1, 1]) {
      cone(
        side * headR * HORN.spread,
        headY + headR * HORN.y,
        headR * HORN.z,
        headR * HORN.radius,
        headR * HORN.length,
        HORN.segments,
        look.hornC ?? DEFAULT_HORN_COLOR,
        0,
        { rz: -side * HORN.splay, rx: HORN.tilt },
      );
    }
  }
}

const TAIL = {
  rootDrop: 0.05,
  rootBack: 0.55,
  swing: 0.9,
  shaftY: -0.4,
  shaftTopRadius: 0.02,
  shaftBaseRadius: 0.035,
  shaftLength: 0.55,
  shaftSegments: 5,
  tipY: 0.12,
  tipRadius: 0.06,
  tipLength: 0.14,
  tipSegments: 4,
};

function drawTail(look: ActorLookFull, p: HumanoidProportions): void {
  const { torsoH, torsoD } = p;
  B.push(0, -torsoH * TAIL.rootDrop, -torsoD * TAIL.rootBack, 0, TAIL.swing);
  cyl(
    0,
    TAIL.shaftY,
    0,
    TAIL.shaftTopRadius,
    TAIL.shaftBaseRadius,
    TAIL.shaftLength,
    TAIL.shaftSegments,
    look.skin,
    0,
  );
  cone(0, TAIL.tipY, 0, TAIL.tipRadius, TAIL.tipLength, TAIL.tipSegments, look.skin, 0);
  B.pop();
}

const BEARD = {
  full: { y: -1.25, z: 0.48, radius: 0.62, stretchY: 1.1, flatten: 0.8 },
  long: { y: -1.2, z: 0.5, radius: 0.7, flatten: 0.8 },
  longTip: { y: -2.9, z: 0.62, radius: 0.62, length: 1.9, segments: 6 },
  longRing: { spread: 0.25, y: -3.1, z: 0.7, radius: 0.12, length: 0.14, segments: 6 },
  mustache: { y: -0.42, z: 0.95, width: 0.8, height: 0.14, depth: 0.04 },
};

function drawBeard(look: ActorLookFull, p: HumanoidProportions): void {
  const { headR, headY } = p;
  const color = look.beardC ?? look.hair;
  if (look.beard === "full") {
    const b = BEARD.full;
    ball(0, headY + headR * b.y, headR * b.z, headR * b.radius, color, PAT.NOISE, {
      sy: b.stretchY,
      sz: b.flatten,
    });
  }
  if (look.beard === "long") {
    const b = BEARD.long;
    const tip = BEARD.longTip;
    const ring = BEARD.longRing;
    ball(0, headY + headR * b.y, headR * b.z, headR * b.radius, color, PAT.NOISE, {
      sz: b.flatten,
    });
    cone(
      0,
      headY + headR * tip.y,
      headR * tip.z,
      headR * tip.radius,
      headR * tip.length,
      tip.segments,
      color,
      PAT.NOISE,
      { rx: PI },
    );
    for (const side of [-1, 1]) {
      cyl(
        side * headR * ring.spread,
        headY + headR * ring.y,
        headR * ring.z,
        headR * ring.radius,
        headR * ring.radius,
        headR * ring.length,
        ring.segments,
        MET.gold,
        PAT.METAL,
      );
    }
  }
  if (look.beard === "mustache") {
    const m = BEARD.mustache;
    box(0, headY + headR * m.y, headR * m.z, headR * m.width, headR * m.height, m.depth, color, 0);
  }
}
