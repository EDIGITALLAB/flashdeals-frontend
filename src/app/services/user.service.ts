import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthService } from './auth.service';
import { PagedResponse } from '../models/paged-response.model';

export interface BackendUser {
  userId: number;
  firstName: string;
  lastName: string | null;
  email: string;
  mobile: string | null;
  profileImage: string | null;
  emailVerified: boolean;
  mobileVerified: boolean;
  lastLogin: string | null;
  createdDate: string | null;
  updatedDate: string | null;
  status: string;
  statusReason?: string | null;
  role: string;
  deleted: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class UserService {
  private http = inject(HttpClient);
  private authService = inject(AuthService);
  private readonly apiBase = '/api/v1/users';

  private authHeaders(): HttpHeaders {
    return new HttpHeaders();
  }

  getAllUsers(size: number = 100, includeDeleted: boolean = true): Observable<BackendUser[]> {
    return this.http.get<BackendUser[]>(
      `${this.apiBase}?size=${size}&includeDeleted=${includeDeleted}`,
      { headers: this.authHeaders() }
    );
  }

  getUsersPaged(params?: {
    page?: number;
    size?: number;
    sort?: string;
    search?: string;
    role?: string;
    status?: string;
    includeDeleted?: boolean;
  }): Observable<PagedResponse<BackendUser>> {
    let httpParams = new HttpParams()
      .set('page', `${params?.page ?? 0}`)
      .set('size', `${params?.size ?? 10}`)
      .set('includeDeleted', `${params?.includeDeleted ?? true}`);
    if (params?.search && params.search.trim()) {
      httpParams = httpParams.set('search', params.search.trim());
    }
    if (params?.role && params.role !== 'ALL') {
      httpParams = httpParams.set('role', params.role);
    }
    if (params?.status && params.status !== 'ALL') {
      httpParams = httpParams.set('status', params.status);
    }
    if (params?.sort) {
      httpParams = httpParams.set('sort', params.sort);
    }
    return this.http.get<PagedResponse<BackendUser>>(`${this.apiBase}/paged`, {
      headers: this.authHeaders(),
      params: httpParams,
    });
  }

  getUserById(userId: number): Observable<BackendUser> {
    return this.http.get<BackendUser>(`${this.apiBase}/${userId}`, {
      headers: this.authHeaders(),
    });
  }

  updateUser(
    userId: number,
    payload: {
      firstName?: string;
      lastName?: string;
      email?: string;
      role?: string;
      status?: string;
      updatedBy?: number;
    }
  ): Observable<BackendUser> {
    return this.http.put<BackendUser>(`${this.apiBase}/${userId}`, payload, {
      headers: this.authHeaders(),
    });
  }

  updateUserStatus(
    userId: number,
    status: 'ACTIVE' | 'INACTIVE' | 'LOCKED' | 'SUSPENDED',
    updatedBy?: number,
    reason?: string
  ): Observable<BackendUser> {
    return this.http.patch<BackendUser>(
      `${this.apiBase}/${userId}/status`,
      { status, updatedBy, reason: reason?.trim() || undefined },
      { headers: this.authHeaders() }
    );
  }

  deleteUser(userId: number, updatedBy?: number): Observable<void> {
    const query = updatedBy ? `?updatedBy=${updatedBy}` : '';
    return this.http.delete<void>(`${this.apiBase}/${userId}${query}`, {
      headers: this.authHeaders(),
    });
  }
}
