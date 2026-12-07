import * as THREE from "three";

// The palette was tuned on three.js 0.128, which did no colour management: hex values were used
// as given and only the final pixel was encoded. Keep that, or every colour shifts. This module
// must load before any module that creates a THREE.Color.
THREE.ColorManagement.enabled = false;
