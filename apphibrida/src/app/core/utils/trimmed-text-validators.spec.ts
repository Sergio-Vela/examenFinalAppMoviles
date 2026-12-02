import { FormControl } from '@angular/forms';
import { describe, expect, it } from 'vitest';

import { trimmedTextLength } from './trimmed-text-validators';

describe('trimmedTextLength', () => {
  it('checks trimmed character counts and rejects blank text', () => {
    const validator = trimmedTextLength(5, 10);

    expect(validator(new FormControl('  abcde  '))).toBeNull();
    expect(validator(new FormControl('    '))?.['minlength']).toBeTruthy();
    expect(validator(new FormControl('  abcdefghijk  '))?.['maxlength']).toBeTruthy();
  });
});
