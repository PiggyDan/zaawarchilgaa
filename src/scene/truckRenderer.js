import { PARKED } from "./drive.js";
import {
  AXLES, BODIES, DECAL_AREA, DECAL_CENTERS, FIRST_WHEEL, FLOATS_PER_VERTEX, ROAD_LOOP, TRUCK_BOUNDS, WHEEL_RADIUS, buildTruck
} from "./truckModel.js";

const SHADOW_SIZE = 2048;
const DECAL_WIDTH = 4096;
const DECAL_HEIGHT = 1024;
const CAMERA_DISTANCE = 29;
const CAMERA_HEIGHT = 2.35;
const BASE_YAW = -0.8;
const TARGET = [-1.5, 0, 0];
const NEAR = 4;
const FAR = 900;

const SHADOW_VERTEX = `
attribute vec3 aPosition;
uniform mat4 uLight;
varying float vDepth;
void main() {
  gl_Position = uLight * vec4(aPosition, 1.0);
  vDepth = gl_Position.z * 0.5 + 0.5;
}`;

const SHADOW_FRAGMENT = `
precision highp float;
varying float vDepth;
void main() {
  vec4 encoded = fract(vDepth * vec4(1.0, 255.0, 65025.0, 16581375.0));
  gl_FragColor = encoded - encoded.yzww * vec4(1.0 / 255.0, 1.0 / 255.0, 1.0 / 255.0, 0.0);
}`;

const VERTEX = `
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute vec3 aColor;
attribute vec3 aSurface;
attribute vec2 aPart;
uniform mat4 uCamera;
uniform mat4 uLight;
uniform vec3 uEye;
uniform vec4 uPose[${BODIES.length}];
uniform vec3 uSpan[${BODIES.length}];
uniform vec2 uAxle[${AXLES.length}];
uniform float uSpin;
uniform float uTravel;
uniform float uAdvance;
uniform float uSceneryOffset;
uniform float uNudge;
varying vec3 vRest;
varying vec3 vPosition;
varying vec3 vNormal;
varying vec3 vColor;
varying vec3 vSurface;
varying vec3 vShadow;
void main() {
  vec3 rest = aPosition;
  vec3 p = aPosition;
  vec3 n = aNormal;
  if (aPart.x < -1.5) {
    // The ground itself; only its pattern moves.
  } else if (aPart.x < -0.5) {
    p.x += mod(aPart.y - uTravel, ${ROAD_LOOP}.0) - aPart.y + uSceneryOffset;
    rest = p;
  } else if (aPart.x > ${FIRST_WHEEL}.0 - 0.5) {
    // Top of the wheel turns towards +x, the direction of travel.
    float c = cos(uSpin);
    float s = sin(uSpin);
    vec2 r = p.xy - vec2(aPart.y, ${WHEEL_RADIUS});
    p.xy = vec2(c * r.x + s * r.y, c * r.y - s * r.x) + vec2(aPart.y, ${WHEEL_RADIUS});
    n.xy = vec2(c * n.x + s * n.y, c * n.y - s * n.x);
    rest = p;
    vec2 axle = uAxle[int(aPart.x - ${FIRST_WHEEL}.0 + 0.5)];
    p += vec3(uAdvance, axle);
  } else {
    int body = int(aPart.x + 0.5);
    vec4 pose = uPose[body];
    vec3 span = uSpan[body];
    float along = (p.x - span.x) / (span.y - span.x);
    p.y += mix(pose.x, pose.y, along) + span.z * p.z;
    p.z += mix(pose.z, pose.w, along) - span.z * (p.y - 0.8);
    p.x += uAdvance;
  }
  vRest = rest;
  vPosition = p;
  vNormal = n;
  vColor = aColor;
  vSurface = aSurface;
  // The shadow map holds the truck at rest, so look it up from there.
  vShadow = (uLight * vec4(rest, 1.0)).xyz * 0.5 + 0.5;
  // The nudge is along the line of sight: it settles depth, not position.
  gl_Position = uCamera * vec4(p + normalize(uEye - p) * uNudge, 1.0);
}`;

