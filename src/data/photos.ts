// Our photos. To add one, save it in src/assets/photos/ with the slot's name (e.g. portada.jpg) and rebuild.
// The cover collage keeps its original colours. The album uses grayscale in CSS.
import type { ImageMetadata } from 'astro';

export type PhotoSlot = 'portada' | 'nombres' | 'regalos' | 'juntos' | 'viaje' | 'fiesta';

const files = import.meta.glob<{ default: ImageMetadata }>('../assets/photos/*.{jpg,jpeg,png,webp,avif}', { eager: true });

export function photo(slot: PhotoSlot): ImageMetadata | null {
  const hit = Object.entries(files).find(([path]) => path.split('/').pop()!.replace(/\.\w+$/, '').toLowerCase() === slot);
  return hit ? hit[1].default : null;
}
