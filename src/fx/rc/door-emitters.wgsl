// The calendar's doors as light sources for the radiance cascade.
// Every door is an occluder (alpha = 1). The tapped door ignites first,
// then the rest light up in a wave rippling outward from it.
// RGB = linear HDR radiance, A = solid occluder mask.

struct Doors {
  size: vec2f,        // scene size in pixels
  time: f32,          // seconds since the tap
  count: f32,         // how many rects are filled
  selected: vec4f,    // tapped door: x, y, w, h (scene pixels)
  rects: array<vec4f, 25>,
};

@group(0) @binding(0) var<uniform> doors: Doors;

fn smootherstep01(value: f32) -> f32 {
  let x = clamp(value, 0.0, 1.0);
  return x * x * x * (x * (x * 6.0 - 15.0) + 10.0);
}

fn rect_sdf(p: vec2f, r: vec4f) -> f32 {
  let half_size = r.zw * 0.5;
  let center = r.xy + half_size;
  let radius = min(half_size.x, half_size.y) * 0.3;
  let q = abs(p - center) - half_size + radius;
  return length(max(q, vec2f(0.0))) + min(max(q.x, q.y), 0.0) - radius;
}

@fragment
fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let pixel = uv * doors.size;
  let origin = doors.selected.xy + doors.selected.zw * 0.5;
  let diagonal = length(doors.size);
  var result = vec4f(0.0);

  // Every other door: dim occluder, then lights up as the wave arrives
  for (var i = 0; i < 25; i = i + 1) {
    if (f32(i) >= doors.count) {
      break;
    }
    let r = doors.rects[i];
    let mask = 1.0 - smoothstep(-0.8, 0.8, rect_sdf(pixel, r));
    let center = r.xy + r.zw * 0.5;
    let delay = 0.4 + distance(center, origin) / diagonal * 1.2;
    let reached = smootherstep01((doors.time - delay) / 0.3);
    let emission = mix(0.03, 3.6, reached);
    let warm = vec3f(1.0, 0.55, 0.5) * emission;
    result = max(result, vec4f(warm * mask, mask));
  }

  // The tapped door ignites first, warm white
  let selected_mask = 1.0 - smoothstep(-0.8, 0.8, rect_sdf(pixel, doors.selected));
  let ignite = smootherstep01(doors.time / 0.35);
  let hot = vec3f(1.0, 0.92, 0.84) * mix(0.0, 16.0, ignite);
  result = max(result, vec4f(hot * selected_mask, selected_mask));

  return result;
}