const FRAGMENT = `
precision highp float;
uniform sampler2D uShadow;
uniform sampler2D uDecals;
uniform vec4 uDecalArea;
uniform vec3 uEye;
uniform vec3 uSun;
uniform mat4 uLight;
uniform vec2 uAxle[${AXLES.length}];
uniform float uMode;
uniform float uTravel;
uniform float uAdvance;
uniform float uPace;
varying vec3 vRest;
varying vec3 vPosition;
varying vec3 vNormal;
varying vec3 vColor;
varying vec3 vSurface;
varying vec3 vShadow;

const vec3 SUNLIGHT = vec3(1.0, 0.93, 0.82);

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
/** Value noise that repeats every period cells along x. */
float noise(vec2 p, float period) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = mod(i.x, period);
  float b = mod(i.x + 1.0, period);
  return mix(mix(hash(vec2(a, i.y)), hash(vec2(b, i.y)), f.x), mix(hash(vec2(a, i.y + 1.0)), hash(vec2(b, i.y + 1.0)), f.x), f.y);
}
/** Ground pattern with cells across one road loop, so the join is seamless. */
float field(vec2 p, float cells, float frequency) {
  return noise(vec2(p.x * cells / ${ROAD_LOOP}.0, p.y * frequency), cells);
}

float lit(vec3 at, float bias) {
  if (at.x < 0.0 || at.x > 1.0 || at.y < 0.0 || at.y > 1.0) return 1.0;
  float sum = 0.0;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      vec4 texel = texture2D(uShadow, at.xy + vec2(float(x), float(y)) * 1.8 / ${SHADOW_SIZE}.0);
      float depth = dot(texel, vec4(1.0, 1.0 / 255.0, 1.0 / 65025.0, 1.0 / 16581375.0));
      sum += step(at.z - bias, depth);
    }
  }
  return sum / 9.0;
}

/** Sideways drift of the truck above a point on the road. */
float drift(float x) {
  float front = uAxle[0].y;
  float middle = uAxle[3].y;
  float rear = uAxle[7].y;
  return x > -2.2 ? mix(middle, front, clamp((x + 2.2) / 9.0, 0.0, 1.0)) : mix(middle, rear, clamp((-2.2 - x) / 8.2, 0.0, 1.0));
}

vec3 develop(vec3 light) { return pow(1.0 - exp(-1.22 * light), vec3(1.0 / 2.2)); }

/** Open sky over dry steppe, as seen in paint, glass and chrome. */
vec3 surroundings(vec3 ray) {
  vec3 sky = mix(vec3(0.95, 0.93, 0.88), vec3(0.16, 0.34, 0.66), pow(clamp(ray.y, 0.0, 1.0), 0.55));
  vec3 land = mix(vec3(0.34, 0.29, 0.22), vec3(0.09, 0.085, 0.08), clamp(-ray.y * 2.5, 0.0, 1.0));
  return mix(land, sky, smoothstep(-0.03, 0.05, ray.y));
}

float stripe(float at, float halfWidth, float soft) {
  return 1.0 - smoothstep(halfWidth - soft, halfWidth + soft, abs(vPosition.z - at));
}

void main() {
  float away = distance(uEye, vPosition);

  if (uMode > 0.5 && uMode < 1.5) {
    vec2 p = vec2(mod(vPosition.x + uTravel, ${ROAD_LOOP}.0), vPosition.z);
    float soft = 0.004 + away * 0.0011;
    float fine = 1.0 - smoothstep(18.0, 60.0, away);

    // Dry steppe. At speed, fine detail runs into streaks along the road.
    float broad = field(p, 13.0, 0.07) * 0.55 + field(p, 56.0, 0.31) * 0.45;
    vec3 land = mix(vec3(0.125, 0.105, 0.05), vec3(0.235, 0.185, 0.095), broad);
    float tufts = 0.4;
    float grit = 0.5;
    if (fine > 0.0) {
      vec2 still = vec2(0.0);
      vec2 streaked = vec2(0.0);
      if (uPace < 1.0) still = vec2(
        field(p, 900.0, 5.0) * 0.6 + field(p, 3060.0, 17.0) * 0.4,
        field(p, 4680.0, 26.0) * 0.6 + field(p, 10980.0, 61.0) * 0.4);
      if (uPace > 0.0) streaked = vec2(
        field(p, 420.0, 5.0) * 0.6 + field(p, 500.0, 17.0) * 0.4,
        field(p, 300.0, 26.0) * 0.6 + field(p, 420.0, 61.0) * 0.4);
      vec2 detail = mix(still, streaked, uPace);
      tufts = detail.x;
      grit = detail.y;
    }
    land *= 1.0 - fine * 0.45 * (tufts - 0.4);

    // Gravel shoulder and asphalt
    float ragged = (field(p, 306.0, 1.7) - 0.5) * 0.5;
    vec3 gravel = vec3(0.24, 0.215, 0.18) * (1.0 + fine * (grit - 0.5) * 0.7);
    vec3 asphalt = vec3(0.062, 0.065, 0.071) * (1.0 + fine * (grit - 0.5) * 0.9 + (field(p, 22.0, 0.9) - 0.5) * 0.4);
    // Mended patches and tar seams give the eye something to follow.
    float patchy = smoothstep(0.7, 0.74, field(p, 40.0, 0.42));
    asphalt *= 1.0 - 0.2 * patchy;
    float seam = fract(p.x / 15.0 + 0.012 * sin(p.y * 2.1));
    asphalt *= 1.0 - 0.45 * fine * (1.0 - smoothstep(0.0015, 0.004 + soft * 0.1, abs(seam - 0.5)));
    float road = stripe(1.9, 5.7, soft + 0.03);
    float shoulder = 1.0 - smoothstep(7.0, 7.6, abs(p.y - 1.9) + ragged);
    vec3 color = mix(mix(land, gravel, shoulder), asphalt, road);

    // Lane markings
    float dash = smoothstep(0.0, 0.02 + soft, abs(fract(p.x / 9.0) - 0.5) - 0.17);
    float paint = max(max(stripe(-1.95, 0.075, soft), stripe(5.75, 0.075, soft)), stripe(1.9, 0.07, soft) * (1.0 - dash));
    color = mix(color, vec3(0.72, 0.72, 0.69), paint * 0.88);

    vec3 at = vec3(vPosition.x - uAdvance, 0.0, vPosition.z);
    at.z -= drift(at.x);
    float under = smoothstep(1.45, 0.35, abs(at.z)) * smoothstep(11.0, 8.6, abs(at.x + 1.5));
    float sun = lit((uLight * vec4(at, 1.0)).xyz * 0.5 + 0.5, 0.0012);
    vec3 light = vec3(0.26, 0.33, 0.45) * (1.0 - 0.85 * under) + SUNLIGHT * 1.6 * sun;
    color = develop(color * light);

    float haze = 1.0 - exp(-away / 190.0);
    color = mix(color, vec3(0.8, 0.8, 0.77), haze);
    float alpha = 1.0 - smoothstep(140.0, 620.0, away);
    gl_FragColor = vec4(color * alpha, alpha);
    return;
  }

  vec3 toEye = normalize(uEye - vPosition);
  vec3 normal = normalize(vNormal);
  if (dot(normal, toEye) < 0.0) normal = -normal;

  if (vSurface.y > 0.5 && vSurface.y < 1.5) {
    float core = max(dot(normal, toEye), 0.0);
    gl_FragColor = vec4(pow(vColor, vec3(0.6)) * (0.86 + 0.14 * core), 1.0);
    return;
  }

  float low = smoothstep(1.5, 0.2, vRest.y);
  float grime = noise(vRest.xy * 6.0 + vRest.z * 3.0 + 100.0, 4096.0);
  vec3 base = mix(vColor, vec3(0.17, 0.135, 0.09), vSurface.z * low * (0.12 + 0.3 * grime));

  float facing = max(dot(normal, uSun), 0.0);
  float shade = facing > 0.0 ? lit(vShadow, 0.0009 + 0.0022 * (1.0 - facing)) : 0.0;
  float open = mix(0.28, 1.0, smoothstep(0.1, 1.5, vRest.y));
  // Tight spaces under the trailer and between the frames stay dark.
  if (vRest.y < 1.25) open *= mix(0.3, 1.0, smoothstep(0.7, 1.18, abs(vRest.z)));

  vec3 bounce = vec3(0.3, 0.25, 0.18) * max(-normal.y * 0.6 + 0.4, 0.0);
  vec3 sky = vec3(0.34, 0.44, 0.62) * (normal.y * 0.5 + 0.5);
  vec3 light = (sky + bounce) * open + SUNLIGHT * 2.45 * facing * shade;

  float rim = pow(1.0 - max(dot(normal, toEye), 0.0), 5.0);
  float mirror = clamp(vSurface.x * (0.085 + 0.6 * rim), 0.0, 0.9);
  if (vSurface.x > 1.2) mirror = clamp(0.16 * vSurface.x + 0.5 * rim, 0.0, 0.9);
  vec3 halfway = normalize(uSun + toEye);
  float glint = pow(max(dot(normal, halfway), 0.0), 220.0) * 5.0 + pow(max(dot(normal, halfway), 0.0), 28.0) * 0.22;

  vec3 color = base * light * (1.0 - mirror);
  color += surroundings(reflect(-toEye, normal)) * mirror * open;
  color += SUNLIGHT * glint * shade * min(vSurface.x, 1.5) * 0.55;
  color = develop(color);

  if (vSurface.y > 1.5) {
    // The original artwork, only dimmed by the light falling on the panel.
    vec2 at = vec2(uDecalArea.x - vRest.x, vRest.y - uDecalArea.y) * uDecalArea.zw;
    color *= texture2D(uDecals, at).rgb;
  }
  if (uMode > 1.5) {
    // Roadside objects fade into the distance with the ground they stand on.
    color = mix(color, vec3(0.8, 0.8, 0.77), 1.0 - exp(-away / 190.0));
    float alpha = 1.0 - smoothstep(140.0, 340.0, away);
    gl_FragColor = vec4(color, 1.0) * alpha;
    return;
  }
  gl_FragColor = vec4(color, 1.0);
}`;

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => {
  const length = Math.hypot(...v);
  return v.map((n) => n / length);
};

