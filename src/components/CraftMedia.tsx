import { useState } from 'react';
import {
  Amphora,
  Droplets,
  Flame,
  Hammer,
  Mountain,
  Music2,
  PackageOpen,
  Shirt,
  Sparkles,
  Trees,
  Wheat,
  Wrench,
} from 'lucide-react';
import { STUDIO_IMAGES } from '../data/seedData';
import type { CraftCategory } from '../types/catalog';

interface CraftMediaProps {
  src: string;
  alt: string;
  category: CraftCategory;
  district?: string;
  aspectClass?: string;
  roundedClass?: string;
  priority?: boolean;
}

export function getCraftPhotoFallback(
  category: CraftCategory,
  district?: string,
  imageUrl?: string,
): string {
  if (imageUrl && imageUrl.trim()) {
    return imageUrl;
  }

  const dist = (district ?? '').toLowerCase();
  if (dist.includes('varanasi')) return STUDIO_IMAGES.varanasiLoom;
  if (dist.includes('azamgarh') || dist.includes('gorakhpur')) return STUDIO_IMAGES.nizamabadClay;
  if (dist.includes('moradabad') || dist.includes('etah')) return STUDIO_IMAGES.artisanHands;
  if (dist.includes('mirzapur') || dist.includes('sant kabir')) return STUDIO_IMAGES.peacockDiya;
  if (dist.includes('lucknow')) return STUDIO_IMAGES.lucknowChikankari;
  if (dist.includes('jaipur')) return STUDIO_IMAGES.jaipurPottery;
  if (dist.includes('khurja') || dist.includes('bulandshahr')) return STUDIO_IMAGES.khurjaCeramic;
  if (dist.includes('firozabad')) return STUDIO_IMAGES.glassVase;
  if (dist.includes('saharanpur') || dist.includes('bijnor') || dist.includes('mainpuri')) {
    return STUDIO_IMAGES.woodBox;
  }
  if (dist.includes('kannauj')) return STUDIO_IMAGES.attarFlacon;

  switch (category) {
    case 'brass':
      return STUDIO_IMAGES.peacockDiya;
    case 'metal':
      return STUDIO_IMAGES.artisanHands;
    case 'glass':
      return STUDIO_IMAGES.glassVase;
    case 'wood':
      return STUDIO_IMAGES.woodBox;
    case 'perfume':
      return STUDIO_IMAGES.attarFlacon;
    case 'pottery':
      return STUDIO_IMAGES.nizamabadClay;
    case 'textile':
      return STUDIO_IMAGES.varanasiLoom;
    case 'stone':
      return STUDIO_IMAGES.hero;
    case 'food':
      return STUDIO_IMAGES.khurjaCeramic;
    case 'music':
      return STUDIO_IMAGES.hero;
    case 'leather':
      return STUDIO_IMAGES.woodBox;
    case 'craft':
    default:
      return STUDIO_IMAGES.hero;
  }
}

export function CategoryIconGlyph({
  category,
  className = 'w-6 h-6 text-[#1E2852]',
}: {
  category: CraftCategory;
  className?: string;
}) {
  switch (category) {
    case 'brass':
      return <Flame className={className} strokeWidth={1.6} aria-hidden="true" />;
    case 'metal':
      return <Wrench className={className} strokeWidth={1.6} aria-hidden="true" />;
    case 'glass':
      return <Sparkles className={className} strokeWidth={1.6} aria-hidden="true" />;
    case 'wood':
      return <Trees className={className} strokeWidth={1.6} aria-hidden="true" />;
    case 'perfume':
      return <Droplets className={className} strokeWidth={1.6} aria-hidden="true" />;
    case 'pottery':
      return <Amphora className={className} strokeWidth={1.6} aria-hidden="true" />;
    case 'textile':
      return <Shirt className={className} strokeWidth={1.6} aria-hidden="true" />;
    case 'stone':
      return <Mountain className={className} strokeWidth={1.6} aria-hidden="true" />;
    case 'food':
      return <Wheat className={className} strokeWidth={1.6} aria-hidden="true" />;
    case 'music':
      return <Music2 className={className} strokeWidth={1.6} aria-hidden="true" />;
    case 'leather':
      return <PackageOpen className={className} strokeWidth={1.6} aria-hidden="true" />;
    case 'craft':
    default:
      return <Hammer className={className} strokeWidth={1.6} aria-hidden="true" />;
  }
}

export function CraftMedia({
  src,
  alt,
  category,
  district,
  aspectClass = 'aspect-[4/3]',
  roundedClass = '',
  priority = false,
}: CraftMediaProps) {
  const fallbackSrc = getCraftPhotoFallback(category, district, '');
  const initialSrc = getCraftPhotoFallback(category, district, src);
  const [imgSrc, setImgSrc] = useState(initialSrc);

  return (
    <div className={`${aspectClass} w-full bg-[#ECE4D6] overflow-hidden ${roundedClass}`}>
      <img
        src={imgSrc}
        alt={alt}
        width={800}
        height={600}
        referrerPolicy="no-referrer"
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={priority ? 'high' : 'auto'}
        onError={() => {
          if (imgSrc !== fallbackSrc) {
            setImgSrc(fallbackSrc);
          }
        }}
        className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
      />
    </div>
  );
}
