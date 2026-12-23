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

/**
 * Reader-facing names for CT's route decisions. The source repeats the same
 * template wording at several strongpoints and leaves gameplay-only outcomes
 * without option lines at all; these labels say what the Commander is
 * actually choosing at that point in the story. The parenthesised name is
 * the destination/outcome shown by the stage graph.
 */
export const CONTEXTUAL_ROUTE_LABELS: Record<string, Record<string, string>> = {
  '-24-2-1.txt': {
    '-24-4-1.txt': 'Go to the helipad for repairs (Safe House)',
    '-24-3-2first.txt': 'Fight to the Sangvis command post (Nightfall)',
  },
  '-24-6-1.txt': {
    '-24-8-1.txt': 'Rescue the Griffin T-Dolls — hold out until they escape (The Last Day)',
    '-24-7-1.txt': 'Capture the command post and abandon the rescue (Farewell, Scarecrow)',
  },
  '-25-2-1.txt': {
    '-25-3-1.txt': 'Hold the supply line with 416 until reinforcements arrive (Griffin Expendables)',
    '-25-12-2first.txt': 'Fail to hold the line — the base falls before reinforcements arrive (Roaring Sun)',
  },
  '-25-4-1.txt': {
    '-25-5-1.txt': "Rescue 9A-91's echelon at Strongpoint No.2 — escort them to the helipad (Defense Outpost 3)",
    '-25-13-2first.txt': 'Seize the command post and abandon Strongpoint No.2 (Howl of Terror)',
  },
  '-25-5-1.txt': {
    '-25-7-1.txt': 'Push on to rescue Thompson at Strongpoint No.3 (Defense Outpost 4)',
    '-25-6-1.txt': 'Withdraw from Strongpoint No.3 and occupy the command post (Just Kidding)',
  },
  '-25-7-1.txt': {
    '-25-8-1.txt': "Take the risk: rescue MP40's trapped logistics team at Strongpoint No.4 (Exploratory Attack)",
    '-25-6-1.txt': 'Forgo the rescue and withdraw from Strongpoint No.4 (Just Kidding)',
  },
  '-25-11-1.txt': {
    '-25-14-2first.txt': 'Head for the radar: leave Squad 404 and join Griffin (Safe and Sound)',
    '-25-15-2first.txt': 'Head for the helipad: regroup with Squad 404 (Short-lived Peace)',
    '-25-16-2first.txt': "Stay at the command post for Griffin's special operation (Final Flight)",
  },
  '-26-2-1.txt': {
    '-26-3-1.txt': 'Launch the flare over the Red Zone — shorter route, higher radiation (Red Zone)',
    '-26-4-1.txt': 'Launch the flare over the Yellow Zone — more enemies, lower radiation (Yellow Zone)',
  },
  '-26-3-1.txt': {
    '-26-4-1.txt': 'Take AK-12’s advice — divert toward the Yellow Zone',
    '-26-15-2first.txt': "Push on through the Red Zone — Ange's infection becomes fatal (Final Order)",
  },
  '-26-4-1.txt': {
    '-26-6-1.txt': "Trace the rescue team's signal mark on foot (Mark)",
    '-26-5-1.txt': 'Give up finding the mark — head for lower-contamination ground and signal for rescue (Vengeance)',
  },
  '-26-5-1.txt': {
    '-26-7-1.txt': 'Hold the trench until the rescue party arrives (A New Hope)',
    '-26-15-2first.txt': "Fail to hold out — Ange's infection runs out of time (Final Order)",
  },
  '-26-7-1.txt': {
    '-26-8-2first.txt': 'Fight our way out — break through the encirclement (Sum of All Wraths)',
    '-26-9-1.txt': "Sneak out — slip past the military's scouts (Vile Rats)",
  },
  '-26-9-1.txt': {
    '-26-10-2first.txt': 'Everyone enters the building; AK-12 and AN-94 retreat from a friendly helipad (Luck)',
    '-26-11-1.txt': 'Only DEFY and Ange enter; establish a supply line and draw the enemies away (Bad News)',
  },
  '-26-12-1.txt': {
    '-26-13-1.txt': 'Hold out long enough for DEFY to finish rigging the IEDs (Stumbling Block)',
    '-26-18-2first.txt': 'Fail to finish the IEDs in time — abort the mission (Victor)',
  },
};

/** Contextual wording for a chosen/available route; falls back to the graph title. */
export function contextualRouteLabel(
  sourceKey: string,
  targetKey: string,
  fallback = '',
): string {
  return CONTEXTUAL_ROUTE_LABELS[sourceKey]?.[targetKey] ?? fallback;
}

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
