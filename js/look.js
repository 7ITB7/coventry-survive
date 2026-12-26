// The look of the picture. 0 = Classic (drawn), 1 = New (film-like), 2 = New Light (the same light and colour with less detail, for older phones).
// LK is shared by reference with every material (see env.js): x = new look on, y = full detail, z = sun height factor, w = spare.
// Tall grass, dirt, trails and reeds come from overgrow() in decode.js, the wear on roads and houses from their own shaders. It is the same in the whole town.
export const LK = { x: 0, y: 0, z: 1, w: 0 };
/** dry late-summer ground of the new look, by cover class (see palette.js) */
export const DRY = { 0: '#6d573c', 1: '#8a7c47', 2: '#a98a50', 4: '#66625b', 5: '#91856f', 6: '#977f5c', 8: '#6d6750', 9: '#8a7a48', 10: '#a59a86', 14: '#7f7142', 15: '#6f573a' };
export const LOOKS = [[0, 'Classic'], [1, 'New'], [2, 'New Light']];
export const lookU = { covLook: { value: LK } };
export const GLK = '#ifndef COV_LK\n#define COV_LK\nuniform vec4 covLook;\n#endif\n';
export function setLK(n) { LK.x = n ? 1 : 0; LK.y = n === 1 ? 1 : 0; LK.z = n ? .56 : 1; }
export {ROAD,YARD,inYard,road,vn,overgrow} from './decode.js';
/** shader helper for vertex programs: 1 while the new look is on. p = world x, z */
export const ZGL = GLK + `float covZone(vec2 p){ return step(.5,covLook.x); }\n`;
