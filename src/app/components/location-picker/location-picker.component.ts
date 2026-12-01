import type { AfterViewInit, ElementRef, OnDestroy, OnInit } from '@angular/core';
import { Component, NgZone, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { Geolocation } from '@capacitor/geolocation';
import { IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { alertCircleOutline, close, locateOutline, locationOutline, searchOutline } from 'ionicons/icons';
import * as L from 'leaflet';

import { GEOCODING_MIN_LENGTH, GeocodingService, type PlaceSearchResult } from '../../core/geocoding.service';
import type { Place, PlaceTrigger, Task } from '../../core/models';
import { SettingsService } from '../../core/settings.service';
import { accentText } from '../../core/theme.util';

import {
  DEFAULT_CENTER,
  DEFAULT_ZOOM,
  PLACE_ZOOM,
  RADIUS_CHOICES,
  RADIUS_MAX,
  RADIUS_MIN,
  RADIUS_STEP,
  buildPlace,
  clampRadius,
  formatRadius,
} from './place-draft';

const SEARCH_DEBOUNCE_MS = 450;
const REVERSE_DEBOUNCE_MS = 400;
const DENIED_NOTE = 'Location permission is off. You can still pick the place on the map.';

/** A mint pin that does not depend on Leaflet's image assets. */
function createPinIcon(accent: string): L.DivIcon {
  const safe = accent.replace(/[^#0-9a-zA-Z(),.%\s-]/g, '') || '#5fd3a8';
  return L.divIcon({
    className: 'place-pin',
    html: `<span style="display:block;width:26px;height:26px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${safe};border:2px solid #0e1116;box-shadow:0 4px 12px rgba(0,0,0,0.55)"></span>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}

/**
 * Full-screen place reminder: search, map, geofence radius and the arrive/leave
 * choice. The component owns only its draft; it emits a `Place` and leaves
 * persistence to the page, and it never asks for location on open — only when
 * the user taps `Use my location` or when a permission is already granted.
 */
@Component({
  selector: 'app-location-picker',
  templateUrl: './location-picker.component.html',
  styleUrls: ['./location-picker.component.scss'],
  imports: [IonIcon],
})
export class LocationPickerComponent implements AfterViewInit, OnDestroy, OnInit {
  private readonly zone = inject(NgZone);
  private readonly geocoding = inject(GeocodingService);
  private readonly settings = inject(SettingsService);

  readonly task = input.required<Task>();
  readonly accent = input<string>('#5fd3a8');
  /** The accent as readable text, for the kicker, chips and radius value. */
  readonly accentTextColor = computed(() => accentText(this.accent()));

  readonly save = output<Place>();
  readonly remove = output<void>();
  readonly dismiss = output<void>();

  readonly radiusChoices = RADIUS_CHOICES.map((meters) => ({ meters, label: formatRadius(meters) }));
  readonly radiusMin = RADIUS_MIN;
  readonly radiusMax = RADIUS_MAX;
  readonly radiusStep = RADIUS_STEP;

  readonly name = signal('');
  readonly address = signal<string | null>(null);
  /** A new place starts from the user's map defaults, not a hard-coded pair. */
  readonly trigger = signal<PlaceTrigger>(this.settings.settings().mapDefaultTrigger);
  readonly radius = signal(clampRadius(this.settings.settings().mapDefaultRadius));
  readonly hasPin = signal(false);

  readonly query = signal('');
  readonly results = signal<PlaceSearchResult[]>([]);
  readonly searching = signal(false);
  readonly searchedFor = signal('');
  readonly locating = signal(false);
  readonly permissionNote = signal<string | null>(null);

  readonly canSave = computed(() => this.hasPin() && this.name().trim().length > 0);
  readonly radiusLabel = computed(() => formatRadius(this.radius()));
  readonly noResults = computed(() => {
    const term = this.query().trim();
    return term.length >= GEOCODING_MIN_LENGTH && this.searchedFor() === term && this.results().length === 0;
  });

  private readonly mapHost = viewChild.required<ElementRef<HTMLDivElement>>('map');

  private map?: L.Map;
  private marker?: L.Marker;
  private circle?: L.Circle;
  private pin: { lat: number; lng: number } | null = null;
  private nameTouched = false;
  private searchTimer?: ReturnType<typeof setTimeout>;
  private reverseTimer?: ReturnType<typeof setTimeout>;
  private searchAbort?: AbortController;
  private reverseAbort?: AbortController;
  private resizeObserver?: ResizeObserver;

  constructor() {
    addIcons({ alertCircleOutline, close, locateOutline, locationOutline, searchOutline });
  }

  ngOnInit(): void {
    const place = this.task().place;
    if (!place) {
      // A new place starts from the user's map defaults; editing keeps the task's own values.
      const preferences = this.settings.settings();
      this.radius.set(clampRadius(preferences.mapDefaultRadius));
      this.trigger.set(preferences.mapDefaultTrigger);
      return;
    }
    this.name.set(place.name);
    this.address.set(place.address ?? null);
    this.trigger.set(place.trigger);
    this.radius.set(clampRadius(place.radiusMeters));
    this.pin = { lat: place.lat, lng: place.lng };
    this.hasPin.set(true);
    this.nameTouched = true;
  }

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => this.createMap());
  }

  ngOnDestroy(): void {
    clearTimeout(this.searchTimer);
    clearTimeout(this.reverseTimer);
    this.searchAbort?.abort();
    this.reverseAbort?.abort();
    this.resizeObserver?.disconnect();
    this.resizeObserver = undefined;
    this.marker = undefined;
    this.circle = undefined;
    this.map?.remove();
    this.map = undefined;
  }

  // ---- search -------------------------------------------------------------

  onQueryInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.query.set(value);
    this.scheduleSearch(value);
  }

  clearSearch(): void {
    clearTimeout(this.searchTimer);
    this.searchAbort?.abort();
    this.searchAbort = undefined;
    this.query.set('');
    this.results.set([]);
    this.searchedFor.set('');
    this.searching.set(false);
  }

  selectResult(result: PlaceSearchResult): void {
    this.clearSearch();
    this.query.set(result.name);
    this.name.set(result.name);
    this.address.set(result.address ?? null);
    this.nameTouched = true;
    this.pin = { lat: result.lat, lng: result.lng };
    this.hasPin.set(true);
    this.map?.setView([result.lat, result.lng], PLACE_ZOOM);
    this.drawPin();
    const active = typeof document !== 'undefined' ? document.activeElement : null;
    if (active instanceof HTMLElement) {
      active.blur();
    }
  }

  private scheduleSearch(value: string): void {
    clearTimeout(this.searchTimer);
    this.searchAbort?.abort();
    this.searchAbort = undefined;
    const term = value.trim();
    if (term.length < GEOCODING_MIN_LENGTH) {
      this.results.set([]);
      this.searching.set(false);
      this.searchedFor.set('');
      return;
    }
    this.searching.set(true);
    this.searchTimer = setTimeout(() => {
      void this.runSearch(term);
    }, SEARCH_DEBOUNCE_MS);
  }

  private async runSearch(term: string): Promise<void> {
    const controller = new AbortController();
    this.searchAbort = controller;
    const found = await this.geocoding.search(term, controller.signal);
    if (controller.signal.aborted) {
      return;
    }
    this.zone.run(() => {
      this.searching.set(false);
      this.results.set(found);
      this.searchedFor.set(term);
    });
  }

  // ---- place draft --------------------------------------------------------

  onNameInput(event: Event): void {
    this.nameTouched = true;
    this.name.set((event.target as HTMLInputElement).value);
  }

  setTrigger(trigger: PlaceTrigger): void {
    this.trigger.set(trigger);
  }

  onRadiusInput(event: Event): void {
    this.setRadius(Number((event.target as HTMLInputElement).value));
  }

  setRadius(meters: number): void {
    const value = clampRadius(meters);
    this.radius.set(value);
    this.circle?.setRadius(value);
  }

  commit(): void {
    if (!this.pin) {
      return;
    }
    const place = buildPlace({
      name: this.name(),
      address: this.address(),
      lat: this.pin.lat,
      lng: this.pin.lng,
      radiusMeters: this.radius(),
      trigger: this.trigger(),
    });
    if (!place) {
      return;
    }
    this.save.emit(place);
  }

  // ---- location -----------------------------------------------------------

  async useMyLocation(): Promise<void> {
    if (this.locating()) {
      return;
    }
    this.permissionNote.set(null);
    this.locating.set(true);
    try {
      const permission = await Geolocation.requestPermissions();
      if (permission.location !== 'granted') {
        this.permissionNote.set(DENIED_NOTE);
        return;
      }
      const position = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 30000,
      });
      const lat = position.coords.latitude;
      const lng = position.coords.longitude;
      this.map?.setView([lat, lng], PLACE_ZOOM);
      if (!this.pin) {
        this.dropPin(lat, lng);
      }
    } catch {
      this.permissionNote.set(DENIED_NOTE);
    } finally {
      this.locating.set(false);
    }
  }

  // ---- map ----------------------------------------------------------------

  private createMap(): void {
    if (this.map) {
      return;
    }
    const host = this.mapHost().nativeElement;
    const start = this.pin ?? { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] };
    const map = L.map(host, {
      center: [start.lat, start.lng],
      zoom: this.pin ? PLACE_ZOOM : DEFAULT_ZOOM,
      zoomControl: false,
      worldCopyJump: true,
    });
    this.map = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      detectRetina: true,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);
    L.control.zoom({ position: 'topright' }).addTo(map);

    map.on('click', (event: L.LeafletMouseEvent) => {
      this.zone.run(() => this.dropPin(event.latlng.lat, event.latlng.lng));
    });

    if (this.pin) {
      this.drawPin();
    } else {
      void this.primeWithGrantedLocation();
    }

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => map.invalidateSize());
      this.resizeObserver.observe(host);
    }
    requestAnimationFrame(() => map.invalidateSize());
  }

  /** Recentres on the device only when the user already allowed location. */
  private async primeWithGrantedLocation(): Promise<void> {
    try {
      const permission = await Geolocation.checkPermissions();
      if (permission.location !== 'granted') {
        return;
      }
      const position = await Geolocation.getCurrentPosition({ timeout: 8000, maximumAge: 300000 });
      this.zone.run(() => {
        this.map?.setView([position.coords.latitude, position.coords.longitude], 14);
      });
    } catch {
      // Keep the default view; nothing to tell the user about on open.
    }
  }

  private dropPin(lat: number, lng: number): void {
    this.pin = { lat, lng };
    this.hasPin.set(true);
    this.drawPin();
    this.scheduleReverse();
  }

  private drawPin(): void {
    const map = this.map;
    const pin = this.pin;
    if (!map || !pin) {
      return;
    }
    const latlng: L.LatLngExpression = [pin.lat, pin.lng];
    const accent = this.accent();

    if (!this.marker) {
      const marker = L.marker(latlng, {
        icon: createPinIcon(accent),
        draggable: true,
        keyboard: false,
        title: 'Place reminder',
        alt: 'Place reminder pin',
      }).addTo(map);
      marker.on('drag', () => this.circle?.setLatLng(marker.getLatLng()));
      marker.on('dragend', () => this.zone.run(() => this.onPinDragged()));
      this.marker = marker;
    } else {
      this.marker.setLatLng(latlng);
    }

    if (!this.circle) {
      this.circle = L.circle(latlng, {
        radius: this.radius(),
        color: accent,
        weight: 1.5,
        opacity: 0.9,
        fillColor: accent,
        fillOpacity: 0.18,
      }).addTo(map);
    } else {
      this.circle.setLatLng(latlng);
      this.circle.setRadius(this.radius());
    }
  }

  private onPinDragged(): void {
    const latlng = this.marker?.getLatLng();
    if (!latlng) {
      return;
    }
    this.pin = { lat: latlng.lat, lng: latlng.lng };
    this.hasPin.set(true);
    this.circle?.setLatLng(latlng);
    this.scheduleReverse();
  }

  private scheduleReverse(): void {
    clearTimeout(this.reverseTimer);
    const pin = this.pin;
    if (!pin) {
      return;
    }
    this.reverseTimer = setTimeout(() => {
      void this.reverseLookup();
    }, REVERSE_DEBOUNCE_MS);
  }

  private async reverseLookup(): Promise<void> {
    const pin = this.pin;
    if (!pin) {
      return;
    }
    this.reverseAbort?.abort();
    const controller = new AbortController();
    this.reverseAbort = controller;
    const found = await this.geocoding.reverse(pin.lat, pin.lng, controller.signal);
    if (!found || controller.signal.aborted) {
      return;
    }
    this.zone.run(() => {
      this.address.set(found.address ?? found.name);
      if (!this.nameTouched) {
        this.name.set(found.name);
      }
    });
  }
}
