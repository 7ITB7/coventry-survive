// Two-cascade sun light. Uses the SunLight path built into three r187's shaders (light.isSunLight), with our own fitting:
// circles ahead of the camera, texel-snapped, re-rendered only when the view leaves the covered area (see env.js).
import {Light,LightShadow,OrthographicCamera,Matrix4,Frustum,Vector4,Vector3,Object3D} from '../lib/three.module.js';
const dir=new Vector3(),up=new Vector3(),ctr=new Vector3(),fwd=new Vector3(),rot=new Matrix4(),irot=new Matrix4(),O=new Vector3();
class SunShadow extends LightShadow{
  constructor(){super(new OrthographicCamera(-5,5,5,-5,.5,500));this.isSunLightShadow=true;this._cameras=[];this._matrices=[];this._frustums=[];this._cascadeData=[];this._viewportCount=2;this._frameExtents.set(2,1);
    for(let i=0;i<2;i++){this._cameras.push(new OrthographicCamera());this._matrices.push(new Matrix4());this._frustums.push(new Frustum());this._cascadeData.push(new Vector4());}
    while(this._viewports.length<2)this._viewports.push(new Vector4()); this.near0=26;this.dist=150;this.last={x:1e9,y:0,z:0,fx:0,fz:0};}
  getCamera(i=0){return this._cameras[i];} getMatrix(i=0){return this._matrices[i];} getFrustum(i=0){return this._frustums[i];}
  /** true when the maps no longer cover what the camera sees */
  stale(cam){cam.getWorldDirection(fwd);const l=this.last,h=Math.hypot(fwd.x,fwd.z)||1;return Math.hypot(cam.position.x-l.x,cam.position.y-l.y,cam.position.z-l.z)>this.near0*.07||(fwd.x/h)*l.fx+(fwd.z/h)*l.fz<.985;}
  updateMatrices(light,cam){ const inX=Math.min(.25,(Math.ceil(this.radius)+1)/this.mapSize.x); for(let i=0;i<2;i++)this._viewports[i].set(i+inX,inX,1-2*inX,1-2*inX); const res=this.mapSize.x*(1-2*inX);
    dir.setFromMatrixPosition(light.matrixWorld).negate().normalize(); up.set(0,1,0); if(Math.abs(dir.y)>.99)up.set(0,0,1); rot.lookAt(O,dir,up); irot.copy(rot).transpose();
    cam.getWorldDirection(fwd); const h=Math.hypot(fwd.x,fwd.z)||1,fx=fwd.x/h,fz=fwd.z/h; const p=cam.position; this.last={x:p.x,y:p.y,z:p.z,fx,fz};
    const D=[this.near0,this.dist];
    for(let i=0;i<2;i++){ const d=D[i],r=d*(i?.72:.78),ahead=d*(i?.42:.36);
      this._cascadeData[i].set(i?this._cascadeData[0].z:-1e10,d,d*(i?.82:.86),0);
      ctr.set(p.x+fx*ahead,p.y-(i?6:1),p.z+fz*ahead).applyMatrix4(irot); const tx=2*r/res; ctr.x=Math.round(ctr.x/tx)*tx;ctr.y=Math.round(ctr.y/tx)*tx; const back=i?260:120; ctr.z+=back; ctr.applyMatrix4(rot);
      const c=this._cameras[i]; c.position.copy(ctr);c.quaternion.setFromRotationMatrix(rot);c.left=-r;c.right=r;c.top=r;c.bottom=-r;c.near=.5;c.far=back+(i?r*1.6+60:r*1.6+30);c.coordinateSystem=this.camera.coordinateSystem;c._reversedDepth=this.camera.reversedDepth;c.updateProjectionMatrix();c.updateMatrixWorld();
      this._updateMatrix(c,this._matrices[i],this._frustums[i],this._viewports[i]); } }
}
export class SunLight extends Light{ constructor(c,i){super(c,i);this.isSunLight=true;this.type='SunLight';this.position.copy(Object3D.DEFAULT_UP);this.updateMatrix();this.shadow=new SunShadow();} dispose(){this.shadow.dispose();} }
