var assert = require('node:assert/strict');
var test = require('node:test');
var pricing = require('../lib/pricing');
var tax = require('../lib/tax');

test('checkout apportions a normalized coupon before applying each HSN rate', function () {
  var totals = pricing.computeTotals([
    { id: 1, name: 'Rice', hsn: '1006', price: 150, qty: 2 },
    { id: 2, name: 'Ghee', hsn: '0405', price: 200, qty: 1 },
    { id: 3, name: 'Tea', hsn: '0902', price: 100, qty: 1 }
  ], ' save10 ');

  assert.deepEqual(totals, {
    subtotal: 600,
    discount: 60,
    taxable: 540,
    tax: 51.3,
    cgst: 25.65,
    sgst: 25.65,
    total: 591.3,
    lines: [
      { id: 1, name: 'Rice', hsn: '1006', gstPercent: 5, gross: 300, discount: 30, taxable: 270, tax: 13.5, net: 283.5 },
      { id: 2, name: 'Ghee', hsn: '0405', gstPercent: 12, gross: 200, discount: 20, taxable: 180, tax: 21.6, net: 201.6 },
      { id: 3, name: 'Tea', hsn: '0902', gstPercent: 18, gross: 100, discount: 10, taxable: 90, tax: 16.2, net: 106.2 }
    ]
  });
});

test('checkout caps percentage coupons against the pre-tax subtotal', function () {
  var totals = pricing.computeTotals([
    { hsn: '0902', price: 2000, qty: 1 }
  ], 'SAVE10');

  assert.equal(totals.discount, 150);
  assert.equal(totals.taxable, 1850);
  assert.equal(totals.tax, 333);
  assert.equal(totals.total, 2183);
});

test('checkout rounds GST to paise and assigns the extra paisa to CGST', function () {
  var totals = pricing.computeTotals([{ hsn: '1006', price: 100.1, qty: 1 }]);

  assert.equal(totals.lines[0].tax, 5.01);
  assert.equal(totals.tax, 5.01);
  assert.equal(totals.cgst, 2.51);
  assert.equal(totals.sgst, 2.5);
  assert.equal(totals.total, 105.11);
});

test('the tax resolver gives numeric GST overrides precedence over HSN rates', function () {
  assert.equal(tax.getRateForItem({ hsn: '1006', gstRate: 12 }), 0.12);
  assert.equal(tax.getRateForItem({ hsn: '1006', gstRate: 0.12 }), 0.12);
  assert.equal(tax.getRateForItem({ hsn: '1006', gstRate: 0 }), 0);
  assert.equal(tax.getRateForItem({ hsn: '1006', gstRate: '12' }), 0.05);
  assert.equal(tax.getRateForItem({}), 0.18);
});

test('CURRENT BEHAVIOUR — a longer HSN code falls back to the default GST rate', function () {
  assert.equal(tax.getRateForItem({ hsn: '1006' }), 0.05);
  assert.equal(tax.getRateForItem({ hsn: '100630' }), 0.18);
});

test('CURRENT BEHAVIOUR — rounded line discounts can exceed the checkout discount', function () {
  var totals = pricing.computeTotals([
    { id: 1, hsn: '1006', price: 0.1, qty: 1 },
    { id: 2, hsn: '1006', price: 0.1, qty: 1 }
  ], 'WELCOME');

  assert.deepEqual(totals.lines.map(function (line) {
    return { discount: line.discount, taxable: line.taxable, net: line.net };
  }), [
    { discount: 0.01, taxable: 0.09, net: 0.09 },
    { discount: 0.01, taxable: 0.09, net: 0.09 }
  ]);
  assert.equal(totals.discount, 0.01);
  assert.equal(totals.taxable, 0.19);
  assert.equal(totals.total, 0.19);
});
