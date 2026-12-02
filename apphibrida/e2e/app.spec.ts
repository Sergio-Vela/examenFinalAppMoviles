import { expect, test } from '@playwright/test';

test('shows login validation without sending an incomplete request', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'InspectaApp' })).toBeVisible();

  await page.getByRole('button', { name: 'Continuar' }).click();

  await expect(page.getByText('Ingresa un correo electrónico válido.')).toBeVisible();
  await expect(page.getByText('La contraseña es obligatoria.')).toBeVisible();
});
