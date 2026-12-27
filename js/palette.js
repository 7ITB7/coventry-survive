// Ground cover classes: mean colours (sRGB hex) per season, texture layer, and shading traits. Shared by the near terrain and the far backdrop.
// layers in tex/ground_*.webp (scripts: eng/mktex.py)
export const LAYERS=['lawn','meadow','litter','needles','asphalt','gravel','soil','rock','crop','marsh','concrete','brush','leaves','snow'];
//        cls name        layer  metres/repeat(512/k)  normal  summer     fall       winter(no snow)
export const CLS=[
 ['forest floor' ,2, 512/200, 1.0, '#5b5038','#7c6140','#77664e'],
 ['lawn'         ,0, 512/230, 0.8, '#636a3f','#747145','#85805f'],
 ['meadow'       ,1, 512/180, 1.0, '#7d7a4d','#957f50','#a08d66'],
 ['crop'         ,8, 512/128, 1.0, '#6c6f40','#8a7450','#82705a'],
 ['asphalt'      ,4, 512/150, 0.25, '#64635f','#64625f','#6a6a6a'],
 ['gravel'       ,5, 512/220, 0.9, '#8d8374','#8a8073','#8a8377'],
 ['sand/soil'    ,6, 512/200, 0.9, '#93805f','#8f7d60','#8c7e68'],
 ['ledge'        ,7, 512/128, 1.2, '#7b7970','#7b7870','#7d7b75'],
 ['water bed'    ,6, 512/160, 0.7, '#4a4431','#4a4230','#4b4638'],
 ['marsh'        ,9, 512/180, 1.0, '#6a6b3d','#927a4b','#99845d'],
 ['concrete'     ,10,512/200, 0.4, '#a19b90','#9f998f','#a29e97'],
 ['conifer floor',3, 512/200, 1.0, '#5f4a36','#664e37','#64503e'],
 ['golf'         ,0, 512/320, 0.4, '#5e6d3b','#687341','#7a7c54'],
 ['under bldg'   ,6, 512/200, 0.6, '#6b6252','#6b6252','#6b6252'],
 ['brush'        ,11,512/160, 1.1, '#5b5f36','#7d6943','#7d6c50'],
 ['garden'       ,6, 512/220, 1.0, '#5c4a35','#5e4a35','#5e4e3e'],
];
export const srgb=h=>[1,3,5].map(i=>{const c=parseInt(h.slice(i,i+2),16)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4});
export const SEASONS=['summer','fall','winter'];
/** canopy colours seen from afar (linear rgb): deciduous a/b, conifer */
export const CANOPY={summer:{d:['#46512d','#525c36'],c:'#2f3a27'},fall:{d:['#77622f','#7d5a2f'],c:'#313c28'},winter:{d:['#6b5f56','#776b61'],c:'#323b2b'},green:{d:['#3b4e32','#46583a'],c:'#2a3728'}}; // green: summer in the new look
