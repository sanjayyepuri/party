// H projection and degree-three spherical harmonics adapted from Walk.html.
export const vertexSource = `#version 300 es
precision highp float;
precision highp int;
layout(location=0) in uint indexId;
uniform highp usampler2D geometry;
uniform highp sampler2D coeffs;
uniform bool detail;
uniform vec3 eye, rightDir, upDir, front;
uniform vec2 size;
uniform float focal;
out vec2 offset;
flat out vec4 shade;

vec3 radiance(ivec2 uv,vec3 dir,float scale){
  float x=dir.x,y=dir.y,z=dir.z;
  vec4 b0=vec4(.28209479,-.48860251*y,.48860251*z,-.48860251*x);
  vec4 b1=vec4(1.09254843*x*y,-1.09254843*y*z,.31539157*(3.*z*z-1.),-1.09254843*x*z);
  vec4 b2=vec4(.54627421*(x*x-y*y),-.59004359*y*(3.*x*x-y*y),2.89061144*x*y*z,-.45704580*y*(5.*z*z-1.));
  vec4 b3=vec4(.37317633*z*(5.*z*z-3.),-.45704580*x*(5.*z*z-1.),1.44530572*z*(x*x-y*y),-.59004359*x*(x*x-3.*y*y));
  vec3 result=vec3(0.);
  for (int i=0;i<3;i++){
    ivec2 p=uv+ivec2(4*i,0);
    result[i]+=dot(b0,texelFetch(coeffs,p,0))+dot(b1,texelFetch(coeffs,p+ivec2(1,0),0))
               +dot(b2,texelFetch(coeffs,p+ivec2(2,0),0))+dot(b3,texelFetch(coeffs,p+ivec2(3,0),0));
  }
  return max(vec3(.5)+result*scale*127.,vec3(0.));
}
void main(){
  ivec2 base=ivec2(int(indexId)%256,int(indexId)/256);
  ivec2 uv=base*ivec2(2,1);
  uvec4 position=texelFetch(geometry,uv,0);
  vec4 rgba=vec4((uvec4(position.w) >> uvec4(0,8,16,24)) & 255u) / 255.;
  vec4 splat=vec4(uintBitsToFloat(position.xyz),rgba.a);
  vec3 delta=splat.xyz-eye;
  float depth=dot(front,delta);
  if(depth<.025 || splat.w<1./255.){gl_Position=vec4(2.,2.,0.,1.);return;}
  vec2 center=vec2(dot(rightDir,delta),dot(upDir,delta))/depth;
  vec2 margin=.65*size/focal;
  vec2 t=clamp(center,-margin,margin);
  uvec4 shape=texelFetch(geometry,uv+ivec2(1,0),0);
  vec4 q=normalize(vec4(ivec4(uvec4(shape.z) << uvec4(24,16,8,0)) >> 24));
  vec3 s=vec3(unpackHalf2x16(shape.x),unpackHalf2x16(shape.y).x);
  float r=q.x,a=q.y,b=q.z,c=q.w;
  mat3 rot=mat3(1.-2.*(b*b+c*c),2.*(a*b+r*c),2.*(a*c-r*b),
                2.*(a*b-r*c),1.-2.*(a*a+c*c),2.*(b*c+r*a),
                2.*(a*c+r*b),2.*(b*c-r*a),1.-2.*(a*a+b*b));
  // Project the three scaled axes. Cholesky maps the unit disc onto this ellipse.
  vec3 gx=((rightDir-front*t.x)*rot)*s*(focal/depth);
  vec3 gy=((upDir-front*t.y)*rot)*s*(focal/depth);
  float Lxx=sqrt(dot(gx,gx)+.3);
  float Lyx=dot(gx,gy)/Lxx;
  float Lyy=sqrt(max(.001,dot(gy,gy)+.3-Lyx*Lyx));
  float radius=sqrt(2.*log(255.*splat.w));
  offset=(vec2(gl_VertexID & 1,gl_VertexID >> 1)*2.-1.)*radius;
  vec2 pixel=center*focal+mat2(Lxx,Lyx,0.,Lyy)*offset;
  gl_Position=vec4(2.*pixel/size,0.,1.);
  shade=vec4(detail ? radiance(base*ivec2(12,1),normalize(delta),uintBitsToFloat(shape.w)) : rgba.rgb,splat.w);
}`;
export const fragmentSource = `#version 300 es
precision highp float;
in vec2 offset;
flat in vec4 shade;
out vec4 pixel;
void main(){
  float alpha=min(.999,shade.w*exp(-.5*dot(offset,offset)));
  if(alpha<1./255.)discard;
  pixel=vec4(shade.rgb*alpha,alpha);
}`;
