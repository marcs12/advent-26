import HoloCard from '../components/goodies/HoloCard'
import dinner from '../assets/media/photo-01.jpg'

// Sun Dec 6 — holographic trading card
export default function Day06() {
  return (
    <HoloCard
      title="You pulled a legendary."
      photo={dinner}
      photoPosition="50% 30%"
      rarity="Legendary · 1 of 1"
      edition="Winter ’26"
      type="Girlfriend"
      name="Jo"
      stats={[
        ['Cuteness', '99'],
        ['Hug strength', '∞'],
        ['Distance to Marc', 'shrinking'],
      ]}
      flavor="Found in Winnipeg. Cannot be traded."
    >
      Screenshot it. It’s the rarest card in the set.
    </HoloCard>
  )
}
