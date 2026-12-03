export const galaxyVertexShader = `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aTidal;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uInteraction;
  varying vec3 vColor;
  varying float vRadius;
  varying float vTidal;

  void main() {
    vec3 transformed = position;
    float radius = length(transformed.xz);
    transformed.y += sin(uTime * 0.55 + radius * 2.1) * 0.018;

    vec4 viewPosition = modelViewMatrix * vec4(transformed, 1.0);
    gl_Position = projectionMatrix * viewPosition;
    gl_PointSize = aSize * uPixelRatio * (13.0 / -viewPosition.z);
    gl_PointSize *= 1.0 + uInteraction * 0.12 + aTidal * 0.3;
    gl_PointSize = clamp(gl_PointSize, 1.0, 7.0);
    vColor = aColor;
    vRadius = radius;
    vTidal = aTidal;
  }
`

export const galaxyFragmentShader = `
  varying vec3 vColor;
  varying float vRadius;
  varying float vTidal;

  void main() {
    float distanceFromCenter = length(gl_PointCoord - vec2(0.5));
    float alpha = 1.0 - smoothstep(0.12, 0.5, distanceFromCenter);
    float coreGlow = 1.0 + 0.38 * exp(-vRadius * 0.75);
    vec3 tailColor = mix(vColor, vec3(0.62, 0.88, 1.0), clamp(vTidal * 0.62, 0.0, 0.62));
    gl_FragColor = vec4(tailColor * coreGlow, alpha * 0.92);
  }
`
