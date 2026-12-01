import HoloCard from '../components/goodies/HoloCard'
import selfie from '../assets/media/photo-11.jpg'

// Fri Dec 11 — secret rare card
export default function Day11() {
  return (
    <HoloCard
      title="Secret rare pull!"
      photo={selfie}
      photoPosition="50% 35%"
      rarity="Secret rare"
      edition="Glow-up"
      type="Jo"
      name="Skincare Era"
      stats={[
        ['Glow', '100'],
        ['Hydration', 'Max'],
      ]}
      flavor="Do not disturb. Mask on."
    >
      Worth more than the whole set combined.
    </HoloCard>
  )
}