/** Column-major 4x4 product. */
function multiply(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
    }
  }
  return out;
}

function lookAt(eye, target) {
  const back = unit(eye.map((n, i) => n - target[i]));
  const right = unit(cross([0, 1, 0], back));
  const up = cross(back, right);
  return [
    right[0], up[0], back[0], 0,
    right[1], up[1], back[1], 0,
    right[2], up[2], back[2], 0,
    -dot(right, eye), -dot(up, eye), -dot(back, eye), 1
  ];
}

const orthographic = (half, near, far) => [
  1 / half, 0, 0, 0, 0, 1 / half, 0, 0, 0, 0, -2 / (far - near), 0, 0, 0, -(far + near) / (far - near), 1
];

function createProgram(gl, vertex, fragment) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(`Truck shader failed to link: ${gl.getProgramInfoLog(program)}`);
  }
  return program;
}

/**
 * Places the logo files on the sheet that covers both trailers. They are
 * only scaled, always in proportion; nothing is redrawn or recoloured.
 */
function layOutDecals(logos) {
  const sheet = document.createElement("canvas");
  sheet.width = DECAL_WIDTH;
  sheet.height = DECAL_HEIGHT;
  const context = sheet.getContext("2d");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, DECAL_WIDTH, DECAL_HEIGHT);
  context.imageSmoothingQuality = "high";

  const perMetreX = DECAL_WIDTH / (DECAL_AREA.front - DECAL_AREA.rear);
  const perMetreY = DECAL_HEIGHT / (DECAL_AREA.top - DECAL_AREA.bottom);

  logos.forEach((logo, i) => {
    const scale = Math.min(3.95 / logo.naturalWidth, 2.12 / logo.naturalHeight);
    const width = logo.naturalWidth * scale * perMetreX;
    const height = logo.naturalHeight * scale * perMetreY;
    context.drawImage(logo, (DECAL_AREA.front - DECAL_CENTERS[i]) * perMetreX - width / 2, (DECAL_HEIGHT - height) / 2, width, height);
  });
  return sheet;
}

