import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';

import type { InspectionType } from '../../core/models/api.models';
import { ApiService } from '../../core/services/api.service';

import { TypesPage } from './types.page';

describe('TypesPage', () => {
  it('updates the displayed catalog after the HTTP response', async () => {
    const types: InspectionType[] = [
      { id: 1, nombre: 'Alimentos', descripcion: 'Inspección de alimentos', activo: true },
    ];
    TestBed.configureTestingModule({
      imports: [TypesPage],
      providers: [{ provide: ApiService, useValue: { getInspectionTypes: () => of(types) } }],
    });

    const fixture = TestBed.createComponent(TypesPage);
    fixture.autoDetectChanges();
    fixture.componentInstance.ionViewWillEnter();

    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Alimentos');
    expect(fixture.nativeElement.textContent).not.toContain('Cargando catálogo...');
  });
});
