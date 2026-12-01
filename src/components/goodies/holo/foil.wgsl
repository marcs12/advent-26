// Holographic foil for the HoloCard.
// Diffraction, pearl and grain helpers adapted from vgpu's
// "Holographic Card" example (github.com/vercel-labs/vgpu, MIT).
// Heart SDF by Inigo Quilez (MIT).

struct Params {
  resolution: vec2f,
  pointer: vec2f,   // light position, -1..1 across the card
  tilt: vec2f,      // card tilt, roughly -0.3..0.3
  hover: f32,       // 0 = resting, 1 = finger on the card
  time: f32,
  overlay: f32,     // 1 = drawn over a photo: only the foil, no card stock
}
@group(0) @binding(0) var<uniform> params: Params;

fn dot2(v: vec2f) -> f32 {
  return dot(v, v);
}

fn stroke(d: f32, width: f32, aa: f32) -> f32 {
  return 1.0 - smoothstep(width, width + aa, abs(d));
}

fn roundedBox(p: vec2f, halfSize: vec2f, r: f32) -> f32 {
  let q = abs(p) - halfSize + r;
  return length(max(q, vec2f(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

// Tip at the origin, lobes toward +y.
fn sdHeart(p0: vec2f) -> f32 {
  let p = vec2f(abs(p0.x), p0.y);
  if (p.y + p.x > 1.0) {
    return sqrt(dot2(p - vec2f(0.25, 0.75))) - sqrt(2.0) / 4.0;
  }
  return sqrt(min(dot2(p - vec2f(0.0, 1.0)), dot2(p - 0.5 * max(p.x + p.y, 0.0)))) * sign(p.x - p.y);
}

// Visible wavelengths (micrometres) to RGB.
fn wavelengthColor(wavelength: f32) -> vec3f {
  let response = (vec3f(wavelength) - vec3f(0.610, 0.545, 0.460)) / vec3f(0.045, 0.038, 0.032);
  let visible = smoothstep(0.380, 0.410, wavelength) * (1.0 - smoothstep(0.700, 0.780, wavelength));
  return exp(-0.5 * response * response) * visible;
}

// Reflection grating: rainbow that shifts with light + view angle.
fn diffraction(across: vec2f, lightAndView: vec2f, spacing: f32) -> vec3f {
  let pathDifference = spacing * abs(dot(lightAndView, across));
  let along = dot(lightAndView, vec2f(-across.y, across.x));
  let envelope = exp(-along * along / 0.36);
  var reflected = vec3f(0.0);
  for (var order = 1; order <= 3; order++) {
    let m = f32(order);
    reflected += wavelengthColor(pathDifference / m) / (m * m);
  }
  return reflected * envelope;
}

// Soft pearlescent wash, nudged toward rose and gold.
fn pearlColor(phase: f32) -> vec3f {
  return vec3f(0.62, 0.50, 0.55) + vec3f(0.38, 0.38, 0.34)
    * cos(6.2831853 * (phase + vec3f(0.0, 0.33, 0.67)));
}

fn grain(point: vec2f) -> f32 {
  let p = vec2u(abs(point) * 2400.0);
  var n = (p.x * 1597334677u) ^ (p.y * 3812015801u);
  n = (n ^ (n >> 16u)) * 2246822519u;
  return f32(n & 1023u) / 1023.0 - 0.5;
}

// Wavy guilloche contours for the area around the heart.
fn etchedPhase(p: vec2f) -> f32 {
  let warp = vec2f(
    sin(p.y * 7.0 + sin(p.x * 4.0)) * 0.085,
    sin(p.x * 6.0 - p.y * 3.0) * 0.07
  );
  let q = p + warp - vec2f(0.13, 0.08);
  let radius = length(q * vec2f(1.0, 0.76));
  return radius * 142.0 + sin(atan2(q.y, q.x) * 3.0 + radius * 8.0) * 1.7;
}

@fragment
fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let res = max(params.resolution, vec2f(1.0));
  let aspect = res.x / res.y;
  let p = (uv - 0.5) * 2.0 * vec2f(aspect, 1.0); // y from -1 (top) to 1 (bottom)
  let aa = max(length(fwidth(p)), 0.0008);
  let hover = clamp(params.hover, 0.0, 1.0);

  // ── Light that follows her finger ──
  let lightCenter = params.pointer * vec2f(aspect, 1.0);
  let delta = p - lightCenter;
  let sweep = delta.x * 0.72 + delta.y * 0.52 + sin(p.y * 4.0 + p.x * 3.0) * 0.08;
  let bandT = sweep / 0.42;
  let glintT = sweep / 0.09;
  let band = exp(-bandT * bandT);
  let glint = exp(-glintT * glintT);
  let spotlight = exp(-dot2(delta * vec2f(1.0, 0.75)) * 1.6);
  let light = band * spotlight * hover;

  let L = normalize(vec3f(lightCenter - p, 1.1));
  let V = normalize(vec3f(-params.tilt.x, -params.tilt.y, 1.0));
  let lightAndView = (L + V).xy;
  let illumination = max(L.z, 0.0) * max(V.z, 0.0);

  // ── Engravings: heart contours inside, guilloche outside ──
  let heartScale = 0.95;
  let heartD = sdHeart(vec2f(p.x, 0.42 - p.y) / heartScale) * heartScale;
  let insideHeart = 1.0 - smoothstep(-aa, aa, heartD);
  let outsideHeart = smoothstep(0.04, 0.04 + aa, heartD);

  let heartPhase = heartD * 150.0;
  let outerPhase = etchedPhase(p);
  let heartLines = stroke(sin(heartPhase), 0.08, min(fwidth(heartPhase), 1.0));
  let outerLines = stroke(sin(outerPhase), 0.06, min(fwidth(outerPhase), 1.0));

  let hg = vec2f(dpdx(heartPhase), dpdy(heartPhase));
  let og = vec2f(dpdx(outerPhase), dpdy(outerPhase));
  let heartAcross = hg / max(length(hg), 0.000001);
  let outerAcross = og / max(length(og), 0.000001);

  let heartDiff = diffraction(heartAcross, lightAndView, 1.4) * illumination;
  let outerDiff = diffraction(outerAcross, lightAndView, 1.65) * illumination;
  let pearlPhase = dot(lightAndView, vec2f(0.48, -0.32)) + p.y * 0.3 + params.time * 0.02;
  let pearl = pearlColor(pearlPhase);
  let heartPearl = pearlColor(pearlPhase + dot(heartAcross, lightAndView) * 0.3 + 0.15);

  // ── Card stock: deep red-black ──
  let noise = grain(p + vec2f(3.0));
  let photo = clamp(params.overlay, 0.0, 1.0);
  var color = (vec3f(0.085, 0.032, 0.04) + vec3f(0.03, 0.008, 0.01) * (0.8 - p.y)) * (1.0 - photo);
  color += noise * (0.02 + light * 0.08);
  color += light * vec3f(0.09, 0.05, 0.06);

  // ── Foil revealed by the light ──
  // On photo cards the foil stays near the light so her face stays visible
  let reveal = hover * (0.08 + 0.28 * spotlight + light * 1.1) * mix(1.0, 0.35 * spotlight, clamp(params.overlay, 0.0, 1.0));
  let outerFoil = vec3f(0.14, 0.08, 0.1) + pearl * 0.6 + outerDiff * 0.14;
  let heartFoil = vec3f(0.16, 0.06, 0.08) + heartPearl * 0.65 + heartDiff * 0.16;
  color += outerLines * outsideHeart * outerFoil * reveal * 0.6;
  color += heartLines * insideHeart * heartFoil * reveal;

  color += mix(pearl, heartPearl, insideHeart) * light * 0.26;
  color += (pearl * 0.5 + vec3f(0.5)) * glint * spotlight * hover * 0.14;
  let sparkle = pow(max(noise + 0.5, 0.0), 24.0) * glint * spotlight * hover;
  color += pearl * sparkle * 0.3;

  // ── Heart outline: always visible, brighter in the light ──
  let outline = stroke(heartD, 0.0035, aa);
  let outlineLit = vec3f(0.6, 0.52, 0.54) + heartPearl * 0.5;
  let outlineColor = mix(vec3f(0.78, 0.16, 0.2), outlineLit, clamp(light * 1.5, 0.0, 1.0));
  color = mix(color, outlineColor, outline * (0.75 + 0.25 * hover) * (1.0 - photo * 0.6));

  // ── Thin inner frame ──
  let frame = roundedBox(p, vec2f(aspect - 0.07, 0.93), 0.06);
  let frameColor = vec3f(0.42, 0.39, 0.4) + pearl * light * 0.6;
  color = mix(color, frameColor, stroke(frame, 0.003, aa) * 0.8);

  // ── Microdots around the heart ──
  let grid = (fract((p + 1.0) * 18.0) - 0.5) / 18.0;
  color += stroke(length(grid), 0.0012, aa * 0.5) * outsideHeart * reveal * 0.2;

  // ── Vignette ──
  let vignette = smoothstep(1.6, 0.6, length(p * vec2f(0.9, 0.8)));
  color *= mix(mix(0.75, 1.0, vignette), 1.0, photo);

  return vec4f(color, 1.0);
}
