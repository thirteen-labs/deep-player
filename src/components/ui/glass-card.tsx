import type { ComponentProps } from 'react';

import { SectionCard } from './section-card';

/**
 * Spec-named glass card (new-design.md §20 shared components). The glass card
 * implementation is `SectionCard`; this alias keeps the design-spec name
 * importable without a second implementation.
 */
export const GlassCard = SectionCard;

export type GlassCardProps = ComponentProps<typeof SectionCard>;
