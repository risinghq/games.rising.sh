import * as THREE from "three";
import { TAU } from "../core/shared.js";
import { PHYS } from "../core/physics.js";
import { renderer, scene } from "../registry/scene.js";
import { blobMat } from "../chars/models/blob-shadow.js";
import { PARTY, player } from "../registry/placement.js";
import { $ } from "../core/dom.js";
import { UI } from "../registry/ui.js";
import { DLG } from "../dialog/dialogue.js";
import { startTalk } from "../dialog/conversation.js";
import { SCENE } from "../registry/cutscene.js";

export const touchDebugUI = {
  // ---- touch, debug ------------------------------------------------------------------------------------------
  joyShow(x: number, y: number) {
    const j = $("joy");
    j.style.left = x + "px";
    j.style.top = y + "px";
    j.classList.add("on");
    (j.firstElementChild as HTMLElement).style.transform = "";
  },
  joyMove(dx: number, dy: number) {
    const l = Math.hypot(dx, dy),
      m = Math.min(l, 40) / (l || 1);
    ($("joy").firstElementChild as HTMLElement).style.transform =
      `translate(${dx * m}px, ${dy * m}px)`;
  },
  joyHide() {
    $("joy").classList.remove("on");
  },
  toggleColliders() {
    if (!UI.colliderLines) {
      const pts: number[] = [],
        wp: number[] = [];
      const seg = (
        a: [number, number, number],
        b: [number, number, number],
        arr: number[],
      ) => arr.push(...a, ...b);
      for (const c of PHYS.cols) {
        if (
          c.y1 - c.y0 > 30 ||
          Math.hypot(c.cx - player.x, c.cz - player.z) > 70
        )
          continue;
        if (c.t === 1) {
          for (let i = 0; i < 12; i++) {
            const a0 = (i / 12) * TAU,
              a1 = ((i + 1) / 12) * TAU;
            for (const y of [c.y0 + 0.02, Math.min(c.y1, c.y0 + 2.2)])
              seg(
                [c.cx + Math.cos(a0) * c.r, y, c.cz + Math.sin(a0) * c.r],
                [c.cx + Math.cos(a1) * c.r, y, c.cz + Math.sin(a1) * c.r],
                pts,
              );
          }
          continue;
        }
        const signs: [number, number][] = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ];
        const corners = signs.map(([sx, sz]): [number, number] => [
          c.cx + sx * c.hx * c.c - sz * c.hz * c.s,
          c.cz + sx * c.hx * c.s + sz * c.hz * c.c,
        ]);
        const y0 = Math.max(c.y0, -0.2) + 0.02,
          y1 = Math.min(c.y1, c.y0 + 3.2);
        for (const [i, a] of corners.entries()) {
          const b = corners[(i + 1) % 4]!;
          seg([a[0], y0, a[1]], [b[0], y0, b[1]], pts);
          seg([a[0], y1, a[1]], [b[0], y1, b[1]], pts);
          seg([a[0], y0, a[1]], [a[0], y1, a[1]], pts);
        }
      }
      const mk = (arr: number[], c: number) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3));
        const l = new THREE.LineSegments(
          g,
          new THREE.LineBasicMaterial({
            color: c,
            transparent: true,
            opacity: 0.85,
            depthTest: false,
          }),
        );
        l.renderOrder = 20;
        l.frustumCulled = false;
        scene.add(l);
        return l;
      };
      UI.colliderLines = [mk(pts, 0xff5a4a), mk(wp, 0x6ae0ff)];
      return true;
    }
    const on = !UI.colliderLines[0]?.visible;
    UI.colliderLines.forEach((l: THREE.LineSegments) => (l.visible = on));
    return on;
  },
  buildPortraits() {
    const wrap = $("party");
    const mini = new THREE.Scene();
    mini.add(new THREE.HemisphereLight(0xfff0dc, 0x40342a, 1.6));
    const key = new THREE.DirectionalLight(0xffe2b8, 2.2);
    key.position.set(1.2, 1.6, 2);
    mini.add(key);
    const rt = new THREE.WebGLRenderTarget(256, 256);
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    const cam = new THREE.PerspectiveCamera(24, 1, 0.05, 20);
    const buf = new Uint8Array(256 * 256 * 4);
    PARTY.forEach((c, i) => {
      const clone = c.root.clone(true);
      clone.position.set(0, 0, 0);
      clone.rotation.set(0, 0, 0);
      clone.traverse((o: THREE.Object3D) => {
        if ((o as THREE.Mesh).material === blobMat) o.visible = false;
      });
      mini.add(clone);
      const hy = c.rig.headY - 0.12;
      cam.position.set(0.42, hy + 0.1, 1.05);
      cam.lookAt(0, hy - 0.07, 0);
      mini.background = new THREE.Color(0x2a231b);
      renderer.setRenderTarget(rt);
      renderer.render(mini, cam);
      renderer.readRenderTargetPixels(rt, 0, 0, 256, 256, buf);
      renderer.setRenderTarget(null);
      mini.remove(clone);
      const src = document.createElement("canvas");
      src.width = src.height = 256;
      const sx = src.getContext("2d")!,
        img = sx.createImageData(256, 256);
      for (let y = 0; y < 256; y++)
        img.data.set(
          buf.subarray((255 - y) * 1024, (256 - y) * 1024),
          y * 1024,
        );
      sx.putImageData(img, 0, 0);
      const cv = document.createElement("canvas");
      cv.width = cv.height = 116;
      cv.getContext("2d")!.drawImage(src, 0, 0, 116, 116);
      const el = document.createElement("button");
      el.className = "member" + (i === 0 ? " lead" : "");
      el.setAttribute("aria-label", i === 0 ? "You" : "Talk to " + c.name);
      el.appendChild(cv);
      const s = document.createElement("span");
      s.textContent = i === 0 ? "You" : c.name;
      el.appendChild(s);
      if (i === 0) {
        const w = document.createElement("div");
        w.className = "warm";
        w.title = "Warmth: the cold of the gloam takes it, fire gives it back";
        w.innerHTML = "<i></i>";
        el.appendChild(w);
        UI.warmEl = w;
      }
      if (i > 0)
        el.addEventListener("click", () => {
          if (!DLG.active && !SCENE.active) startTalk(c);
          el.blur();
        });
      wrap.appendChild(el);
    });
    rt.dispose();
  },
};
