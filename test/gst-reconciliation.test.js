var assert = require('node:assert/strict');
var test = require('node:test');
var invoice = require('../lib/invoice');
var reports = require('../lib/reports');

test('reconciliation skips cancelled orders and adds the magnitude of each total difference', function () {
  var db = { orders: [
    {
      id: 1, status: 'completed', subtotal: 100, discount: 0, tax: 4, total: 104,
      items: [{ name: 'Rice', hsn: '1006', price: 100, qty: 1 }]
    },
    {
      id: 2, status: 'pending', subtotal: 100, discount: 0, tax: 20, total: 120,
      items: [{ name: 'Tea', hsn: '0902', price: 100, qty: 1 }]
    },
    {
      id: 3, status: 'cancelled', subtotal: 100, discount: 0, tax: 18, total: 118,
      items: [{ name: 'Rice', hsn: '1006', price: 100, qty: 1 }]
    },
    {
      id: 4, subtotal: 100, discount: 0, tax: 18, total: 118,
      items: [{ name: 'Tea', hsn: '0902', price: 100, qty: 1 }]
    }
  ] };

  var result = reports.getGstReconciliation(db);

  assert.equal(result.totalChecked, 3);
  assert.equal(result.mismatchCount, 2);
  assert.equal(result.totalDelta, 3);
  assert.deepEqual(result.rows.map(function (row) {
    return { orderId: row.orderId, invoiceTotal: row.invoiceTotal, delta: row.delta, matched: row.matched };
  }), [
    { orderId: 1, invoiceTotal: 105, delta: 1, matched: false },
    { orderId: 2, invoiceTotal: 118, delta: -2, matched: false },
    { orderId: 4, invoiceTotal: 118, delta: 0, matched: true }
  ]);
});

test('reconciliation matches an invoice with a capped checkout coupon', function () {
  var order = {
    id: 1, subtotal: 2000, discount: 150, tax: 333, total: 2183, coupon: 'SAVE10',
    items: [{ name: 'Tea', hsn: '0902', price: 2000, qty: 1 }]
  };
  var row = reports.getGstReconciliation({ orders: [order] }).rows[0];

  assert.equal(row.ledgerDiscount, 150);
  assert.equal(row.invoiceDiscount, 150);
  assert.equal(row.invoiceTax, 333);
  assert.equal(row.invoiceTotal, 2183);
  assert.equal(row.delta, 0);
  assert.equal(row.matched, true);
});

test('CURRENT BEHAVIOUR — a tax-only mismatch counts with zero total delta and no invoice notice', function () {
  var order = {
    id: 1,
    date: '01/12/2021',
    customer: 'Asha',
    items: [{ name: 'Rice', hsn: '1006', gstRate: 5, price: 200, qty: 1 }],
    coupon: 'WELCOME',
    subtotal: 199.5,
    discount: 10,
    tax: 10,
    total: 199.5
  };

  assert.deepEqual(reports.getGstReconciliation({ orders: [order] }), {
    totalChecked: 1,
    mismatchCount: 1,
    totalDelta: 0,
    rows: [{
      orderId: 1,
      date: '01/12/2021',
      customer: 'Asha',
      coupon: 'WELCOME',
      ledgerSubtotal: 199.5,
      ledgerDiscount: 10,
      ledgerTax: 10,
      ledgerTotal: 199.5,
      invoiceDiscount: 10,
      invoiceTax: 9.5,
      invoiceTotal: 199.5,
      delta: 0,
      matched: false
    }]
  });
  assert.doesNotMatch(invoice.render(order), /Accountant Reconciliation Notice/);
});
