import { Injectable, signal } from '@angular/core';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastItem {
  id: number;
  type: ToastType;
  message: string;
}

@Injectable({
  providedIn: 'root',
})
export class ToastService {
  private nextId = 1;
  toasts = signal<ToastItem[]>([]);

  show(message: string, type: ToastType = 'info', durationMs: number = 3500): void {
    const id = this.nextId++;
    this.toasts.update((list) => [...list, { id, type, message }]);

    setTimeout(() => {
      this.dismiss(id);
    }, durationMs);
  }

  success(message: string, durationMs: number = 3500): void {
    this.show(message, 'success', durationMs);
  }

  error(message: string, durationMs: number = 4500): void {
    this.show(message, 'error', durationMs);
  }

  info(message: string, durationMs: number = 3500): void {
    this.show(message, 'info', durationMs);
  }

  dismiss(id: number): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }
}
