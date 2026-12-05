// The Q.S.C. Official Scale. Its readout is a live canvas: the weigh-off paints the digits with readout.paint(text).
import * as THREE from "three";
import { PI, M, C, part, mergeLocal, liveTex, BOX, CYL } from "../kit.js";
import { PLACES } from "../../sim/layout.js";
import { noShadow, type Stage, type XZ } from "./stage.js";

export function buildScale({ hero, glow }: Stage) {
  const readout = liveTex(
    256,
    128,
    (
      g,
      w,
      h,
      text: string = "0000",
      label: string = "Q.S.C. OFFICIAL SCALE",
    ) => {
      g.fillStyle = "#1d2420";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#9fb3a8";
      g.font = "700 15px system-ui, sans-serif";
      g.textAlign = "center";
      g.fillText(label, w / 2, 24);
      g.fillStyle = "#ffb347";
      g.font = "700 58px ui-monospace, Menlo, monospace";
      g.fillText(text, w / 2 - 22, 92);
      g.font = "700 24px ui-monospace, Menlo, monospace";
      g.fillText("LB", w / 2 + 88, 92);
    },
  );
  readout.paint("0000");
  const readoutMat = M(0xffffff, {
    map: readout.tex,
    emissive: 0xffffff,
    emissiveMap: readout.tex,
    emissiveIntensity: 0.35,
    flatShading: false,
  });

  const WS = PLACES.scale,
    g = hero("scale", WS.x, 0, WS.z);
  part(BOX, C(0x5d6266), [0, 0.09, 0], [2.7, 0.18, 2.7], [0, 0, 0], g);
  part(BOX, C(0x9aa1a5), [0, 0.2, 0], [2.45, 0.06, 2.45], [0, 0, 0], g);
  for (const [dx, dz] of [
    [-1.3, -1.3],
    [1.3, -1.3],
    [1.3, 1.3],
    [-1.3, 1.3],
  ] satisfies XZ[])
    part(BOX, C(0xe5c66b), [dx, 0.2, dz], [0.16, 0.1, 0.16], [0, 0, 0], g);
  const board = new THREE.Group();
  board.position.set(PLACES.readout.x - WS.x, 0, PLACES.readout.z - WS.z);
  board.rotation.y = -PI / 4;
  g.add(board);
  part(CYL, C(0x4a4f53), [0, 0.95, -0.05], [0.07, 1.9, 0.07], [0, 0, 0], board);
  part(BOX, C(0x3a3f43), [0, 1.95, 0], [1.15, 0.64, 0.14], [0, 0, 0], board);
  noShadow(
    part(
      new THREE.PlaneGeometry(1.0, 0.5),
      readoutMat,
      [0, 1.95, 0.075],
      [1, 1, 1],
      [0, 0, 0],
      board,
    ),
  );
  glow(PLACES.readout.x - 0.12, 1.95, PLACES.readout.z + 0.12, 1.5, 0.5);
  mergeLocal(g, true);

  return {
    readout,
    setNight: (g: number) => {
      readoutMat.emissiveIntensity = 0.35 + g * 1.2;
    },
  };
}
