import './blocks.css'

/*
  Photos, voice notes and videos.
  Put files in src/assets/ and import them at the top of a day file:

    import selfie from '../assets/day05-selfie.jpg'
    import voice from '../assets/day05-voice.m4a'

    <Photo src={selfie} alt="Us at the lake" caption="Remember this?" />
    <VoiceNote src={voice} label="Press play" />
    <Video src={clip} poster={thumb} />

  Keep videos short and compressed (under ~20 MB) so they load on her phone.
*/

export function Photo({ src, alt = '', caption }) {
  return (
    <figure className="media">
      <img className="media__img" src={src} alt={alt} loading="lazy" />
      {caption && <figcaption className="media__caption">{caption}</figcaption>}
    </figure>
  )
}

export function VoiceNote({ src, label = 'Press play' }) {
  return (
    <div className="voice">
      <span className="voice__label">{label}</span>
      <audio className="voice__player" src={src} controls preload="metadata" />
    </div>
  )
}

export function Video({ src, poster, caption }) {
  return (
    <figure className="media">
      <video className="media__img" src={src} poster={poster} controls playsInline preload="metadata" />
      {caption && <figcaption className="media__caption">{caption}</figcaption>}
    </figure>
  )
}
