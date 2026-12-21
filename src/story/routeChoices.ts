/**
 * Explicit mapping between in-script route choices and the stage graph.
 *
 * Story markdown options only assign a Lua variable inside the current file;
 * the reader needs to know which graph branch an option represents so the
 * timeline can follow the chosen route and so dead-end choices do not lock the
 * reader out of going back to the split.
 */
export interface RouteChoiceRule {
  /** Case-insensitive substring of the visible option text. */
  match: string;
  /** First file of the story to continue with, if the option picks a branch. */
  targetKey?: string;
  /** The option's branch is self-contained in this file (an inline dead end). */
  inlineDeadEnd?: boolean;
}

export interface RouteChoiceDecision {
  sourceKey: string;
  optionText: string;
  targetKey?: string;
  inlineDeadEnd?: boolean;
}

export const ROUTE_CHOICES: Record<string, RouteChoiceRule[]> = {
  // Waste: helipad repairs -> Safe House (right path), command post -> Nightfall (the lie ending).
  '-24-2-1.txt': [
    { match: 'helipad for repairs', targetKey: '-24-4-1.txt' },
    { match: 'sangvis command post', targetKey: '-24-3-2first.txt' },
  ],
  // Reserve Outpost: rescue the T-Dolls -> The Last Day (right path),
  // capture the command post -> Farewell, Scarecrow -> Bloodless Battlefield (the lie ending).
  '-24-6-1.txt': [
    { match: 'rescue the griffin t dolls', targetKey: '-24-8-1.txt' },
    { match: 'capture the enemy command post', targetKey: '-24-7-1.txt' },
  ],
  // Defense Outpost 2: mount a rescue -> Defense Outpost 3 (right path),
  // occupy the command post -> Howl of Terror (the lie ending).
  '-25-4-1.txt': [
    { match: 'mount a rescue', targetKey: '-25-5-1.txt' },
    { match: 'occupy the enemy command post', targetKey: '-25-13-2first.txt' },
  ],
  // Defense Outpost 3: mount a rescue -> Defense Outpost 4 (right path),
  // occupy the command post -> Just Kidding (forgoes the rescue and rejoins later).
  '-25-5-1.txt': [
    { match: 'mount a rescue', targetKey: '-25-7-1.txt' },
    { match: 'occupy the enemy command post', targetKey: '-25-6-1.txt' },
  ],
  // Defense Outpost 4: take the risk -> Exploratory Attack (right path),
  // forgo the rescue -> Just Kidding (rejoins later).
  '-25-7-1.txt': [
    { match: 'take the risk', targetKey: '-25-8-1.txt' },
    { match: 'forgo the rescue', targetKey: '-25-6-1.txt' },
  ],
  // Black Doll: radar -> Safe and Sound, helipad -> Short-lived Peace (lie endings),
  // command post -> Final Flight (right path to the next storyline).
  '-25-11-1.txt': [
    { match: 'radar', targetKey: '-25-14-2first.txt' },
    { match: 'helipad', targetKey: '-25-15-2first.txt' },
    { match: 'command post', targetKey: '-25-16-2first.txt' },
  ],
  // Signal Flare: Red Zone (rejoins via Yellow Zone) or Yellow Zone.
  '-26-2-1.txt': [
    { match: 'red zone', targetKey: '-26-3-1.txt' },
    { match: 'yellow zone', targetKey: '-26-4-1.txt' },
  ],
  // Vile Rats: everyone enters -> Luck (dead end), only DEFY/Ange -> Bad News.
  '-26-9-1.txt': [
    { match: 'everyone enters', targetKey: '-26-10-2first.txt' },
    { match: 'only defy', targetKey: '-26-11-1.txt' },
  ],
};

export function normalizeChoiceText(text: string): string {
  return text
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function resolveRouteChoice(
  sourceKey: string,
  optionText: string,
): RouteChoiceDecision | undefined {
  const rules = ROUTE_CHOICES[sourceKey];
  if (!rules) {
    return undefined;
  }
  const normalized = normalizeChoiceText(optionText);
  if (normalized === '') {
    return undefined;
  }
  const rule = rules.find((candidate) => normalized.includes(candidate.match));
  if (!rule) {
    return undefined;
  }
  return {
    sourceKey,
    optionText: normalized,
    targetKey: rule.targetKey,
    inlineDeadEnd: rule.inlineDeadEnd,
  };
}

/** Whether this file contains any mapped route choice at all. */
export function hasMappedRouteChoice(sourceKey: string): boolean {
  return (ROUTE_CHOICES[sourceKey]?.length ?? 0) > 0;
}
