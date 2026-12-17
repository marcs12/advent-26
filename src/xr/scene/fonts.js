// Fonts are bundled with the site (no font requests inside the headset).
// Fraunces = latin + latin-ext + vietnamese merged (so "Hà Nội" works).
// Figtree has no Vietnamese, so it's only used for small English captions.
// Both are SIL Open Font License.
import title from '../fonts/fraunces-800.woff?url'
import serif from '../fonts/fraunces-600.woff?url'
import italic from '../fonts/fraunces-600-italic.woff?url'
import sans from '../fonts/figtree-500.woff?url'

export const FONTS = { title, serif, italic, sans }
