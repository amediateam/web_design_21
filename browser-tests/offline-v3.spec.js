import {test,expect} from '@playwright/test';
test('local hero CTA and back navigation',async({page})=>{await page.goto('/');await page.getByRole('link',{name:'Explore styles'}).click();await expect(page).toHaveURL(/\/library$/);await page.goBack();await expect(page.getByRole('heading',{level:1})).toBeVisible()});
test('local unknown route fallback',async({page})=>{await page.goto('/not-a-recovered-route');await expect(page.getByRole('heading',{level:1})).toHaveText('Not found')});
test('local signup has no credential fields',async({page})=>{await page.goto('/signup');await expect(page.locator('input')).toHaveCount(0);await expect(page.getByRole('status')).toContainText('unavailable')});
test('local landing no outbound requests',async({page})=>{const external=[];page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:4173/'))external.push(r.url())});await page.goto('/');await expect(page.getByRole('heading',{level:1})).toBeVisible();expect(external).toEqual([])});
