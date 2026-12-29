import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ToastService } from '../../../services/toast.service';

@Component({
  selector: 'app-admin-settings',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-settings.html',
  styleUrl: './admin-settings.css'
})
export class AdminSettings {
  siteName: string = 'FlashDeals';
  supportEmail: string = 'support@flashdeals.com';
  autoApproveDeals: boolean = true;
  emailNotifications: boolean = true;

  constructor(private toast: ToastService) {}

  saveSettings() {
    this.toast.success('Settings saved successfully!');
  }
}
