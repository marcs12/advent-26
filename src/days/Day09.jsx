import Galaxy from '../components/goodies/Galaxy'

// Wed Dec 9 — a galaxy that forms a heart
export default function Day09() {
  return (
    <Galaxy
      title="A sky full of us"
      starName="Jo"
      registry={[
        ['Location', 'Between Vancouver and Winnipeg'],
        ['Brightness', 'Off the charts'],
        ['Visible', 'Every night'],
      ]}
    >
      Thousands of stars, and they all end up in the same place. The bright one in the middle is yours.
    </Galaxy>
  )
}
