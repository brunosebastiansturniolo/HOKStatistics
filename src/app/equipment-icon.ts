import { Component, input, signal } from '@angular/core';

@Component({
  selector: 'app-equipment-icon',
  standalone: true,
  template: `
    @if (imageUrl && !imageFailed()) {
      <img [src]="imageUrl" alt="" aria-hidden="true" loading="lazy" decoding="async" referrerpolicy="no-referrer" (error)="imageFailed.set(true)" />
    } @else {
      <span class="icon-fallback" aria-hidden="true">{{ initials }}</span>
    }
  `,
  styles: `
    :host { display: grid; width: 100%; height: 100%; place-items: center; overflow: hidden; }
    img { display: block; width: 100%; height: 100%; padding: 2px; object-fit: contain; }
    .icon-fallback { color: #e6f5ff; font: 700 11px 'DM Sans', sans-serif; letter-spacing: .04em; }
  `,
})
export class EquipmentIconComponent {
  readonly item = input.required<{ id: string; icon: string }>();
  protected readonly imageFailed = signal(false);

  protected get imageUrl(): string {
    const icon = this.item().icon;
    if (/^data:image\/(?:png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/]+=*$/.test(icon)) return icon;
    if (icon.startsWith('assets/') && icon !== 'assets/items/default-equipment.svg' && !icon.split('/').includes('..')) return icon;
    if (icon === 'assets/items/default-equipment.svg') return '';
    if (/^https:\/\//.test(icon)) return icon;
    return '';
  }

  protected get initials(): string {
    const words = this.item().id.split(/[-\s]+/);
    return (words.length === 1 ? words[0].slice(0, 2) : words.slice(0, 2).map((part) => part[0]).join('')).toLocaleUpperCase();
  }
}