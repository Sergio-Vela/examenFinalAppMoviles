import type { ValidationErrors, ValidatorFn } from '@angular/forms';

export function trimmedTextLength(minimum: number, maximum?: number): ValidatorFn {
  return (control): ValidationErrors | null => {
    const value = typeof control.value === 'string' ? control.value.trim() : '';
    if (value.length < minimum) {
      return { minlength: { requiredLength: minimum, actualLength: value.length } };
    }
    if (maximum !== undefined && value.length > maximum) {
      return { maxlength: { requiredLength: maximum, actualLength: value.length } };
    }
    return null;
  };
}
