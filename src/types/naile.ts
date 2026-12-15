export type PageRoute = 'home' | 'gallery' | 'signature' | 'about' | 'contact' | 'gift';

export type FingerId = 'thumb' | 'index' | 'middle' | 'ring' | 'little';

export type NailShape = 'almond' | 'square' | 'oval' | 'coffin' | 'stiletto';

export type NailLength = 'short' | 'medium' | 'long' | 'extra-long';

export type NailColorId =
  | 'nude'
  | 'milky-white'
  | 'burgundy'
  | 'chocolate'
  | 'soft-pink'
  | 'black'
  | 'chrome-silver'
  | 'custom';

export type AmbianceMode = 'evening' | 'wedding' | 'beach' | 'office';

export type SkinToneId =
  | 'fair'
  | 'light'
  | 'medium'
  | 'olive'
  | 'tan'
  | 'brown'
  | 'deep-brown'
  | 'ebony';

export type NailFinish =
  | 'glossy'
  | 'matte'
  | 'chrome'
  | 'pearl'
  | 'glazed'
  | 'cat-eye'
  | 'glitter'
  | 'liquid'
  | 'holographic-chrome';

export type ArtisticDetailId =
  | 'minimal-french'
  | 'chrome-lines'
  | 'small-crystals'
  | 'abstract-patterns'
  | '3d-details';

export interface NailDesignConfig {
  shape: NailShape;
  length: NailLength;
  colorId: NailColorId;
  customColor: string;
  finish: NailFinish;
  details: ArtisticDetailId[];
}

export type PerNailConfigs = Record<FingerId, NailDesignConfig>;

export interface SavedSignatureDesign {
  id: string;
  name: string;
  createdAt: string;
  config: NailDesignConfig;
  perNailConfigs?: PerNailConfigs;
}

export type GalleryCategory =
  | 'All'
  | 'Minimal Elegance'
  | 'Sculptural Chrome'
  | 'Modern French'
  | 'Soft Romantic'
  | 'Avant-Garde'
  | 'Artistic Details';

export interface GalleryLook {
  id: string;
  plateNumber: string;
  title: string;
  category: Exclude<GalleryCategory, 'All'>;
  subtitle: string;
  description: string;
  techniqueNote: string;
  season: string;
  layoutSpan: 'tall' | 'wide' | 'square';
  imageUrl?: string;
  imageAlt: string;
  presetConfig: NailDesignConfig;
}

export interface AtelierLocation {
  id: string;
  city: string;
  district: string;
  address: string;
  hours: string;
  phone: string;
  specialty: string;
}
