import {
  ArtisticDetailId,
  NailColorId,
  NailDesignConfig,
  NailFinish,
  NailLength,
  NailShape,
} from '../types/naile';

export type QuizOccasion = 'everyday' | 'office' | 'wedding' | 'party';
export type QuizMood = 'soft' | 'bold' | 'minimal' | 'glamorous';
export type QuizColorFamily = 'neutral' | 'pink' | 'dark' | 'metallic';
export type QuizLengthPref = 'short' | 'medium' | 'long';

export interface StyleQuizAnswers {
  occasion: QuizOccasion;
  mood: QuizMood;
  colorFamily: QuizColorFamily;
  lengthPref: QuizLengthPref;
}

export interface StyleQuizResult {
  lookName: string;
  config: NailDesignConfig;
}

const COLOR_BY_FAMILY: Record<
  QuizColorFamily,
  { colorId: Exclude<NailColorId, 'custom'>; hex: string }
> = {
  neutral: { colorId: 'nude', hex: '#DFC9B8' },
  pink: { colorId: 'soft-pink', hex: '#D8B7B4' },
  dark: { colorId: 'burgundy', hex: '#5E2429' },
  metallic: { colorId: 'chrome-silver', hex: '#C8C5BF' },
};

export function resolveStyleQuizResult(answers: StyleQuizAnswers): StyleQuizResult {
  const { occasion, mood, colorFamily, lengthPref } = answers;

  let { colorId, hex } = COLOR_BY_FAMILY[colorFamily];
  if (colorFamily === 'neutral' && occasion === 'wedding') {
    colorId = 'milky-white';
    hex = '#F3EFE9';
  } else if (colorFamily === 'dark' && mood === 'minimal' && occasion !== 'party') {
    colorId = 'chocolate';
    hex = '#3D2A26';
  } else if (colorFamily === 'dark' && mood === 'bold' && occasion === 'party') {
    colorId = 'black';
    hex = '#1E1A19';
  }

  let shape: NailShape = 'almond';
  if (mood === 'minimal' && lengthPref === 'short') shape = 'oval';
  else if (mood === 'minimal') shape = 'square';
  else if (mood === 'soft') shape = occasion === 'wedding' ? 'oval' : 'almond';
  else if (mood === 'bold') shape = lengthPref === 'long' ? 'stiletto' : 'coffin';
  else if (mood === 'glamorous') shape = lengthPref === 'short' ? 'almond' : 'coffin';

  const length: NailLength = lengthPref;

  let finish: NailFinish = 'glossy';
  if (colorFamily === 'metallic') {
    finish = mood === 'glamorous' || occasion === 'party' ? 'holographic-chrome' : 'chrome';
  } else if (mood === 'soft') {
    finish = occasion === 'wedding' ? 'pearl' : 'glazed';
  } else if (mood === 'minimal') {
    finish = occasion === 'office' ? 'glossy' : 'matte';
  } else if (mood === 'bold') {
    finish = occasion === 'party' ? 'liquid' : 'glossy';
  } else if (mood === 'glamorous') {
    finish = occasion === 'party' ? 'glitter' : 'cat-eye';
  }

  const details: ArtisticDetailId[] = [];
  if (occasion === 'wedding' && mood !== 'bold') {
    details.push('minimal-french');
    if (mood === 'glamorous') details.push('small-crystals');
  } else if (mood === 'minimal') {
    if (occasion === 'office' || occasion === 'everyday') {
      if (colorFamily === 'neutral' || colorFamily === 'pink') {
        details.push('minimal-french');
      }
    }
  } else if (mood === 'glamorous') {
    details.push('small-crystals');
    if (occasion === 'party') details.push('chrome-lines');
  } else if (mood === 'bold') {
    details.push(colorFamily === 'metallic' ? '3d-details' : 'abstract-patterns');
  } else if (mood === 'soft' && occasion !== 'office') {
    details.push('chrome-lines');
  }

  const occasionName: Record<QuizOccasion, string> = {
    everyday: 'Atelier',
    office: 'Tailored',
    wedding: 'Bridal',
    party: 'Nocturne',
  };

  const colorName: Record<QuizColorFamily, string> = {
    neutral: occasion === 'wedding' ? 'Porcelain' : 'Cashmere',
    pink: 'Rosewater',
    dark: colorId === 'chocolate' ? 'Espresso' : colorId === 'black' ? 'Obsidian' : 'Bordeaux',
    metallic: 'Pewter',
  };

  const moodName: Record<QuizMood, string> = {
    soft: 'Silk',
    bold: 'Sculpt',
    minimal: 'Line',
    glamorous: 'Crystal',
  };

  const lookName = `${occasionName[occasion]} ${colorName[colorFamily]} ${moodName[mood]}`;

  return {
    lookName,
    config: {
      shape,
      length,
      colorId,
      customColor: hex,
      finish,
      details,
    },
  };
}
