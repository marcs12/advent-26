import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text, createTextDerivedMaterial } from 'troika-three-text'
import { createDerivedMaterial } from 'troika-three-utils'
import { useFilm } from '../FilmContext'
import { span } from '../ease'
import { FONTS } from './fonts'

/**
 * Crisp SDF text whose letters arrive one after another.
 *
 * Speed ramps, per letter:
 *   in   ease-out-expo: each letter rises and sharpens fast, then settles slowly
 *   out  ease-in-expo: letters drift up gently, then accelerate away
 * Letters go left→right, line by line (by where they sit in the block).
 *
 * Timing is in film seconds: `start` = when it begins to appear,
 * `end` = when it has fully left.
 */
export default function AnimatedText({
  children,
  font = 'serif',
  size = 0.1,
  color = '#fff6ee',
  position = [0, 1.5, -2.5],
  maxWidth = 2.2,
  start,
  end,
  inDur = 1.6,
  outDur = 1.2,
  spread = 0.55, // how staggered the letters are (0 = all at once)
  rise = 0.35, // how far (in letter heights) letters travel
  glow = true,
  float = 0.012,
  lineHeight = 1.15,
  letterSpacing = 0,
  time, // optional clock (e.g. the prelude's); defaults to the film's
  renderOrder = 10,
}) {
  const { clock } = useFilm()
  const now = time ?? (() => clock.time())

  // Uniforms that drive the per-letter animation
  const uni = useMemo(
    () => ({
      uReveal: { value: 0 },
      uExit: { value: 0 },
      uSpread: { value: spread },
      uRise: { value: rise },
    }),
    [spread, rise],
  )

  const text = useMemo(() => {
    const t = new Text()
    // Our per-letter animation is layered on top of troika's text material
    t.createDerivedMaterial = (base) => revealMaterial(createTextDerivedMaterial(base), uni)
    t.anchorX = 'center'
    t.anchorY = 'middle'
    t.textAlign = 'center'
    t.sdfGlyphSize = 64
    t.depthOffset = -1
    t.frustumCulled = false
    return t
  }, [uni])
  text.renderOrder = renderOrder

  useEffect(() => {
    text.text = children
    text.font = FONTS[font] ?? font
    text.fontSize = size
    text.color = color
    text.maxWidth = maxWidth
    text.lineHeight = lineHeight
    text.letterSpacing = letterSpacing
    // Soft dark halo keeps words readable over bright skies
    text.outlineWidth = size * 0.08
    text.outlineBlur = size * 0.5
    text.outlineColor = '#1a0b10'
    text.outlineOpacity = 0.55
    text.sync()
  }, [text, children, font, size, color, maxWidth, lineHeight, letterSpacing, uni])

  useEffect(() => () => text.dispose(), [text])

  useFrame((state) => {
    const t = now()
    const from = typeof start === 'function' ? start() : start
    const reveal = span(t, from, inDur)
    const until = typeof end === 'function' ? end() : end
    const exit = until != null ? span(t, until - outDur, outDur) : 0
    text.visible = reveal > 0 && exit < 1
    if (!text.visible) return
    uni.uReveal.value = reveal
    uni.uExit.value = exit
    // A breath of movement while it's on screen
    text.position.set(position[0], position[1] + Math.sin(state.clock.elapsedTime * 0.6) * float, position[2])
    // Glow blooms as the line arrives, then fades to a soft halo
    if (glow) text.outlineOpacity = 0.55 + 0.2 * Math.sin(Math.min(1, reveal * 1.4) * Math.PI)
  })

  return <primitive object={text} />
}

/**
 * A material layered over troika's: after troika places each glyph, move,
 * scale and fade that glyph by its own progress. Uses the glyph's bounds
 * within the text block to know its order (left→right, line by line).
 */
function revealMaterial(textMaterial, uni) {
  return createDerivedMaterial(textMaterial, {
    chained: true,
    uniforms: uni,
    customRewriter({ vertexShader, fragmentShader }) {
      vertexShader = vertexShader
        .replace(
          /void troikaVertexTransform/,
          `uniform float uReveal; uniform float uExit; uniform float uSpread; uniform float uRise;
varying float vGlyphAlpha;
void troikaVertexTransform`,
        )
        .replace(/(troika_position_\w+) = position;/, (m) => `
  {
    vec2 gc = (aTroikaGlyphBounds.xy + aTroikaGlyphBounds.zw) * 0.5;
    vec4 tb = uTroikaTotalBounds;
    float nx = (gc.x - tb.x) / max(tb.z - tb.x, 1e-4);
    float ny = (tb.w - gc.y) / max(tb.w - tb.y, 1e-4);
    float order = clamp(ny * 0.45 + nx * 0.55, 0.0, 1.0);
    float h = aTroikaGlyphBounds.w - aTroikaGlyphBounds.y;
    float p = clamp(uReveal * (1.0 + uSpread) - order * uSpread, 0.0, 1.0);
    float q = clamp(uExit * (1.0 + uSpread) - order * uSpread, 0.0, 1.0);
    float ein = p >= 1.0 ? 1.0 : 1.0 - pow(2.0, -10.0 * p);   // ease-out-expo
    float eout = q <= 0.0 ? 0.0 : pow(2.0, 10.0 * q - 10.0);  // ease-in-expo
    vec2 lift = vec2(0.0, -(1.0 - ein) * uRise * h + eout * uRise * h * 1.2);
    float sc = mix(0.7, 1.0, ein) * mix(1.0, 1.15, eout);
    position.xy = gc + (position.xy - gc) * sc + lift;
    vGlyphAlpha = smoothstep(0.0, 0.6, ein) * (1.0 - smoothstep(0.2, 1.0, eout));
  }
  ${m}`)
      fragmentShader = fragmentShader.replace(/void main\(\)\s*{/, 'varying float vGlyphAlpha;\n$&')
      const i = fragmentShader.lastIndexOf('}')
      fragmentShader = fragmentShader.slice(0, i) + '  gl_FragColor.a *= vGlyphAlpha;\n' + fragmentShader.slice(i)
      return { vertexShader, fragmentShader }
    },
  })
}
