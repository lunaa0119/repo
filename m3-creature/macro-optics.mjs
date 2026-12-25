import * as T from 'three';

// 單次低成本景深：保留主體焦平面，遠景和貼近鏡頭的砂粒輕微散焦。
export function createMacroOptics(renderer) {
  const target = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: true });
  target.samples = Math.min(4, renderer.capabilities.maxSamples);
  target.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType);
  const size = new T.Vector2(), view = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = { tScene: { value: target.texture }, tDepth: { value: target.depthTexture },
    uTexel: { value: new T.Vector2(1, 1) }, uNear: { value: .045 }, uFar: { value: 110 },
    uFocus: { value: 2.5 }, uRadius: { value: 2.5 } };
  const material = new T.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vUv;
      void main() {vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 vUv;uniform sampler2D tScene,tDepth;
      uniform vec2 uTexel;uniform float uNear,uFar,uFocus,uRadius;
      float depthAt(vec2 p) {float z=texture2D(tDepth,p).x*2.-1.;return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear));}
      void main() {
        float d=depthAt(vUv),coc=clamp(abs(d-uFocus)/max(d,.05)*1.9-.12,0.,1.);
        vec2 stepSize=uTexel*uRadius*coc;
        vec3 colour=texture2D(tScene,vUv).rgb;float weight=1.;
        for(int i=0;i<8;i++) {
          float a=float(i)*.785398163;
          vec2 p=clamp(vUv+vec2(cos(a),sin(a))*stepSize,vec2(0.),vec2(1.));
          float k=1.-smoothstep(.04,.28,abs(depthAt(p)-d)/max(d,.05));
          colour+=texture2D(tScene,p).rgb*k;weight+=k;
        }
        colour/=weight;
        vec2 lens=(vUv-.5)*vec2(1.,.8);
        colour*=1.-dot(lens,lens)*.14;
        gl_FragColor=vec4(colour,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const post = new T.Scene(); post.add(new T.Mesh(new T.PlaneGeometry(2, 2), material));
  return {
    resize() { renderer.getDrawingBufferSize(size); target.setSize(size.x, size.y);
      uniforms.uTexel.value.set(1 / size.x, 1 / size.y); uniforms.uRadius.value = Math.min(4, size.x / 620); },
    render(scene, camera, focus) {
      uniforms.uNear.value = camera.near; uniforms.uFar.value = camera.far; uniforms.uFocus.value = focus;
      renderer.setRenderTarget(target); renderer.render(scene, camera);
      renderer.setRenderTarget(null); renderer.render(post, view);
    },
    dispose() { target.dispose(); post.children[0].geometry.dispose(); material.dispose(); },
  };
}
