export const PROVIDERS_PER_LEAD = 3;

export interface Candidate {
  id: number;
  name: string;
  isActive: boolean;
  remainingQuota: number;
  /** Place in the service's rotation, or null for a mandatory provider. */
  rotationOrder: number | null;
}

type RotatingCandidate = Candidate & { rotationOrder: number };

export type ProviderChoice =
  | { outcome: 'chosen'; providerIds: number[]; rotationPosition: number }
  | { outcome: 'pending'; reason: string };

/** Explains why a provider cannot take a lead, or returns null when it can. */
function findObstacle({ isActive, remainingQuota }: Candidate): string | null {
  if (!isActive) return 'is inactive';
  if (remainingQuota <= 0) return 'has used its monthly quota';
  return null;
}

/** Puts the provider that follows `position` first, wrapping around at the end. */
function continueRotation(candidates: Candidate[], position: number): RotatingCandidate[] {
  const inOrder = candidates
    .filter((candidate): candidate is RotatingCandidate => candidate.rotationOrder !== null)
    .sort((a, b) => a.rotationOrder - b.rotationOrder);
  return [
    ...inOrder.filter(({ rotationOrder }) => rotationOrder > position),
    ...inOrder.filter(({ rotationOrder }) => rotationOrder <= position),
  ];
}

const describe = (candidates: Candidate[]) =>
  candidates.map((candidate) => `${candidate.name} ${findObstacle(candidate)}`).join(', ');

/**
 * Applies a service's allocation rules: every mandatory provider, then the next available rotating
 * ones. It chooses all three providers or none, and never replaces a mandatory provider.
 */
export function chooseProviders(candidates: Candidate[], rotationPosition: number): ProviderChoice {
  const mandatory = candidates.filter(({ rotationOrder }) => rotationOrder === null);
  const blockedMandatory = mandatory.filter(findObstacle);
  if (blockedMandatory.length > 0) {
    return {
      outcome: 'pending',
      reason: `Mandatory provider unavailable: ${describe(blockedMandatory)}.`,
    };
  }

  const placesLeft = PROVIDERS_PER_LEAD - mandatory.length;
  const rotating = continueRotation(candidates, rotationPosition);
  const chosen = rotating.filter((candidate) => !findObstacle(candidate)).slice(0, placesLeft);
  if (chosen.length < placesLeft) {
    return {
      outcome: 'pending',
      reason: `Too few rotating providers available: ${describe(rotating.filter(findObstacle))}.`,
    };
  }

  return {
    outcome: 'chosen',
    providerIds: [...mandatory, ...chosen].map(({ id }) => id),
    rotationPosition: chosen.at(-1)?.rotationOrder ?? rotationPosition,
  };
}