/** Camera placement for a small orbit of `turn` radians around the truck. */
function placeCamera(turn, lift) {
  const yaw = BASE_YAW + turn;
  const height = CAMERA_HEIGHT + lift;
  const eye = [TARGET[0] + CAMERA_DISTANCE * Math.cos(yaw), height, TARGET[2] + CAMERA_DISTANCE * Math.sin(yaw)];
  // Level gaze: uprights stay upright and the horizon stays put.
  return { eye, view: lookAt(eye, [TARGET[0], height, TARGET[2]]) };
}

/** Where the resting truck falls on screen, for a lens of focal length 1. */
function measureTruck() {
  const { view } = placeCamera(0, 0);
  const extent = { left: Infinity, right: -Infinity, bottom: Infinity };
  for (const x of TRUCK_BOUNDS.x) {
    for (const y of TRUCK_BOUNDS.y) {
      for (const z of TRUCK_BOUNDS.z) {
        const at = (row) => view[row] * x + view[4 + row] * y + view[8 + row] * z + view[12 + row];
        const depth = -at(2);
        extent.left = Math.min(extent.left, at(0) / depth);
        extent.right = Math.max(extent.right, at(0) / depth);
        extent.bottom = Math.min(extent.bottom, at(1) / depth);
      }
    }
  }
  return extent;
}

