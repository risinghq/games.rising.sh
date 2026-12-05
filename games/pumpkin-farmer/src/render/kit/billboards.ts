// Camera-facing quads in ONE draw call (glows, fog puffs, particles).
import * as THREE from "three";
import { ZERO, tmpC } from "./instancing.js";

// Camera-facing quads in ONE draw call (glows, fog puffs, particles). Each instance stores its
// position and size in its matrix and its alpha in aAlpha, so no per-sprite draw calls.
export function billboards(
  cap: number,
  {
    map,
    blending = THREE.NormalBlending,
    color = 0xffffff,
    toneMapped = true,
    opacity = 1,
    depthTest = true,
  }: {
    map?: THREE.Texture | null;
    blending?: THREE.Blending;
    color?: THREE.ColorRepresentation;
    toneMapped?: boolean;
    opacity?: number;
    depthTest?: boolean;
  } = {},
) {
  const geo = new THREE.PlaneGeometry(1, 1);
  const alpha = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
  alpha.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("aAlpha", alpha);
  const uniforms = {
    map: { value: map ?? null },
    color: { value: new THREE.Color(color) },
    opacity: { value: opacity },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `attribute float aAlpha; varying vec2 vUv; varying float vA; varying vec3 vC;
      void main() {
        vec2 s = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
        vec4 mv = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0);
        mv.xy += position.xy * s;
        gl_Position = projectionMatrix * mv;
        vUv = uv; vA = aAlpha;
        #ifdef USE_INSTANCING_COLOR
          vC = instanceColor;
        #else
          vC = vec3(1.0);
        #endif
      }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 color; uniform float opacity;
      varying vec2 vUv; varying float vA; varying vec3 vC;
      void main() {
        vec4 t = texture2D(map, vUv);
        gl_FragColor = vec4(t.rgb * color * vC, t.a * vA * opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    depthTest,
    blending,
    toneMapped,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, cap);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  for (let i = 0; i < cap; i++) {
    mesh.setMatrixAt(i, ZERO);
    mesh.setColorAt(i, tmpC.setHex(0xffffff));
  }
  const m4 = new THREE.Matrix4();
  return {
    mesh,
    cap,
    mat,
    uniforms,
    set(
      i: number,
      x: number,
      y: number,
      z: number,
      sx: number,
      sy = sx,
      a = 1,
      hex?: number,
    ) {
      m4.makeScale(sx, sy, 1).setPosition(x, y, z);
      mesh.setMatrixAt(i, m4);
      alpha.array[i] = a;
      if (hex !== undefined) mesh.setColorAt(i, tmpC.setHex(hex));
    },
    setColor(i: number, c: THREE.Color) {
      mesh.setColorAt(i, c);
    },
    hide(i: number) {
      mesh.setMatrixAt(i, ZERO);
      alpha.array[i] = 0;
    },
    commit() {
      mesh.instanceMatrix.needsUpdate = true;
      alpha.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
  };
}
