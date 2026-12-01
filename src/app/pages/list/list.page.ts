import { Component, computed, inject, signal } from '@angular/core';
import type { OnDestroy } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  ActionSheetController,
  AlertController,
  IonButton,
  IonButtons,
  IonContent,
  IonDatetime,
  IonFooter,
  IonHeader,
  IonIcon,
  IonModal,
  IonSelect,
  IonSelectOption,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  arrowBack,
  calendarOutline,
  checkmark,
  checkmarkCircle,
  chevronDown,
  close,
  ellipseOutline,
  ellipsisVertical,
  folderOutline,
  layersOutline,
  locationOutline,
  notificationsOutline,
  pencil,
  repeat,
  send,
  starOutline,
  sunnyOutline,
  timeOutline,
  trashOutline,
} from 'ionicons/icons';
import { map } from 'rxjs';

import { LocationPickerComponent } from '../../components/location-picker/location-picker.component';
import { TaskDetailComponent } from '../../components/task-detail/task-detail.component';
import { TaskOrbitComponent, type OrbitAction } from '../../components/task-orbit/task-orbit.component';
import { TaskRowComponent } from '../../components/task-row/task-row.component';
import { TimeClockComponent } from '../../components/time-clock/time-clock.component';
import {
  addDays,
  formatDueDate,
  formatShortDate,
  formatTime,
  shortWeekday,
  toISODate,
  todayISO,
  weekdayOf,
} from '../../core/date.util';
import { FeedbackService } from '../../core/feedback.service';
import {
  SMART_LISTS,
  type Place,
  type RepeatRule,
  type RepeatUnit,
  type SmartList,
  type Task,
  type TaskList,
} from '../../core/models';
import { ReminderService } from '../../core/reminder.service';
import {
  EMPTY_SELECTION,
  clearSelection,
  isSelected as selectionIncludes,
  selectMany,
  toggleSelection,
  type SelectionState,
} from '../../core/selection';
import { TaskStore, type CompletedEntry } from '../../core/task-store.service';
import { accentText } from '../../core/theme.util';

type Unit = RepeatUnit;

/** A tab page that reuses the list surface without a list id. */
type BoardView = 'today' | 'planned';

/** One date section in the Planned tab. */
interface TaskGroup {
  key: string;
  label?: string;
  tasks: Task[];
}

const WEEKDAYS = [
  { value: 1, short: 'Mo' },
  { value: 2, short: 'Tu' },
  { value: 3, short: 'We' },
  { value: 4, short: 'Th' },
  { value: 5, short: 'Fr' },
  { value: 6, short: 'Sa' },
  { value: 0, short: 'Su' },
];

