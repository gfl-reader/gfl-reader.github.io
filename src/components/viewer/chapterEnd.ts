import type { EventMediaLink } from '../../story/eventMedia';

export interface NextSuggestion {
  key: string;
  title: string;
  kind: 'continue' | 'chapter';
  sameChapter?: boolean;
  /** The player already picked this branch through an in-script route choice. */
  resolvedBranch?: boolean;
  /** An unread sibling branch should be read before entering the shared continuation. */
  alternativeBranch?: boolean;
  /** Every unread branch waiting at this convergence, topmost first. */
  alternativeBranches?: { key: string; title: string; label?: string }[];
  /** Heading used instead of the generic unread-branch wording. */
  alternativeLabel?: string;
  description?: string;
  /** Night Battle side chapter - optional content, shown blue. */
  nightStage?: boolean;
  /** Deep Dive Audio Files - optional side chapter, shown blue. */
  audioFiles?: boolean;
  /** Overrides the generic continue-button label (e.g. Return to Part I). */
  actionLabel?: string;
}

export interface BranchChoice {
  key: string;
  title: string;
  description?: string;
  accent?: 'primary' | 'branch';
}

/**
 * The chapter-end overlay shared by the reader and event-media pages reached
 * from a finished chapter. Event ED pages reuse the exact same card so their
 * next-unread / reading-order choices match what the chapter showed before
 * the ED started.
 */
export interface ChapterEndCardProps {
  title: string;
  chapterLabel?: string;
  subtitle?: string;
  nextStoryline?: BranchChoice;
  nextSuggestion?: NextSuggestion;
  nextUnreadChapter?: NextSuggestion;
  nextChapter?: NextSuggestion;
  nextNightStage?: NextSuggestion;
  branchChoices?: BranchChoice[];
  backToChoice?: BranchChoice;
  eventEndMedia?: EventMediaLink[];
  showNextGame?: boolean;
  navigationEnabled?: boolean;
  canOpenMap?: boolean;
  /** Timeline focus restored when Stage selection is opened from an ED card. */
  mapFocusKey?: string;
}
