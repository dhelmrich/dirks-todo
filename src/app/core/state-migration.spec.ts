import { STORE_STATE_VERSION, isLegacyState, migrateState } from './state-migration';

describe('migrateState', () => {
  it('upgrades a v1 blob with no version field', () => {
    const v1 = {
      lists: [{ id: 'l1', name: 'Shopping', emoji: '🛒', color: '#f2b45c' }],
      tasks: [
        {
          id: 't1',
          listId: 'l1',
          title: 'Oat milk',
          important: false,
          myDay: false,
          done: false,
          dueDate: '2026-11-30',
          reminderLocation: 'Corner shop',
          createdAt: '2026-11-29T10:00:00.000Z',
        },
      ],
    };

    expect(isLegacyState(v1)).toBe(true);
    const state = migrateState(v1);

    expect(state.version).toBe(STORE_STATE_VERSION);
    expect(state.lists).toHaveLength(1);
    expect(state.tasks).toHaveLength(1);
    const task = state.tasks[0];
    expect(task.title).toBe('Oat milk');
    expect(task.reminderLocation).toBe('Corner shop');
    // Legacy text must not be turned into a place silently.
    expect(task.place).toBeUndefined();
    expect(task.history).toEqual([]);
    expect(task.repeat).toBeNull();
  });

  it('keeps places and lead times from a v2 blob', () => {
    const state = migrateState({
      version: 2,
      lists: [{ id: 'l1', name: 'Errands', emoji: '📍', color: '#5fd3a8' }],
      tasks: [
        {
          id: 't1',
          listId: 'l1',
          title: 'Buy soap',
          important: true,
          myDay: false,
          done: false,
          reminderLeadMinutes: 15,
          place: {
            name: 'Drugstore',
            address: 'Main street 1',
            lat: 52.5,
            lng: 13.4,
            radiusMeters: 200,
            trigger: 'leave',
          },
          repeat: { interval: 2, unit: 'day' },
          createdAt: '2026-11-29T10:00:00.000Z',
        },
      ],
    });

    const task = state.tasks[0];
    expect(task.place).toEqual({
      name: 'Drugstore',
      address: 'Main street 1',
      lat: 52.5,
      lng: 13.4,
      radiusMeters: 200,
      trigger: 'leave',
    });
    expect(task.reminderLeadMinutes).toBe(15);
    expect(task.repeat).toEqual({ interval: 2, unit: 'day' });
  });

  it('tolerates missing arrays and broken entries', () => {
    expect(migrateState(null)).toEqual({ version: STORE_STATE_VERSION, lists: [], tasks: [] });
    expect(migrateState('nope')).toEqual({ version: STORE_STATE_VERSION, lists: [], tasks: [] });
    expect(migrateState({})).toEqual({ version: STORE_STATE_VERSION, lists: [], tasks: [] });
    expect(migrateState({ lists: 'x', tasks: 7 })).toEqual({
      version: STORE_STATE_VERSION,
      lists: [],
      tasks: [],
    });

    const state = migrateState({
      lists: [null, { id: 'ok', name: 'Keep me' }],
      tasks: [
        { id: 'no-list', title: 'Dropped' },
        { id: 't', listId: 'ok', title: 'Kept' },
      ],
    });
    expect(state.lists).toHaveLength(1);
    expect(state.lists[0]).toEqual({ id: 'ok', name: 'Keep me', emoji: '📋', color: '#5fd3a8' });
    expect(state.tasks).toHaveLength(1);
    expect(state.tasks[0].title).toBe('Kept');
    expect(state.tasks[0].notes).toBeUndefined();
    expect(state.tasks[0].reminderAt).toBeUndefined();
  });

  it('rejects invalid places and repeat rules instead of guessing', () => {
    const state = migrateState({
      lists: [{ id: 'l1', name: 'Work' }],
      tasks: [
        {
          id: 't1',
          listId: 'l1',
          title: 'Task',
          place: { name: 'Nowhere' },
          repeat: { interval: 0, unit: 'day' },
        },
      ],
    });
    expect(state.tasks[0].place).toBeUndefined();
    expect(state.tasks[0].repeat).toBeNull();
  });
});