@Component({
  selector: 'app-list',
  templateUrl: './list.page.html',
  styleUrls: ['./list.page.scss'],
  /*
   * Only the routed list (`/list/:id`) is its own frame; inside the tab shell
   * the shell host already owns the display margins.
   */
  host: { '[class.standalone]': 'standalone()' },
  imports: [
    FormsModule,
    RouterLink,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonButton,
    IonContent,
    IonIcon,
    IonFooter,
    IonModal,
    IonDatetime,
    IonSelect,
    IonSelectOption,
    TimeClockComponent,
    TaskOrbitComponent,
    TaskRowComponent,
    TaskDetailComponent,
    LocationPickerComponent,
  ],
})
export class ListPage implements OnDestroy {
  private readonly store = inject(TaskStore);
  private readonly reminder = inject(ReminderService);
  private readonly feedback = inject(FeedbackService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly sheets = inject(ActionSheetController);
  private readonly alerts = inject(AlertController);

  private readonly listId = toSignal(this.route.paramMap.pipe(map((params) => params.get('listId') ?? '')), {
    initialValue: this.route.snapshot.paramMap.get('listId') ?? '',
  });

  /**
   * Static route data selects the tab board (Today or Planned). Copying it
   * into a plain field is enough because each route creates its own component
   * instance inside its own tab outlet.
   */
  readonly view = this.route.snapshot.data['view'] as BoardView | undefined;
  readonly isToday = computed(() => this.view === 'today');
  readonly isPlanned = computed(() => this.view === 'planned');
  readonly isTabView = computed(() => this.isToday() || this.isPlanned());
  /** True off the tab shell, where this page draws its own margin frame. */
  readonly standalone = computed(() => !this.isTabView());

  readonly list = computed<TaskList | undefined>(() => this.store.listById(this.listId()));
  readonly smart = computed<SmartList | undefined>(() => SMART_LISTS.find((entry) => entry.id === this.listId()));
  readonly isSmart = computed(() => !!this.smart());

  readonly title = computed(() => {
    if (this.isToday()) {
      return 'Today';
    }
    if (this.isPlanned()) {
      return 'Planned';
    }
    return this.list()?.name ?? this.smart()?.name ?? 'List';
  });
  readonly emoji = computed(() => (this.isTabView() ? '' : (this.list()?.emoji ?? '')));
  readonly accent = computed(() => {
    if (this.isToday()) {
      return '#5fd3a8';
    }
    if (this.isPlanned()) {
      return '#7fb7e8';
    }
    return this.list()?.color ?? this.smart()?.color ?? '#5fd3a8';
  });
  /** The accent as readable text; the fill above still paints rings and bars. */
  readonly accentTextColor = computed(() => accentText(this.accent()));
  readonly icon = computed(() => this.smart()?.icon ?? '');

  readonly tasks = computed<Task[]>(() => {
    if (this.isToday()) {
      return this.store.todayTasks();
    }
    if (this.isPlanned()) {
      return this.store.plannedTasks();
    }
    const smart = this.smart();
    return smart ? this.store.smartTasks(smart.id) : this.store.openTasks(this.listId());
  });

  /** Planned splits rows into date sections; the other boards use one group. */
  readonly groups = computed<TaskGroup[]>(() => {
    const tasks = this.tasks();
    if (!this.isPlanned()) {
      return [{ key: 'all', tasks }];
    }
    const byDate = new Map<string, Task[]>();
    for (const task of tasks) {
      if (!task.dueDate) {
        continue;
      }
      const bucket = byDate.get(task.dueDate);
      if (bucket) {
        bucket.push(task);
      } else {
        byDate.set(task.dueDate, [task]);
      }
    }
    return [...byDate.entries()].map(([dueDate, entries]) => ({
      key: dueDate,
      label: formatDueDate(dueDate),
      tasks: entries,
    }));
  });

  readonly completed = computed<CompletedEntry[]>(() => {
    if (this.isToday()) {
      return this.store.completedToday();
    }
    return this.list() ? this.store.completedEntries(this.listId()) : [];
  });
  readonly showCompleted = computed(() => !!this.list() || this.isToday());
  readonly showOrigin = computed(() => this.isSmart() || this.isTabView());

  readonly completedOpen = signal(false);
  readonly newTitle = signal('');

  // --- selection ---------------------------------------------------------
  readonly selection = signal<SelectionState>(EMPTY_SELECTION);
  readonly selectedCount = computed(() => this.selection().ids.length);
  readonly allSelected = computed(() => {
    const tasks = this.tasks();
    return tasks.length > 0 && tasks.every((task) => this.selection().ids.includes(task.id));
  });

  // --- header ------------------------------------------------------------
  readonly overdueCount = computed(() => this.tasks().filter((task) => this.isOverdue(task)).length);
  readonly headerKicker = computed(() => {
    if (this.isToday()) {
      return `Today · ${formatShortDate(todayISO())}`;
    }
    if (this.isPlanned()) {
      return `Planned · ${this.tasks().length} scheduled`;
    }
    return this.isSmart() ? 'Smart list' : 'List';
  });
  readonly headerSubtitle = computed(() => {
    const overdue = this.overdueCount();
    if (this.isPlanned()) {
      return overdue ? `Grouped by due date · ${overdue} overdue` : 'Grouped by due date';
    }
    const open = `${this.tasks().length} open`;
    return overdue ? `${open} · ${overdue} overdue` : open;
  });
  readonly emptyMessage = computed(() => {
    if (this.isToday()) {
      return 'Nothing for today. Add a task below or put one in My Day.';
    }
    if (this.isPlanned()) {
      return 'Nothing planned. Give a task a due date and it appears here.';
    }
    return this.isSmart() ? 'Nothing here yet.' : 'No open tasks. Enjoy the calm.';
  });
  readonly canCompose = computed(() => !this.isPlanned() && !this.isSmart() && !this.selection().active);

  // --- orbit -------------------------------------------------------------
  readonly orbitId = signal<string | null>(null);
  readonly orbitTask = computed(() => {
    const id = this.orbitId();
    return id ? this.store.getTask(id) : undefined;
  });

  // --- detail editor -----------------------------------------------------
  readonly detailId = signal<string | null>(null);
  readonly detailTask = computed(() => {
    const id = this.detailId();
    return id ? this.store.getTask(id) : undefined;
  });

  // --- place picker ------------------------------------------------------
  readonly placeOpen = signal(false);
  readonly placeId = signal<string | null>(null);
  readonly placeTask = computed(() => {
    const id = this.placeId();
    return id ? this.store.getTask(id) : undefined;
  });

  /**
   * One "Done · next <date>" chip per recurring task, right after completing
   * an occurrence. Cleared when the row is left or another completion happens.
   */
  readonly completionNotes = signal<Record<string, string>>({});

  /**
   * One pending clear for all completion chips: every completion restarts the
   * same ~5 second window, so a second check never cancels the first chip.
   */
  private noteTimer: ReturnType<typeof setTimeout> | null = null;

  // --- pickers -----------------------------------------------------------
  private readonly pickerTaskId = signal<string | null>(null);
  private batchDueIds: string[] | null = null;

  readonly dateOpen = signal(false);
  readonly dateValue = signal(todayISO());

  readonly timeOpen = signal(false);
  readonly timeValue = signal('09:00');

  readonly reminderOpen = signal(false);
  readonly reminderDate = signal(todayISO());
  readonly reminderTime = signal('09:00');

  readonly repeatOpen = signal(false);
  readonly repeatInterval = signal(1);
  readonly repeatUnit = signal<Unit>('day');
  readonly repeatDays = signal<number[]>([]);
  private repeatTaskId: string | null = null;

  readonly weekdays = WEEKDAYS;

  constructor() {
    addIcons({
      arrowBack,
      calendarOutline,
      checkmark,
      checkmarkCircle,
      chevronDown,
      close,
      ellipseOutline,
      ellipsisVertical,
      folderOutline,
      layersOutline,
      locationOutline,
      notificationsOutline,
      pencil,
      repeat,
      send,
      starOutline,
      sunnyOutline,
      timeOutline,
      trashOutline,
    });
  }

  ngOnDestroy(): void {
    if (this.noteTimer) {
      clearTimeout(this.noteTimer);
      this.noteTimer = null;
    }
  }

  listOf(task: Task): TaskList | undefined {
    return this.store.listById(task.listId);
  }

  completedLabel(entry: CompletedEntry): string {
    const parts = [
      entry.dueDate ? formatDueDate(entry.dueDate) : '',
      entry.dueTime ? formatTime(entry.dueTime) : '',
    ].filter(Boolean);
    return parts.join(' · ');
  }

  isOverdue(task: Task): boolean {
    return !!task.dueDate && task.dueDate < todayISO();
  }

  addTask(): void {
    // Today has no list of its own: new tasks land in the first list and are
    // added to My Day, with the origin list shown on the row.
    const listId = this.isToday() ? this.store.lists()[0]?.id : this.listId();
    if (!listId) {
      return;
    }
    const task = this.store.addTask(listId, this.newTitle(), this.isToday() ? { myDay: true } : {});
    if (task) {
      void this.reminder.sync(task);
    }
    this.newTitle.set('');
  }

  /** Row check: plays feedback, and for recurring tasks shows the next occurrence. */
  onRowComplete(task: Task): void {
    void this.feedback.complete();
    const updated = this.store.toggleDone(task.id);
    if (updated) {
      void this.reminder.sync(updated);
      if (updated.repeat && !updated.done) {
        this.completionNotes.update((notes) => ({
          ...notes,
          [task.id]: `Done · next ${formatDueDate(updated.dueDate ?? todayISO())}`,
        }));
        this.scheduleNoteClear();
      }
    }
    if (this.selection().active) {
      this.toggleSelect(task.id);
    }
  }

  /** "Done · next …" note for a row that just completed an occurrence. */
  completionNoteFor(id: string): string | undefined {
    return this.completionNotes()[id];
  }

  /**
   * The chips are transient: on fire every chip clears together, and a new
   * completion simply restarts the window instead of cancelling the clear.
   */
  private scheduleNoteClear(): void {
    if (this.noteTimer) {
      clearTimeout(this.noteTimer);
    }
    this.noteTimer = setTimeout(() => {
      this.noteTimer = null;
      this.completionNotes.set({});
    }, 5000);
  }

  onRowSelect(task: Task): void {
    void this.feedback.select();
    this.toggleSelect(task.id);
  }

  openDetail(task: Task): void {
    if (this.selection().active) {
      this.toggleSelect(task.id);
      return;
    }
    this.detailId.set(task.id);
  }

  closeDetail(): void {
    this.detailId.set(null);
  }

  async onDetailAction(action: 'schedule' | 'remind' | 'repeat' | 'place' | 'orbit', task: Task): Promise<void> {
    this.closeDetail();
    switch (action) {
      case 'schedule':
        await this.chooseDue(task.id);
        break;
      case 'remind':
        await this.chooseReminder(task.id);
        break;
      case 'repeat':
        await this.chooseRepeat(task.id);
        break;
      case 'place':
        this.openPlacePicker(task);
        break;
      case 'orbit':
        this.openOrbit(task);
        break;
    }
  }

  openPlacePicker(task: Task): void {
    this.placeId.set(task.id);
    this.placeOpen.set(true);
  }

  onPlaceSave(place: Place): void {
    const task = this.placeTask();
    if (task) {
      this.updateTask(task.id, { place, reminderLocation: place.name });
      void this.feedback.success();
    }
    this.onPlaceDismiss();
  }

  onPlaceRemove(): void {
    const task = this.placeTask();
    if (task) {
      this.updateTask(task.id, { place: undefined, reminderLocation: undefined });
    }
    this.onPlaceDismiss();
  }

  onPlaceDismiss(): void {
    this.placeOpen.set(false);
    this.placeId.set(null);
  }

  onDetailSave(patch: Partial<Task>): void {
    const task = this.detailTask();
    if (task) {
      this.updateTask(task.id, patch);
    }
  }

  /** Mirrors the orbit check: recurring tasks stay open to show the next occurrence. */
  onDetailComplete(): void {
    const task = this.detailTask();
    if (task) {
      this.onRowComplete(task);
      if (!task.repeat) {
        this.closeDetail();
      }
    }
  }

  async onDetailDelete(task: Task): Promise<void> {
    await this.confirmDeleteTask(task.id);
    this.closeDetail();
  }

  restore(entry: CompletedEntry): void {
    this.store.restoreCompleted(entry.task.id, entry.completedAt);
  }

  // --- selection ---------------------------------------------------------

  selected(id: string): boolean {
    return selectionIncludes(this.selection(), id);
  }

  toggleSelect(id: string): void {
    this.selection.update((state) => toggleSelection(state, id));
  }

  toggleSelectAll(): void {
    this.selection.update((state) =>
      selectMany(
        this.tasks().map((task) => task.id),
        state,
      ),
    );
  }

  exitSelection(): void {
    this.selection.set(clearSelection());
  }

  batchComplete(): void {
    for (const id of this.selection().ids) {
      const updated = this.store.toggleDone(id);
      if (updated) {
        void this.reminder.sync(updated);
      }
    }
    this.exitSelection();
  }

  async batchSchedule(): Promise<void> {
    const ids = [...this.selection().ids];
    if (!ids.length) {
      return;
    }
    const today = todayISO();
    const sheet = await this.sheets.create({
      header: `${ids.length} selected`,
      subHeader: 'Schedule',
      buttons: [
        { text: 'No due date', handler: () => this.setBatchDue(ids) },
        { text: `Today (${shortWeekday(today)})`, handler: () => this.setBatchDue(ids, today) },
        {
          text: `Tomorrow (${shortWeekday(addDays(today, 1))})`,
          handler: () => this.setBatchDue(ids, addDays(today, 1)),
        },
        {
          text: `Next week (${shortWeekday(addDays(today, 7))})`,
          handler: () => this.setBatchDue(ids, addDays(today, 7)),
        },
        {
          text: 'Pick a date…',
          handler: () => {
            this.batchDueIds = ids;
            this.dateValue.set(today);
            this.dateOpen.set(true);
          },
        },
        { text: 'Cancel', role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  async batchMove(): Promise<void> {
    const ids = [...this.selection().ids];
    if (!ids.length) {
      return;
    }
    await this.chooseListFor(ids);
  }

  async batchDelete(): Promise<void> {
    const ids = [...this.selection().ids];
    if (!ids.length) {
      return;
    }
    const alert = await this.alerts.create({
      header: ids.length === 1 ? 'Delete 1 task?' : `Delete ${ids.length} tasks?`,
      message: 'This cannot be undone.',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Delete',
          role: 'destructive',
          handler: () => {
            for (const id of ids) {
              void this.reminder.cancel(id);
              this.store.deleteTask(id);
            }
            this.exitSelection();
          },
        },
      ],
    });
    await alert.present();
  }

  private setBatchDue(ids: string[], dueDate?: string): void {
    for (const id of ids) {
      this.updateTask(id, dueDate ? { dueDate } : { dueDate: undefined, dueTime: undefined });
    }
    this.exitSelection();
  }

  // --- orbit -------------------------------------------------------------

  openOrbit(task: Task): void {
    if (this.selection().active) {
      this.exitSelection();
    }
    this.orbitId.set(task.id);
  }

  closeOrbit(): void {
    this.orbitId.set(null);
    this.pickerTaskId.set(null);
  }

  async onOrbitAction(action: OrbitAction): Promise<void> {
    const task = this.orbitTask();
    if (!task) {
      return;
    }
    switch (action) {
      case 'schedule':
        await this.chooseDue(task.id);
        break;
      case 'remind':
        await this.chooseReminder(task.id);
        break;
      case 'place':
        this.openPlacePicker(task);
        break;
      case 'repeat':
        await this.chooseRepeat(task.id);
        break;
      case 'delete':
        await this.confirmDeleteTask(task.id);
        break;
      case 'move':
        await this.chooseListFor([task.id], task.listId);
        break;
      case 'priority':
        await this.choosePriority(task);
        break;
      case 'notes':
        await this.editNotes(task);
        break;
      case 'complete':
        this.completeFromOrbit(task);
        break;
      case 'rename':
        await this.renameTask(task);
        break;
    }
  }

  private completeFromOrbit(task: Task): void {
    const updated = this.store.toggleDone(task.id);
    if (updated) {
      void this.reminder.sync(updated);
    }
    if (!task.repeat) {
      this.closeOrbit();
    }
  }

  private async choosePriority(task: Task): Promise<void> {
    const sheet = await this.sheets.create({
      header: 'Priority',
      buttons: [
        {
          text: task.important ? 'Remove from Important' : 'Mark as Important',
          handler: () => this.updateTask(task.id, { important: !task.important }),
        },
        {
          text: task.myDay ? 'Remove from My Day' : 'Add to My Day',
          handler: () => this.updateTask(task.id, { myDay: !task.myDay }),
        },
        { text: 'Cancel', role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  private async editNotes(task: Task): Promise<void> {
    const alert = await this.alerts.create({
      header: 'Notes',
      inputs: [
        {
          name: 'notes',
          type: 'textarea',
          value: task.notes ?? '',
          placeholder: 'Add context, links or a checklist',
        },
      ],
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Save',
          handler: (data) => this.updateTask(task.id, { notes: data.notes?.trim() || undefined }),
        },
      ],
    });
    await alert.present();
  }

  private async renameTask(task: Task): Promise<void> {
    const alert = await this.alerts.create({
      header: 'Rename task',
      inputs: [{ name: 'title', value: task.title, placeholder: 'Task' }],
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Save',
          handler: (data) => {
            const title = data.title?.trim();
            if (title) {
              this.updateTask(task.id, { title });
            }
          },
        },
      ],
    });
    await alert.present();
  }

  private async confirmDeleteTask(id: string): Promise<void> {
    const task = this.store.getTask(id);
    if (!task) {
      return;
    }
    const alert = await this.alerts.create({
      header: 'Delete task?',
      message: `“${task.title}” will be removed from the list.`,
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Delete',
          role: 'destructive',
          handler: () => {
            void this.reminder.cancel(id);
            this.store.deleteTask(id);
            this.closeOrbit();
          },
        },
      ],
    });
    await alert.present();
  }

  private async chooseListFor(ids: string[], currentListId?: string): Promise<void> {
    const lists = this.store.lists().filter((list) => list.id !== currentListId);
    if (!lists.length) {
      const alert = await this.alerts.create({
        header: 'No other lists',
        message: 'Create another list before moving this task.',
        buttons: ['OK'],
      });
      await alert.present();
      return;
    }
    const sheet = await this.sheets.create({
      header: ids.length === 1 ? 'Move task' : `Move ${ids.length} tasks`,
      buttons: [
        ...lists.map((list) => ({
          text: `${list.emoji} ${list.name}`,
          handler: () => {
            for (const id of ids) {
              this.store.updateTask(id, { listId: list.id });
            }
            this.exitSelection();
            this.closeOrbit();
          },
        })),
        { text: 'Cancel', role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  // --- schedule, reminder and repeat pickers -----------------------------

  private async chooseDue(id: string): Promise<void> {
    this.pickerTaskId.set(id);
    const task = this.store.getTask(id);
    if (!task) {
      return;
    }
    const today = todayISO();
    const sheet = await this.sheets.create({
      header: 'Schedule',
      subHeader: task.title,
      buttons: [
        {
          text: 'No due date',
          handler: () => this.updateTask(id, { dueDate: undefined, dueTime: undefined }),
        },
        { text: `Today (${shortWeekday(today)})`, handler: () => this.updateTask(id, { dueDate: today }) },
        {
          text: `Tomorrow (${shortWeekday(addDays(today, 1))})`,
          handler: () => this.updateTask(id, { dueDate: addDays(today, 1) }),
        },
        {
          text: `Next week (${shortWeekday(addDays(today, 7))})`,
          handler: () => this.updateTask(id, { dueDate: addDays(today, 7) }),
        },
        {
          text: 'Pick a date…',
          handler: () => {
            this.dateValue.set(task.dueDate ?? today);
            this.dateOpen.set(true);
          },
        },
        {
          text: 'Set a time…',
          handler: () => {
            this.timeValue.set(task.dueTime ?? '09:00');
            this.timeOpen.set(true);
          },
        },
        { text: 'Cancel', role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  private async chooseReminder(id: string): Promise<void> {
    this.pickerTaskId.set(id);
    const task = this.store.getTask(id);
    if (!task) {
      return;
    }
    const today = todayISO();
    const tomorrow = addDays(today, 1);
    const nextWeek = addDays(today, 7);
    const sheet = await this.sheets.create({
      header: 'Remind me',
      subHeader: task.title,
      buttons: [
        { text: 'Remove reminder', handler: () => this.updateTask(id, { reminderAt: undefined }) },
        { text: 'Later today', handler: () => this.updateTask(id, { reminderAt: laterToday() }) },
        {
          text: `Tomorrow (${shortWeekday(tomorrow)}) 09:00`,
          handler: () => this.updateTask(id, { reminderAt: atTime(tomorrow, '09:00') }),
        },
        {
          text: `Next week (${shortWeekday(nextWeek)}) 09:00`,
          handler: () => this.updateTask(id, { reminderAt: atTime(nextWeek, '09:00') }),
        },
        {
          text: 'Pick a date & time…',
          handler: () => {
            const existing = task.reminderAt;
            if (existing) {
              const date = new Date(existing);
              this.reminderDate.set(toISODate(date));
              this.reminderTime.set(
                `${`${date.getHours()}`.padStart(2, '0')}:${`${date.getMinutes()}`.padStart(2, '0')}`,
              );
            } else {
              this.reminderDate.set(task.dueDate ?? today);
              this.reminderTime.set(task.dueTime ?? '09:00');
            }
            this.reminderOpen.set(true);
          },
        },
        { text: 'Cancel', role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  private async chooseRepeat(id: string): Promise<void> {
    this.pickerTaskId.set(id);
    const task = this.store.getTask(id);
    if (!task) {
      return;
    }
    const base = task.dueDate ?? todayISO();
    const sheet = await this.sheets.create({
      header: 'Repeat',
      subHeader: task.title,
      buttons: [
        { text: 'No repeat', handler: () => this.updateTask(id, { repeat: null }) },
        { text: 'Daily', handler: () => this.updateTask(id, { repeat: { interval: 1, unit: 'day' } }) },
        {
          text: 'Weekdays',
          handler: () => this.updateTask(id, { repeat: { interval: 1, unit: 'week', weekdays: [1, 2, 3, 4, 5] } }),
        },
        {
          text: 'Weekly',
          handler: () => this.updateTask(id, { repeat: { interval: 1, unit: 'week', weekdays: [weekdayOf(base)] } }),
        },
        { text: 'Monthly', handler: () => this.updateTask(id, { repeat: { interval: 1, unit: 'month' } }) },
        { text: 'Yearly', handler: () => this.updateTask(id, { repeat: { interval: 1, unit: 'year' } }) },
        { text: 'Custom…', handler: () => this.openCustomRepeat(id) },
        { text: 'Cancel', role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  openCustomRepeat(id: string): void {
    this.repeatTaskId = id;
    const existing = this.store.getTask(id)?.repeat;
    this.repeatInterval.set(existing?.interval ?? 1);
    this.repeatUnit.set(existing?.unit ?? 'day');
    this.repeatDays.set(existing?.weekdays ?? []);
    this.repeatOpen.set(true);
  }

  toggleWeekday(day: number): void {
    this.repeatDays.update((days) => (days.includes(day) ? days.filter((value) => value !== day) : [...days, day]));
  }

  saveCustomRepeat(): void {
    let weekdays = [...this.repeatDays()].sort((a, b) => a - b);
    if (this.repeatUnit() === 'week' && !weekdays.length) {
      const base = this.store.getTask(this.repeatTaskId ?? '')?.dueDate ?? todayISO();
      weekdays = [weekdayOf(base)];
    }
    const rule: RepeatRule = {
      interval: Math.max(1, Number(this.repeatInterval()) || 1),
      unit: this.repeatUnit(),
      weekdays: this.repeatUnit() === 'week' ? weekdays : undefined,
    };
    if (this.repeatTaskId) {
      this.updateTask(this.repeatTaskId, { repeat: rule });
    }
    this.repeatOpen.set(false);
  }

  confirmDate(): void {
    if (this.batchDueIds) {
      this.setBatchDue(this.batchDueIds, this.dateValue());
      this.batchDueIds = null;
    } else {
      const id = this.pickerTaskId();
      if (id) {
        this.updateTask(id, { dueDate: this.dateValue() });
      }
    }
    this.dateOpen.set(false);
  }

  /** Cancel a date pick without leaving a batch target armed for the next one. */
  closeDate(): void {
    this.batchDueIds = null;
    this.dateOpen.set(false);
  }

  confirmTime(): void {
    const id = this.pickerTaskId();
    if (!id) {
      return;
    }
    const task = this.store.getTask(id);
    const patch: Partial<Task> = { dueTime: this.timeValue() };
    if (!task?.dueDate) {
      patch.dueDate = todayISO();
    }
    this.updateTask(id, patch);
    this.timeOpen.set(false);
  }

  confirmReminder(): void {
    const id = this.pickerTaskId();
    if (id) {
      this.updateTask(id, { reminderAt: atTime(this.reminderDate(), this.reminderTime()) });
    }
    this.reminderOpen.set(false);
  }

  private updateTask(id: string, patch: Partial<Task>): void {
    this.store.updateTask(id, patch);
    const task = this.store.getTask(id);
    if (task) {
      void this.reminder.sync(task);
    }
  }

  // --- list menu ---------------------------------------------------------

  async renameList(): Promise<void> {
    const list = this.list();
    if (!list) {
      return;
    }
    const alert = await this.alerts.create({
      header: 'Rename list',
      inputs: [{ name: 'name', value: list.name, placeholder: 'List name' }],
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Save',
          handler: (data) => {
            if (data.name?.trim()) {
              this.store.updateList(list.id, { name: data.name.trim() });
            }
          },
        },
      ],
    });
    await alert.present();
  }

  async deleteList(): Promise<void> {
    const list = this.list();
    if (!list) {
      return;
    }
    const alert = await this.alerts.create({
      header: `Delete “${list.name}”?`,
      message: 'The list and its tasks will be removed.',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Delete',
          role: 'destructive',
          handler: () => {
            for (const task of this.store.tasks().filter((entry) => entry.listId === list.id)) {
              void this.reminder.cancel(task.id);
            }
            this.store.deleteList(list.id);
            void this.router.navigateByUrl('/');
          },
        },
      ],
    });
    await alert.present();
  }

  async openListMenu(): Promise<void> {
    if (!this.list()) {
      return;
    }
    const sheet = await this.sheets.create({
      header: this.title(),
      buttons: [
        { text: 'Rename list', handler: () => void this.renameList() },
        { text: 'Delete list', role: 'destructive', handler: () => void this.deleteList() },
        { text: 'Cancel', role: 'cancel' },
      ],
    });
    await sheet.present();
  }
}

function atTime(date: string, time: string): string {
  const [hours, minutes] = time.split(':').map(Number);
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day, hours, minutes).toISOString();
}

function laterToday(): string {
  const date = new Date();
  date.setHours(date.getHours() + 2, 0, 0, 0);
  return date.toISOString();
}
