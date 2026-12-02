// ---- the overlay: rings, outlines, handles, the ghost of what you're placing -------------------

// A flat, unlit, see-through material. Pass depthTest = false to draw over the world.
function edMat(color: THREE.ColorRepresentation, opacity: number, depthTest = true) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthTest,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
}
