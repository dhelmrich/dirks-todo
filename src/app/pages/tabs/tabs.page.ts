import { Component } from '@angular/core';
import { IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { checkmark, gridOutline, menuOutline } from 'ionicons/icons';

/**
 * The three-tab shell. Ionic keeps one router outlet per tab, so each tab
 * preserves its scroll position, list and selection while another is active.
 */
@Component({
  selector: 'app-tabs',
  templateUrl: './tabs.page.html',
  styleUrls: ['./tabs.page.scss'],
  imports: [IonTabs, IonTabBar, IonTabButton, IonLabel, IonIcon],
})
export class TabsPage {
  constructor() {
    addIcons({ checkmark, gridOutline, menuOutline });
  }
}
