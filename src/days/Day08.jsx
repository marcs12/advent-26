import HoloCard from '../components/goodies/HoloCard'
import roses from '../assets/media/photo-05.jpg'

// Tue Dec 8 — photo collectible card
export default function Day08() {
  return (
    <HoloCard
      title="New card unlocked."
      photo={roses}
      photoPosition="50% 45%"
      rarity="Mythic · 1 of 1"
      edition="Rose garden"
      type="Jo"
      name="Rose Queen"
      stats={[
        ['Style', '100'],
        ['Pose game', '∞'],
      ]}
      flavor="Patience with my photos: S-tier."
    >
      Collect them all. (There’s only one.)
    </HoloCard>
  )
}
