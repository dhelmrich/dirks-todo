import { Component, inject } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular';

import { BackupService } from './core/backup.service';
import { PermissionsService } from './core/permissions.service';
import { ReminderService } from './core/reminder.service';
import { SettingsService } from './core/settings.service';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  imports: [IonApp, IonRouterOutlet],
})
export class AppComponent {
  // Injecting settings applies the stored margins and theme (the CSS variables,
  // the `data-theme` attribute, the Ionic palette class and the system bars)
  // before any page renders.
  private readonly settings = inject(SettingsService);
  private readonly permissions = inject(PermissionsService);
  private readonly reminders = inject(ReminderService);
  private readonly backup = inject(BackupService);

  constructor() {
    void this.startup();
  }

  /** Fire-and-forget: a denied permission or a missing plugin must not block boot. */
  private async startup(): Promise<void> {
    try {
      await this.reminders.init();
    } catch {
      // Notifications are optional.
    }
    try {
      await this.permissions.refresh();
    } catch {
      // Permission status stays `unknown`.
    }
    try {
      await this.backup.init();
    } catch {
      // A missing backup folder or plugin must not block boot.
    }
    // Daily copy of the app data into the folder the user picked, if any.
    void this.backup.autoExportIfDue();
  }
}
