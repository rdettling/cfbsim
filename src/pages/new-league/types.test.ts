import { describe, expect, it } from 'vitest';
import {
  canAccessCreationSection,
  getCreateActionLabel,
  type CreationProgress,
} from './types';

describe('new dynasty workspace progression', () => {
  it('makes replacement explicit without changing in-progress labels', () => {
    expect(getCreateActionLabel('idle', true)).toBe('Replace dynasty');
    expect(getCreateActionLabel('checking', true)).toBe('Checking setup…');
    expect(getCreateActionLabel('creating', true)).toBe('Creating dynasty…');
  });
  it('unlocks league rules after a program is selected', () => {
    expect(canAccessCreationSection('program', false)).toBe(true);
    expect(canAccessCreationSection('rules', false)).toBe(false);
    expect(canAccessCreationSection('rules', true)).toBe(true);
  });

  it.each<CreationProgress>(['idle', 'checking', 'creating'])(
    'labels the continuous create action for %s progress',
    progress => {
      const label = getCreateActionLabel(progress, false);
      expect(label).toBe(
        progress === 'checking'
          ? 'Checking setup…'
          : progress === 'creating'
            ? 'Creating dynasty…'
            : 'Create dynasty',
      );
    },
  );
});
