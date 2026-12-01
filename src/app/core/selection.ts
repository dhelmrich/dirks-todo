/**
 * Pure selection state for the multi-select batch bar.
 *
 * The page keeps one of these in a signal. Keeping the transitions pure makes
 * them easy to unit test and impossible to mutate by accident: every helper
 * returns a new object and a new array.
 */
export interface SelectionState {
  active: boolean;
  ids: string[];
}

export const EMPTY_SELECTION: SelectionState = { active: false, ids: [] };

export function isSelected(state: SelectionState, id: string): boolean {
  return state.ids.includes(id);
}

/** Add or remove one task. Selecting a task always enters selection mode. */
export function toggleSelection(state: SelectionState, id: string): SelectionState {
  const ids = state.ids.includes(id) ? state.ids.filter((value) => value !== id) : [...state.ids, id];
  return { active: state.active || ids.length > 0, ids };
}

/**
 * Select every id, or clear the selection when they are all selected already.
 * Selection mode stays active either way; only the X leaves it.
 */
export function selectMany(ids: readonly string[], state: SelectionState): SelectionState {
  const allSelected = ids.length > 0 && ids.every((id) => state.ids.includes(id));
  return { active: true, ids: allSelected ? [] : [...ids] };
}

/** Leave selection mode and forget the selected ids. */
export function clearSelection(): SelectionState {
  return { active: false, ids: [] };
}
