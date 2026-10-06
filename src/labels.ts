import type { Group, HelpLevel } from './engine/bkt';

/** Group names as on Daksh's slide 10. Researchers only; students never see these. */
export const GROUP_NAME: Record<Group, string> = {
  A: 'Unrestricted AI',
  B: 'Fixed hints',
  C: 'Adaptive fading',
};

/** Help levels in the deck's own words. */
export const HELP_NAME: Record<HelpLevel, string> = {
  solution: 'Full solution',
  worked: 'Worked step',
  hint: 'Strategy hint',
  none: 'No help',
};

/** What the student is told the tutor can do right now. */
export const OFFER: Record<HelpLevel, { chip: string; empty: string }> = {
  solution: {
    chip: 'Full solutions',
    empty: 'Ask me anything about this problem. I can walk you through the whole solution.',
  },
  worked: {
    chip: 'Worked first step',
    empty: "Stuck? I can work out the first step for you and leave the rest to you.",
  },
  hint: {
    chip: 'Hints',
    empty: "Stuck? I can suggest a way in. I won't give you the answer.",
  },
  none: {
    chip: 'Off',
    empty: "No AI help on this problem. You'll still see whether each answer is right.",
  },
};
