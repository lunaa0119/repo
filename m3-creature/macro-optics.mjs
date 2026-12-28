import * as T from 'three';
import {createVolumetricLight} from './volumetric-light.mjs?v=20261228-fieldbook1';

// 共用深度的單次景深與局部接觸遮蔽；不額外重畫整個棲地。
export function createMacroOptics(renderer) {
  const shafts=createVolumetricLight(renderer);
  const target = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: true });
  target.samples = Math.min(4, renderer.capabilities.maxSamples);
  target.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType);
  const size = new T.Vector2(), view = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = { tScene: { value: target.texture }, tDepth: { value: target.depthTexture },
    uTexel: { value: new T.Vector2(1, 1) }, uNear: { value: .045 }, uFar: { value: 110 },
    uFocus: { value: 2.5 }, uRadius: { value: 2.5 },
    uInverseProjection: {value:new T.Matrix4()}, uProjectionScale:{value:1},
    uAOSamples:{value:innerWidth<=760?6:10},tShafts:{value:shafts.texture},uShaftTexel:{value:shafts.texel} };
  const material = new T.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vUv;
      void main() {vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 vUv;uniform sampler2D tScene,tDepth,tShafts;
      uniform vec2 uTexel,uShaftTexel;uniform float uNear,uFar,uFocus,uRadius,uProjectionScale,uAOSamples;
      uniform mat4 uInverseProjection;
      float depthAt(vec2 p) {float z=texture2D(tDepth,p).x*2.-1.;return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear));}
      vec3 viewPosition(vec2 p) {
        vec4 v=uInverseProjection*vec4(p*2.-1.,texture2D(tDepth,p).x*2.-1.,1.);
        return v.xyz/v.w;
      }
      float contactShade(vec3 origin,vec3 normal,float d) {
        if(d>24.) return 1.;
        float radius=min(.09*uProjectionScale/max(d,.1),uTexel.y*36.);
        vec2 reach=vec2(uTexel.x/uTexel.y,1.)*radius;
        float occlusion=0.;
        for(int i=0;i<10;i++) {
          if(float(i)>=uAOSamples) break;
          float t=(float(i)+.5)/uAOSamples,angle=float(i)*2.39996323;
          vec2 sampleUV=clamp(vUv+vec2(cos(angle),sin(angle))*reach*sqrt(t),uTexel,1.-uTexel);
          vec3 delta=viewPosition(sampleUV)-origin;float distance=length(delta);
          float facing=dot(normal,delta/max(distance,.0001));
          occlusion+=smoothstep(.12,.65,facing)*(1.-smoothstep(.015,.09,distance))*smoothstep(.002,.008,distance);
        }
        return 1.-min(.30,occlusion/uAOSamples*.65)*(1.-smoothstep(12.,24.,d));
      }
      void main() {
        float d=depthAt(vUv),coc=clamp(abs(d-uFocus)/max(d,.05)*1.9-.12,0.,1.);
        vec3 origin=viewPosition(vUv);
        vec3 dxA=viewPosition(clamp(vUv+vec2(uTexel.x,0.),uTexel,1.-uTexel))-origin;
        vec3 dxB=origin-viewPosition(clamp(vUv-vec2(uTexel.x,0.),uTexel,1.-uTexel));
        vec3 dyA=viewPosition(clamp(vUv+vec2(0.,uTexel.y),uTexel,1.-uTexel))-origin;
        vec3 dyB=origin-viewPosition(clamp(vUv-vec2(0.,uTexel.y),uTexel,1.-uTexel));
        // Choose the same surface on either side of a silhouette, never the sky.
        vec3 normal=cross(dot(dxA,dxA)<dot(dxB,dxB)?dxA:dxB,dot(dyA,dyA)<dot(dyB,dyB)?dyA:dyB);
        normal/=max(length(normal),.000001);
        if(dot(normal,-origin)<0.) normal=-normal;
        vec2 stepSize=uTexel*uRadius*coc;
        vec3 colour=texture2D(tScene,vUv).rgb;float weight=1.;
        for(int i=0;i<8;i++) {
          float a=float(i)*.785398163;
          vec2 p=clamp(vUv+vec2(cos(a),sin(a))*stepSize,vec2(0.),vec2(1.));
          float k=1.-smoothstep(.04,.28,abs(depthAt(p)-d)/max(d,.05));
          colour+=texture2D(tScene,p).rgb*k;weight+=k;
        }
        float stableSurface=1.-smoothstep(.018,.06,max(abs(dFdx(d)),abs(dFdy(d)))/max(d,.05));
        colour=colour/weight*mix(1.,contactShade(origin,normal,d),stableSurface);
        vec3 scattering=vec3(0.);float scatteringWeight=0.;
        for(int i=0;i<4;i++){
          vec2 offset=vec2(i<2?-.5:.5,mod(float(i),2.)<.5?-.5:.5)*uShaftTexel;
          vec4 sampleLight=texture2D(tShafts,clamp(vUv+offset,vec2(0.),vec2(1.)));
          float k=exp(-abs(sampleLight.a*uFar-d)/max(.05,d*.06));
          scattering+=sampleLight.rgb*k;scatteringWeight+=k;
        }
        // If a thin branch falls between low-resolution samples, a conservative
        // near-depth fallback avoids black holes along its silhouette.
        vec4 nearestLight=texture2D(tShafts,vUv);
        vec3 fallback=nearestLight.rgb*min(1.,d/max(.05,nearestLight.a*uFar));
        colour+=mix(fallback,scattering/max(scatteringWeight,.0001),smoothstep(.001,.03,scatteringWeight));
        vec2 lens=(vUv-.5)*vec2(1.,.8);
        colour*=1.-dot(lens,lens)*.14;
        gl_FragColor=vec4(colour,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const post = new T.Scene(); post.add(new T.Mesh(new T.PlaneGeometry(2, 2), material));
  return {
    resize() { renderer.getDrawingBufferSize(size); target.setSize(size.x, size.y);
      uniforms.uTexel.value.set(1 / size.x, 1 / size.y); uniforms.uRadius.value = Math.min(2, size.x / 1100);shafts.resize(); },
    render(scene, camera, focus,atmosphere) {
      uniforms.uNear.value = camera.near; uniforms.uFar.value = camera.far; uniforms.uFocus.value = focus;
      uniforms.uInverseProjection.value.copy(camera.projectionMatrixInverse);
      uniforms.uProjectionScale.value=camera.projectionMatrix.elements[5]*.5;
      renderer.setRenderTarget(target); renderer.render(scene, camera);
      shafts.render(target.depthTexture,camera,atmosphere);
      renderer.setRenderTarget(null); renderer.render(post, view);
    },
    dispose() { shafts.dispose();target.dispose(); post.children[0].geometry.dispose(); material.dispose(); },
  };
}
