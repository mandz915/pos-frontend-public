import { AbstractControl, FormGroup } from '@angular/forms';
import { parseFieldErrors } from './util';

/** What every failed HTTP call becomes after errorInterceptor. */
export class ApiFailure extends Error {
  readonly fieldErrors: Record<string, string>;

  constructor(
    readonly status: number,
    message: string,
    readonly details: string[] = [],
    readonly retryAfter: number | null = null,
  ) {
    super(message);
    this.name = 'ApiFailure';
    this.fieldErrors = parseFieldErrors(details);
  }
}

/** Maps 400 field errors onto matching controls; returns details that matched nothing. */
export function applyFieldErrors(form: FormGroup, failure: ApiFailure): string[] {
  const unmatched: string[] = [];
  for (const d of failure.details) {
    const key = Object.keys(failure.fieldErrors).find((k) => d.startsWith(k));
    const control: AbstractControl | null = key ? form.get(key) : null;
    if (key && control) control.setErrors({ server: failure.fieldErrors[key] });
    else unmatched.push(d);
  }
  return unmatched;
}
