// The look of the picture. 0 = Classic (drawn), 1 = New (film-like), 2 = New Light (the same light and colour with less detail, for older phones).
// LK is shared by reference with every material (see env.js): x = new look on, y = full detail, z = sun height factor, w = spare.
// The ground of the new look comes from groom() in decode.js and its colours from GROUND. It is the same in the whole town.
export const LK = { x: 0, y: 0, z: 1, w: 0 };
/** the ground of the new look by cover class (see palette.js): green lawns, fields that turn gold */
export const GROUND = { 0: '#574d3a', 1: '#577340', 2: '#838046', 4: '#666664', 5: '#8c887c', 6: '#857a66', 8: '#6d6750', 9: '#717541', 10: '#9c9c98', 12: '#537541', 14: '#5a683a', 15: '#67533d' };
export const LOOKS = [[0, 'Classic'], [1, 'New'], [2, 'New Light']];
export const lookU = { covLook: { value: LK }, covMist: { value: { x: 0, y: 0, z: 0, w: 0 } } };
export const GLK = '#ifndef COV_LK\n#define COV_LK\nuniform vec4 covLook;\n#endif\n';
/** vertex shader: how much of something at w (seen from the camera) still shows through the mist. For shade that is painted on the ground */
export const GMIST = 'uniform vec4 covMist; varying float vClr; float covClear(vec3 w){ if(covMist.x<=0.) return 1.; float k=covMist.y,q=w.y*k; return exp(-min(length(w)*covMist.x*exp(-clamp((cameraPosition.y-covMist.z)*k,-3.,60.))*(abs(q)>1e-3?(1.-exp(-clamp(q,-20.,60.)))/q:1.),12.)); }\n';
export function setLK(n) { LK.x = n ? 1 : 0; LK.y = n === 1 ? 1 : 0; LK.z = n ? .56 : 1; }
export {YARD,inYard,vn} from './decode.js';
