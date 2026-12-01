import { EMPTY_SELECTION, clearSelection, isSelected, selectMany, toggleSelection } from './selection';

describe('selection state', () => {
  it('starts inactive and empty', () => {
    expect(EMPTY_SELECTION).toEqual({ active: false, ids: [] });
    expect(isSelected(EMPTY_SELECTION, 'a')).toBe(false);
  });

  it('enters selection mode when a task is toggled in', () => {
    const state = toggleSelection(EMPTY_SELECTION, 'a');
    expect(state).toEqual({ active: true, ids: ['a'] });
    expect(isSelected(state, 'a')).toBe(true);
  });

  it('adds and removes ids without mutating the previous state', () => {
    const first = toggleSelection(EMPTY_SELECTION, 'a');
    const second = toggleSelection(first, 'b');
    const third = toggleSelection(second, 'a');

    expect(first.ids).toEqual(['a']);
    expect(second.ids).toEqual(['a', 'b']);
    expect(third.ids).toEqual(['b']);
    expect(third.active).toBe(true);
  });

  it('stays in selection mode when the last task is removed', () => {
    const state = toggleSelection(toggleSelection(EMPTY_SELECTION, 'a'), 'a');
    expect(state).toEqual({ active: true, ids: [] });
  });

  it('selects all ids and clears them on a second press', () => {
    const selected = selectMany(['a', 'b', 'c'], EMPTY_SELECTION);
    expect(selected).toEqual({ active: true, ids: ['a', 'b', 'c'] });

    const cleared = selectMany(['a', 'b', 'c'], selected);
    expect(cleared).toEqual({ active: true, ids: [] });
  });

  it('does not treat an empty list as fully selected', () => {
    expect(selectMany([], EMPTY_SELECTION)).toEqual({ active: true, ids: [] });
  });

  it('clears selection mode without mutating the previous state', () => {
    const state = toggleSelection(EMPTY_SELECTION, 'a');
    expect(clearSelection()).toEqual({ active: false, ids: [] });
    expect(state).toEqual({ active: true, ids: ['a'] });
  });
});
