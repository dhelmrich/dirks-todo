import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonModal, IonToolbar } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  add,
  bulbOutline,
  checkmarkCircle,
  chevronForward,
  layersOutline,
  settingsOutline,
  starOutline,
  sunnyOutline,
} from 'ionicons/icons';

import { SMART_LISTS, type SmartListId } from '../../core/models';
import { SettingsService } from '../../core/settings.service';
import { TaskStore } from '../../core/task-store.service';
import { accentText } from '../../core/theme.util';

const EMOJI_CHOICES = ['📝', '🛒', '💼', '🏃', '🏠', '🎯', '📚', '🌱', '🎨', '🧾'];
const COLOR_CHOICES = ['#5fd3a8', '#f2b45c', '#9d9be8', '#e4788b', '#7fb7e8', '#c9a66b'];
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

@Component({
  selector: 'app-lists',
  templateUrl: './lists.page.html',
  styleUrls: ['./lists.page.scss'],
  imports: [FormsModule, RouterLink, IonHeader, IonToolbar, IonButtons, IonButton, IonContent, IonIcon, IonModal],
})
export class ListsPage {
  private readonly store = inject(TaskStore);
  private readonly settings = inject(SettingsService);

  /** My Day is its own featured card; Planned is a tab, so it is not a card. */
  readonly myDay = SMART_LISTS.find((entry) => entry.id === 'myday')!;
  readonly smartLists = SMART_LISTS.filter((entry) => entry.id !== 'myday');
  readonly lists = this.store.lists;
  readonly openTaskCount = computed(() => this.store.openTaskCount());
  readonly todayCount = computed(() => this.store.todayTasks().length);
  readonly listsLabel = computed(() => {
    const count = this.lists().length;
    return `${count} ${count === 1 ? 'list' : 'lists'} · local first`;
  });

  /** Completed occurrences (not open tasks) from the last seven days. */
  readonly completedThisWeek = computed(() => {
    const since = Date.now() - WEEK_MS;
    return this.store.completedEntries().reduce((count, entry) => {
      const at = Date.parse(entry.completedAt);
      return Number.isFinite(at) && at >= since ? count + 1 : count;
    }, 0);
  });

  readonly weekHint = computed(() => (this.completedThisWeek() === 0 ? 'A calm week so far' : 'Keep the streak going'));

  /** The footer mark is near-white in dark; light needs the ink variant. */
  readonly brandMark = computed(() =>
    this.settings.settings().theme === 'light' ? 'assets/brand/mark-light.svg' : 'assets/brand/mark.svg',
  );

  readonly emojiChoices = EMOJI_CHOICES;
  readonly colorChoices = COLOR_CHOICES;
  /** Readable text colour for a list/smart-list accent fill. */
  readonly accentText = accentText;

  readonly newListOpen = signal(false);
  readonly newListName = signal('');
  readonly newListEmoji = signal(EMOJI_CHOICES[0]);
  readonly newListColor = signal(COLOR_CHOICES[0]);

  constructor() {
    addIcons({
      add,
      bulbOutline,
      checkmarkCircle,
      chevronForward,
      layersOutline,
      settingsOutline,
      starOutline,
      sunnyOutline,
    });
  }

  smartCount(id: SmartListId): number {
    return this.store.smartCount(id);
  }

  listCount(id: string): number {
    return this.store.listCount(id);
  }

  openNewList(): void {
    this.newListName.set('');
    this.newListEmoji.set(EMOJI_CHOICES[0]);
    this.newListColor.set(COLOR_CHOICES[0]);
    this.newListOpen.set(true);
  }

  createList(): void {
    if (!this.newListName().trim()) {
      return;
    }
    this.store.addList(this.newListName(), this.newListEmoji(), this.newListColor());
    this.newListOpen.set(false);
  }
}
