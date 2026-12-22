import { describe, expect, it } from 'vitest';
import { chooseProviders, type Candidate } from '@/server/allocation/choose-providers';

/** The rules of Service 1: Provider 1 is mandatory, and 2, 3 and 4 rotate. */
const service1: Candidate[] = [
  { id: 1, name: 'Provider 1', isActive: true, remainingQuota: 10, rotationOrder: null },
  { id: 2, name: 'Provider 2', isActive: true, remainingQuota: 10, rotationOrder: 1 },
  { id: 3, name: 'Provider 3', isActive: true, remainingQuota: 10, rotationOrder: 2 },
  { id: 4, name: 'Provider 4', isActive: true, remainingQuota: 10, rotationOrder: 3 },
];

const change = (id: number, changes: Partial<Candidate>) =>
  service1.map((candidate) => (candidate.id === id ? { ...candidate, ...changes } : candidate));

describe('chooseProviders', () => {
  it.each([
    { position: 0, providerIds: [1, 2, 3], next: 2 },
    { position: 2, providerIds: [1, 4, 2], next: 1 },
    { position: 1, providerIds: [1, 3, 4], next: 3 },
    { position: 3, providerIds: [1, 2, 3], next: 2 },
  ])('continues the rotation after position $position', ({ position, providerIds, next }) => {
    expect(chooseProviders(service1, position)).toEqual({
      outcome: 'chosen',
      providerIds,
      rotationPosition: next,
    });
  });

  it.each([{ isActive: false }, { remainingQuota: 0 }])(
    'skips a rotating provider with %o',
    (changes) => {
      expect(chooseProviders(change(2, changes), 0)).toEqual({
        outcome: 'chosen',
        providerIds: [1, 3, 4],
        rotationPosition: 3,
      });
    },
  );

  it('waits when the mandatory provider has no quota left', () => {
    expect(chooseProviders(change(1, { remainingQuota: 0 }), 0)).toEqual({
      outcome: 'pending',
      reason: 'Mandatory provider unavailable: Provider 1 has used its monthly quota.',
    });
  });

  it('waits when the mandatory provider is inactive', () => {
    expect(chooseProviders(change(1, { isActive: false }), 0)).toEqual({
      outcome: 'pending',
      reason: 'Mandatory provider unavailable: Provider 1 is inactive.',
    });
  });

  it('waits when too few rotating providers are available', () => {
    const candidates = change(2, { isActive: false }).map((candidate) =>
      candidate.id === 3 ? { ...candidate, remainingQuota: 0 } : candidate,
    );
    expect(chooseProviders(candidates, 0)).toEqual({
      outcome: 'pending',
      reason:
        'Too few rotating providers available: ' +
        'Provider 2 is inactive, Provider 3 has used its monthly quota.',
    });
  });
});