/**
 * Draws the truck and highway on a canvas that is transparent above the
 * horizon. Throws when WebGL is unavailable, so the caller can fall back.
 *
 * The returned function draws one picture from:
 * - `frame`, in CSS pixels: { width, height, horizon, left, right, bottom },
 *   where left/right/bottom bound the truck;
 * - `turn` and `lift`, the camera offsets;
 * - `motion`, from createDrive();
 * - `blur`, how many wheel positions to blend for motion blur.
 */
export function createTruckRenderer(canvas, logos) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) throw new Error("WebGL unavailable");

  const { body, wheels, scenery } = buildTruck();
  const G = 700;
  const ground = [[-G, -G], [G, -G], [G, G], [-G, -G], [G, G], [-G, G]].flatMap(([x, z]) => [x, 0, z, 0, 1, 0, 0, 0, 0, 0, 0, 0, -2, 0]);
  const vertices = new Float32Array(body.length + wheels.length + scenery.length + ground.length);
  let filled = 0;
  const [bodyMesh, wheelMesh, sceneryMesh, groundMesh] = [body, wheels, scenery, ground].map((mesh) => {
    vertices.set(mesh, filled);
    const range = [filled / FLOATS_PER_VERTEX, mesh.length / FLOATS_PER_VERTEX];
    filled += mesh.length;
    return range;
  });
  const drawMesh = ([first, count]) => gl.drawArrays(gl.TRIANGLES, first, count);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

  const use = (program, attributes) => {
    gl.useProgram(program);
    attributes.forEach((name, i) => {
      const location = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, name === "aPart" ? 2 : 3, gl.FLOAT, false, FLOATS_PER_VERTEX * 4, i * 12);
    });
    return (name) => gl.getUniformLocation(program, name);
  };

  const sun = unit([0.62, 0.86, -0.8]);
  const middle = [-1.5, 1.5, 0];
  const light = multiply(orthographic(10.5, 1, 60), lookAt(sun.map((n, i) => n * 30 + middle[i]), middle));

  gl.enable(gl.DEPTH_TEST);

  // The truck barely moves relative to the sun: one shadow pass is enough.
  const shadowTexture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, shadowTexture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SHADOW_SIZE, SHADOW_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const [key, value] of [
    [gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]
  ]) gl.texParameteri(gl.TEXTURE_2D, key, value);
  const depth = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, SHADOW_SIZE, SHADOW_SIZE);
  const target = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, shadowTexture, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
  gl.clearColor(1, 1, 1, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  let uniform = use(createProgram(gl, SHADOW_VERTEX, SHADOW_FRAGMENT), ["aPosition"]);
  gl.uniformMatrix4fv(uniform("uLight"), false, light);
  drawMesh(bodyMesh);
  drawMesh(wheelMesh);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(target);
  gl.deleteRenderbuffer(depth);

  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, layOutDecals(logos));
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
  if (sharp) {
    gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  }

  uniform = use(createProgram(gl, VERTEX, FRAGMENT), ["aPosition", "aNormal", "aColor", "aSurface", "aPart"]);
  const at = Object.fromEntries(
    ["uCamera", "uEye", "uMode", "uPose", "uSpan", "uAxle", "uSpin", "uTravel", "uAdvance", "uPace", "uSceneryOffset", "uNudge"].map((name) => [name, uniform(name)])
  );
  gl.uniform1i(uniform("uShadow"), 0);
  gl.uniform1i(uniform("uDecals"), 1);
  gl.uniform4f(uniform("uDecalArea"), DECAL_AREA.front, DECAL_AREA.bottom, 1 / (DECAL_AREA.front - DECAL_AREA.rear), 1 / (DECAL_AREA.top - DECAL_AREA.bottom));
  gl.uniformMatrix4fv(uniform("uLight"), false, light);
  gl.uniform3fv(uniform("uSun"), sun);
  gl.clearColor(0, 0, 0, 0);

  const extent = measureTruck();

  return function draw({ frame, turn = 0, lift = 0, motion = PARKED, blur = 1 }) {
    const { width, height, horizon, left, right, bottom } = frame;
    // Largest lens that keeps the truck inside its bounds, then shift it there.
    const focal = Math.min((right - left) / (extent.right - extent.left), (bottom - horizon) / -extent.bottom);
    const shiftX = (left + right) / 2 - ((extent.left + extent.right) / 2) * focal;
    const lens = [
      (2 * focal) / width, 0, 0, 0,
      0, (2 * focal) / height, 0, 0,
      1 - (2 * shiftX) / width, (2 * horizon) / height - 1, (FAR + NEAR) / (NEAR - FAR), -1,
      0, 0, (2 * FAR * NEAR) / (NEAR - FAR), 0
    ];
    const { eye, view } = placeCamera(turn, lift);

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(at.uCamera, false, multiply(lens, view));
    gl.uniform3fv(at.uEye, eye);
    gl.uniform4fv(at.uPose, motion.poses.flatMap(({ heave, sway }) => [...heave, ...sway]));
    gl.uniform3fv(at.uSpan, motion.poses.flatMap(({ roll }, i) => [BODIES[i].front, BODIES[i].rear, roll]));
    gl.uniform2fv(at.uAxle, motion.axles.flat());
    gl.uniform1f(at.uSpin, motion.spin);
    gl.uniform1f(at.uTravel, motion.travel);
    gl.uniform1f(at.uAdvance, motion.advance);
    gl.uniform1f(at.uPace, motion.pace);
    gl.uniform1f(at.uNudge, 0);

    gl.uniform1f(at.uMode, 0);
    drawMesh(bodyMesh);
    // Motion blur: average several wheel positions within the frame. Each is
    // nudged in front of the last, which would otherwise hide it.
    const passes = motion.sweep > 0.02 ? blur : 1;
    for (let i = 0; i < passes; i++) {
      if (i === 1) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
      }
      if (i) gl.blendColor(0, 0, 0, 1 / (i + 1));
      gl.uniform1f(at.uSpin, motion.spin - (motion.sweep * i) / passes);
      gl.uniform1f(at.uNudge, i * 0.03);
      drawMesh(wheelMesh);
    }
    gl.disable(gl.BLEND);
    gl.uniform1f(at.uNudge, 0);

    gl.uniform1f(at.uMode, 2);
    for (const loops of [0, -1, -2]) {
      gl.uniform1f(at.uSceneryOffset, loops * ROAD_LOOP);
      drawMesh(sceneryMesh);
    }
    gl.uniform1f(at.uMode, 1);
    drawMesh(groundMesh);
  };
}
