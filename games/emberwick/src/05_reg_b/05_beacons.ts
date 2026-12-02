
// ---- the valley's beacons and wayfires ----------------------------------------------------------------------
function buildBeacons() {
  const names: Record<string, string> = { heath: 'the Heath Beacon', meadow: 'the Meadow Beacon', gloamridge: 'the Gloamridge Beacon', westridge: 'the Westridge Beacon' };
  for (const [x, z, id] of BEACONS) { const f = beaconHill('bc_' + id, x, z, names[id]); SITES[`bc_${id}`] = f; FAR_KEEP.push({ x, z, r: 4 }); }
  wayfirePillar('wf_square', -7.5, 8.5, 'Emberwick square');
}
