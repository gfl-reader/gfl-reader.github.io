import type { ChapterType } from '../../types/assets';

export type StorySection = 'reading' | ChapterType;

const CHAPTER_TYPE_LABELS: Record<ChapterType, string> = {
  main: 'Main Story',
  event: 'Minor Events',
  colab: 'Collab Events',
  upgrading: 'Neural Upgrade',
  bonding: 'Griffin Memories',
  anniversary: '6th Anniversary',
  anniversary5: '5th Anniversary',
  anniversary4: '4th Anniversary',
  anniversary3: '3rd Anniversary',
  help: 'Letters (CN)',
  skin: 'Skin Stories',
};

export default CHAPTER_TYPE_LABELS;
