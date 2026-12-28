import * as T from 'three';
import {FOREST_LIGHT as light} from './forest-light.mjs?v=20261228-fieldbook1';

// Low-resolution single scattering, sampled against the actual directional
// shadow map. Leaves, trunks and ruins all interrupt the same shafts.
export function createVolumetricLight(renderer) {
  const size=new T.Vector2(),texel=new T.Vector2(1,1);
  const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false});
  const uniforms={tDepth:{value:null},tShadow:{value:null},uInverseProjection:{value:new T.Matrix4()},
    uCameraWorld:{value:new T.Matrix4()},uShadowMatrix:{value:new T.Matrix4()},
    uSunDirection:{value:new T.Vector3()},uSunColor:{value:new T.Color('#f6e5cc')},
    uCameraPosition:{value:new T.Vector3()},uNear:{value:.025},uFar:{value:110},
    uTime:{value:0},uStrength:{value:0},uDensity:{value:.045},uSteps:{value:innerWidth<=760?16:24}};
  const material=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms,
    vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 vUv;uniform sampler2D tDepth,tShadow;
      uniform mat4 uInverseProjection,uCameraWorld,uShadowMatrix;
      uniform vec3 uCameraPosition,uSunDirection,uSunColor;
      uniform float uNear,uFar,uTime,uStrength,uDensity,uSteps;
      #include <packing>
      float mistNoise(vec3 p){
        return .5+.25*sin(p.x*.63+p.y*.31+sin(p.z*.51))+.25*cos(p.z*.49-p.x*.19+uTime*.025);
      }
      float visibility(vec3 world){
        vec4 light=uShadowMatrix*vec4(world,1.);vec3 p=light.xyz/light.w;
        if(p.x<=0.||p.x>=1.||p.y<=0.||p.y>=1.||p.z<=0.||p.z>=1.)return 0.;
        float fade=smoothstep(0.,.065,p.x)*smoothstep(0.,.065,1.-p.x)
          *smoothstep(0.,.065,p.y)*smoothstep(0.,.065,1.-p.y);
        return step(p.z-.00035,unpackRGBAToDepth(texture2D(tShadow,p.xy)))*fade;
      }
      void main(){
        float raw=texture2D(tDepth,vUv).x;
        vec4 view=uInverseProjection*vec4(vUv*2.-1.,raw*2.-1.,1.);view/=view.w;
        float depth=-view.z;
        if(uStrength<.0001){gl_FragColor=vec4(0.,0.,0.,depth/uFar);return;}
        vec3 direction=normalize(mat3(uCameraWorld)*view.xyz);
        float lengthRay=min(length(view.xyz),22.),stepLength=lengthRay/uSteps;
        // Fixed subpixel dither avoids synchronised bands without animated grain.
        float jitter=fract(dot(gl_FragCoord.xy,vec2(.754877666,.569840296)));
        float transmittance=1.,scattering=0.;
        for(int i=0;i<24;i++){
          if(float(i)>=uSteps)break;
          vec3 p=uCameraPosition+direction*(float(i)+jitter)*stepLength;
          float density=uDensity*(.65+mistNoise(p)*.7)*(1.-smoothstep(7.,16.,p.y));
          float segment=1.-exp(-density*stepLength);
          scattering+=transmittance*segment*visibility(p);
          transmittance*=1.-segment;
        }
        float cosine=dot(direction,uSunDirection),g=.68;
        float phase=.10+.07*(1.-g*g)/pow(1.+g*g-2.*g*cosine,1.5);
        // Forward scattering makes visible shafts without a uniform white veil.
        vec3 radiance=uSunColor*scattering*uStrength*phase;
        radiance*=min(1.,.32/max(.0001,max(radiance.r,max(radiance.g,radiance.b))));
        gl_FragColor=vec4(radiance,depth/uFar);
      }`});
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material);scene.add(quad);
  return {texture:target.texture,texel,
    resize(){renderer.getDrawingBufferSize(size);const w=Math.max(1,Math.ceil(size.x/3)),h=Math.max(1,Math.ceil(size.y/3));
      target.setSize(w,h);texel.set(1/w,1/h);},
    render(depth,camera3D,{sunlight,time=0,weather='calm',fogDensity=.085}={}){
      const u=uniforms;u.tDepth.value=depth;u.uInverseProjection.value.copy(camera3D.projectionMatrixInverse);
      u.uCameraWorld.value.copy(camera3D.matrixWorld);u.uCameraPosition.value.copy(camera3D.position);
      u.uNear.value=camera3D.near;u.uFar.value=camera3D.far;u.uTime.value=time;
      const map=sunlight?.shadow.map;
      if(map){u.tShadow.value=map.texture;u.uShadowMatrix.value.copy(sunlight.shadow.matrix);
        u.uSunDirection.value.copy(sunlight.position).sub(sunlight.target.position).normalize();
        u.uSunColor.value.copy(sunlight.color).multiplyScalar(sunlight.intensity);}
      const goal=map?(weather==='rain'?light.rainShaftStrength:weather==='drought'?light.dryShaftStrength:light.shaftStrength):0;
      u.uStrength.value+=(goal-u.uStrength.value)*.035;u.uDensity.value=fogDensity*.48;
      renderer.setRenderTarget(target);renderer.render(scene,camera);
    },dispose(){target.dispose();quad.geometry.dispose();material.dispose();}};
}
