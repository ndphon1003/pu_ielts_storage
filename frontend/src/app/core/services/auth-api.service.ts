import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { appConfigValues } from '../config/app-config';
import { Teacher } from '../models/practice';
@Injectable({ providedIn: 'root' })
export class AuthApiService {
  private http = inject(HttpClient);
  login(login: string, password: string) {
    return firstValueFrom(
      this.http.post<{ accessToken: string; user: Teacher }>(
        appConfigValues.apiBaseUrl + '/auth/login',
        { login, password },
      ),
    );
  }
  me(token: string) {
    return firstValueFrom(
      this.http.get<{ user: Teacher }>(appConfigValues.apiBaseUrl + '/auth/me', {
        headers: { Authorization: 'Bearer ' + token },
      }),
    );
  }
}
