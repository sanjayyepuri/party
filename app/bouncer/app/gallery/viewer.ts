import { camera, type Stop } from "./tour";

// Sample a Z-forward cubemap directly. One fullscreen triangle avoids geometry
// clipping at the eye and lets the GPU filter across adjacent faces.
export function createViewer(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("webgl2", { alpha: false, depth: false });
  if (!context) return null;
  const gl = context;
  const program = gl.createProgram()!;
  function attach(type: number, source: string) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, "#version 300 es\n" + source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  attach(
    gl.VERTEX_SHADER,
    `
 void main(){
 vec2 p=vec2(gl_VertexID==1?3.0:-1.0, gl_VertexID==2?3.0:-1.0);
 gl_Position=vec4(p,0.,1.);
 }`
  );
  attach(
    gl.FRAGMENT_SHADER,
    `
 precision highp float;
 uniform samplerCube currentView, lastView;
 uniform vec3 lens;
 uniform vec2 angles, lastAngles;
 uniform float blend, lastFocal;
 out vec4 color;
 vec3 ray(vec2 a,float f){
 vec3 d=vec3(gl_FragCoord.xy-lens.xy,f);
 d.yz=mat2(cos(a.y),-sin(a.y),sin(a.y),cos(a.y))*d.yz;
 d.xz=mat2(cos(a.x),-sin(a.x),sin(a.x),cos(a.x))*d.xz;
 return d;
 }
 void main(){
 color=texture(currentView,ray(angles,lens.z));
 if(blend<1.)color=mix(texture(lastView,ray(lastAngles,lastFocal)),color,blend);
 }`
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  gl.uniform1i(uniform("lastView"), 1);
  const lens = uniform("lens"),
    angles = uniform("angles"),
    blend = uniform("blend");
  let texture: WebGLTexture | null = null,
    previous: WebGLTexture | null = null;
  let active: Stop | undefined;
  let yaw = 0,
    pitch = 0,
    focal = 1,
    animation = 0;
  const radians = Math.PI / 180;
  function draw(amount = 1) {
    if (!texture) return;
    gl.uniform2f(angles, yaw * radians, pitch * radians);
    gl.uniform1f(blend, amount);
    gl.uniform3f(
      lens,
      canvas.width / 2,
      canvas.height / 2,
      (focal * canvas.width) / canvas.clientWidth
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function resize() {
    const scale = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    if (active)
      focal = camera(active, canvas.clientWidth, canvas.clientHeight).focal;
    draw();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  function finish() {
    cancelAnimationFrame(animation);
    if (previous) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, texture);
      gl.deleteTexture(previous);
      previous = null;
    }
  }
  return {
    show(stop: Stop, images?: HTMLImageElement[]) {
      finish();
      const target = camera(stop, canvas.clientWidth, canvas.clientHeight);
      const fromYaw = yaw,
        fromPitch = pitch;
      if (images) {
        previous = texture;
        texture = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_CUBE_MAP, texture);
        // Limit the two resident cubes during phone crossfades. Keep a
        // higher resolution for the print's lettering and fine detail.
        const size = stop.eye === "print" ? 1536 : 1024;
        const buffer =
          Math.min(canvas.clientWidth, canvas.clientHeight) < 600
            ? document.createElement("canvas").getContext("2d")
            : null;
        if (buffer) buffer.canvas.width = buffer.canvas.height = size;
        // WebGL order +X, -X, +Y, -Y, +Z, -Z
        [1, 3, 4, 5, 0, 2].forEach((face, i) => {
          buffer?.drawImage(images[face], 0, 0, size, size);
          gl.texImage2D(
            gl.TEXTURE_CUBE_MAP_POSITIVE_X + i,
            0,
            gl.RGBA,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            buffer?.canvas ?? images[face]
          );
        });
        gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_CUBE_MAP, previous ?? texture);
        gl.uniform2f(uniform("lastAngles"), yaw * radians, pitch * radians);
        gl.uniform1f(
          uniform("lastFocal"),
          (focal * canvas.width) / canvas.clientWidth
        );
      }
      active = stop;
      focal = target.focal;
      const start = performance.now();
      const duration =
        matchMedia("(prefers-reduced-motion: reduce)").matches ||
        (images && !previous)
          ? 0
          : images
            ? 480
            : 800;
      const delta = target.yaw - fromYaw;
      function tick(now: number) {
        const t = duration ? Math.min(1, (now - start) / duration) : 1;
        const eased = t * t * (3 - 2 * t);
        yaw = images
          ? target.yaw
          : fromYaw + (delta - 360 * Math.round(delta / 360)) * eased;
        pitch = images
          ? target.pitch
          : fromPitch + (target.pitch - fromPitch) * eased;
        draw(images ? eased : 1);
        if (t < 1) animation = requestAnimationFrame(tick);
        else finish();
      }
      tick(start);
    },
    turn(x: number, y: number) {
      finish();
      yaw -= x / focal / radians;
      pitch = Math.min(89, Math.max(-89, pitch + y / focal / radians));
      draw();
    },
    dispose() {
      finish();
      observer.disconnect();
      gl.deleteTexture(texture);
      gl.deleteProgram(program);
    },
  };
}
