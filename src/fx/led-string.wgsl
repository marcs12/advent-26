// String lights across the top of the page.
// LED emitter + near/far glow falloff and Lottes tonemap inspired by vgpu's
// Triangle LED Hero example (github.com/vercel-labs/vgpu, MIT).

struct Lights {
  resolution: vec2f,
  time: f32,
  count: f32,
  sag: f32,      // how far the wire droops, px
  top: f32,      // wire height at the hooks, px
  swags: f32,    // number of droops across the width
  power: f32,    // 0..1 master brightness (used to fade in)
};

@group(0) @binding(0) var<uniform> lights: Lights;

fn wire_y(x: f32) -> f32 {
  let span = lights.resolution.x / lights.swags;
  let local = fract(x / span);
  return lights.top + lights.sag * 4.0 * local * (1.0 - local);
}

fn bulb_color(i: f32) -> vec3f {
  let k = i32(i) % 3;
  if (k == 0) { return vec3f(1.0, 0.08, 0.12); }   // red
  if (k == 1) { return vec3f(1.0, 0.78, 0.52); }   // warm white
  return vec3f(1.0, 0.3, 0.42);                    // pink
}

fn tonemap_lottes(x: vec3f) -> vec3f {
  let a = 1.6;
  let d = 0.977;
  let hdr_max = 8.0;
  let mid_in = 0.18;
  let mid_out = 0.267;
  let b = (-pow(mid_in, a) + pow(hdr_max, a) * mid_out) / ((pow(hdr_max, a * d) - pow(mid_in, a * d)) * mid_out);
  let c = (pow(hdr_max, a * d) * pow(mid_in, a) - pow(hdr_max, a) * pow(mid_in, a * d) * mid_out)
    / ((pow(hdr_max, a * d) - pow(mid_in, a * d)) * mid_out);
  return pow(x, vec3f(a)) / (pow(x, vec3f(a * d)) * b + c);
}

@fragment
fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let res = lights.resolution;
  let pixel = uv * res;
  var color = vec3f(0.0);

  // Thin lit wire
  let wire = abs(pixel.y - wire_y(pixel.x));
  color += vec3f(0.35, 0.18, 0.16) * (1.0 - smoothstep(0.6, 1.6, wire)) * 0.6;

  for (var n = 0; n < 40; n = n + 1) {
    let i = f32(n);
    if (i >= lights.count) {
      break;
    }
    let bx = (i + 0.5) / lights.count * res.x;
    let by = wire_y(bx) + 7.0;
    let delta = (pixel - vec2f(bx, by)) / vec2f(4.0, 5.5);
    let d = length(delta);
    let px_dist = length(pixel - vec2f(bx, by));

    // Slow chase, each bulb breathing on its own beat
    let wave = 0.5 + 0.5 * sin(lights.time * 2.2 - i * 0.9);
    let flicker = 0.92 + 0.08 * sin(lights.time * 13.0 + i * 7.3);
    let brightness = (0.35 + 0.65 * wave * wave * wave) * flicker;

    let tint = bulb_color(i);
    let core = 1.0 - smoothstep(0.7, 1.0, d);
    let near_glow = exp(-px_dist / 9.0);
    let far_glow = exp(-px_dist / 34.0);
    // Light spilling down onto the page below
    let below = select(0.0, exp(-(pixel.y - by) / 46.0) * exp(-abs(pixel.x - bx) / 30.0), pixel.y > by);

    color += tint * brightness * (core * 7.0 + near_glow * 1.1 + far_glow * 0.12 + below * 0.1);
  }

  let mapped = tonemap_lottes(clamp(color * lights.power, vec3f(0.0), vec3f(65504.0)));
  return vec4f(pow(clamp(mapped, vec3f(0.0), vec3f(1.0)), vec3f(1.0 / 2.2)), 1.0);
}
