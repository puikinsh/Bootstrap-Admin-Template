import assert from 'node:assert/strict';

export async function check(page,home) {
  await page.goto(new URL('orders.html',home).href);
  const views = page.locator('[data-order-views]');
  const choice = page.locator('[x-model=statusFilter]');
  await choice.selectOption('pending');
  await views.getByRole('button',{name:'Save view'}).click();
  await page.locator('.swal2-input').fill('Pending orders');
  await page.locator('.swal2-confirm').click();
  await page.waitForURL(/status=pending/);
  await page.goto(new URL('orders.html',home).href);
  await views.locator('select').selectOption({label:'Pending orders'});
  await page.waitForURL(/status=pending/);
  assert.equal(await choice.inputValue(),'pending');
  await page.locator('main tbody input[type=checkbox]').first().check();
  const file = page.waitForEvent('download');
  await views.getByRole('button',{name:'Export selected'}).click();
  assert.equal((await file).suggestedFilename(),'orders.csv');
  await page.getByRole('button',{name:'Mark Processing'}).click();
  await page.locator('.swal2-cancel').click();
  assert.equal(await page.locator('main tbody input:checked').count(),1);
}
