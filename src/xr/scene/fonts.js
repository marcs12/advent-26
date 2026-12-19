// Fonts are bundled with the site (no font requests inside the headset).
// Fraunces = latin + latin-ext + vietnamese merged (so "Hà Nội" works).
// Figtree has no Vietnamese, so it's only used for small English captions.
// Both are SIL Open Font License.
import title from '../fonts/fraunces-800.woff?url'
import serif from '../fonts/fraunces-600.woff?url'
import italic from '../fonts/fraunces-600-italic.woff?url'
import sans from '../fonts/figtree-500.woff?url'
// Lake Louise's love words: Noto Serif KR / JP (SIL OFL), cut down to just 사랑해 and 愛してる
import kr from '../fonts/noto-serif-kr-600-words.woff?url'
import jp from '../fonts/noto-serif-jp-600-words.woff?url'

export const FONTS = { title, serif, italic, sans, kr, jp }
