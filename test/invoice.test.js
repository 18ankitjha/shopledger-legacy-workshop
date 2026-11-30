var assert = require('node:assert/strict');
var test = require('node:test');
var coupons = require('../lib/coupons');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');
var store = require('../lib/store');
var orderRoutes = require('../routes/orders');

test('a mixed-HSN invoice matches the billed total and GST after a coupon', async function (context) {
  var db = {
    products: [
      { id: 1, name: 'Rice', sku: 'RICE', hsn: '1006', price: 150, stock: 10 },
      { id: 2, name: 'Ghee', sku: 'GHEE', hsn: '0405', price: 200, stock: 10 },
      { id: 3, name: 'Tea', sku: 'TEA', hsn: '0902', price: 100, stock: 10 }
    ],
    orders: [],
    nextOrderId: 1
  };
  context.mock.method(store, 'read', function () { return db; });
  context.mock.method(store, 'write', function () {});

  var request = {
    method: 'POST',
    url: '/orders',
    body: {
      coupon: ' save10 ',
      items: [{ id: 1, qty: 2 }, { id: 2, qty: 1 }, { id: 3, qty: 1 }]
    }
  };
  var statusCode;
  var order = await new Promise(function (resolve, reject) {
    orderRoutes(request, {
      status: function (code) {
        statusCode = code;
        return this;
      },
      json: resolve
    }, function (error) {
      reject(error || new Error('Order router did not handle POST /orders'));
    });
  });

  assert.equal(statusCode, 201);
  assert.equal(order, db.orders[0]);
  assert.equal(order.discount, 60);
  assert.equal(order.tax, 51.3);
  assert.equal(order.total, 591.3);

  var figures = invoice.computeInvoiceFigures(order);
  assert.equal(figures.total, order.total, 'invoice total must match the billed total');
  assert.deepEqual(figures, {
    subtotal: 600,
    discount: 60,
    tax: 51.3,
    cgst: 25.65,
    sgst: 25.65,
    total: 591.3,
    rows: [
      { name: 'Rice', sku: 'RICE', hsn: '1006', qty: 2, price: 150, gstPercent: 5, line: 300, lineTax: 13.5 },
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', qty: 1, price: 200, gstPercent: 12, line: 200, lineTax: 21.6 },
      { name: 'Tea', sku: 'TEA', hsn: '0902', qty: 1, price: 100, gstPercent: 18, line: 100, lineTax: 16.2 }
    ]
  });

  var html = invoice.render(order);
  assert.match(html, /CGST \+ SGST \(Total GST\)<\/td><td[^>]*>₹51\.30<\/td>/);
  assert.match(html, /Coupon Discount \(SAVE10\)<\/td><td[^>]*>-₹60\.00<\/td>/);
  assert.match(html, /Invoice Total<\/td><td[^>]*>₹591\.30<\/td>/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});

test('invoice honors decimal, zero, and whole-percent GST overrides', function () {
  var items = [
    { name: 'Rice', hsn: '1006', gstRate: 0.05, price: 100, qty: 1 },
    { name: 'Ghee', hsn: '0405', gstRate: 0, price: 100, qty: 1 },
    { name: 'Tea', hsn: '0902', gstRate: 12, price: 100, qty: 1 }
  ];
  var checkout = pricing.computeTotals(items);
  var figures = invoice.computeInvoiceFigures({ items: items });

  assert.deepEqual(checkout.lines.map(function (line) { return line.tax; }), [5, 0, 12]);
  assert.equal(checkout.total, 317);
  assert.deepEqual(figures.rows.map(function (row) { return row.gstPercent; }), [5, 0, 12]);
  assert.deepEqual(figures.rows.map(function (row) { return row.lineTax; }), [5, 0, 12]);
  assert.equal(figures.tax, 17);
  assert.equal(figures.total, 317);
});

test('invoice GST adds the rounded tax on each line as checkout does', function () {
  var items = [
    { name: 'Rice', gstRate: 5, price: 0.1, qty: 1 },
    { name: 'Dal', gstRate: 5, price: 0.1, qty: 1 }
  ];
  var checkout = pricing.computeTotals(items);
  var figures = invoice.computeInvoiceFigures({ items: items });

  assert.equal(checkout.tax, 0.02);
  assert.equal(checkout.total, 0.22);
  assert.deepEqual(figures.rows.map(function (row) { return row.lineTax; }), [0.01, 0.01]);
  assert.equal(figures.tax, 0.02);
  assert.equal(figures.cgst, 0.01);
  assert.equal(figures.sgst, 0.01);
  assert.equal(figures.total, 0.22);
});

test('invoice pricing skips an expired coupon code', function () {
  var order = {
    items: [{ name: 'Tea', hsn: '0902', price: 1000, qty: 1 }],
    coupon: 'DIWALI20'
  };

  assert.equal(coupons.validate(order.coupon, 1000).valid, false);
  var figures = invoice.computeInvoiceFigures(order);
  assert.equal(figures.tax, 180);
  assert.equal(figures.discount, 0);
  assert.equal(figures.total, 1180);
});

test('invoice preserves a billed discount after its coupon expires', function () {
  var order = {
    items: [{ name: 'Tea', hsn: '0902', price: 1000, qty: 1 }],
    coupon: 'DIWALI20',
    subtotal: 1000,
    discount: 200,
    tax: 144,
    total: 944
  };

  assert.equal(coupons.validate(order.coupon, order.subtotal).valid, false);
  var figures = invoice.computeInvoiceFigures(order);
  assert.equal(figures.total, order.total);
  assert.equal(figures.discount, order.discount);
  assert.equal(figures.tax, order.tax);
  assert.equal(figures.rows[0].lineTax, 144);
});

test('invoice pricing enforces the minimum subtotal for a flat coupon', function () {
  var order = {
    items: [{ name: 'Tea', hsn: '0902', price: 100, qty: 1 }],
    coupon: 'FLAT50'
  };

  assert.equal(coupons.validate(order.coupon, 100).valid, false);
  var figures = invoice.computeInvoiceFigures(order);
  assert.equal(figures.tax, 18);
  assert.equal(figures.discount, 0);
  assert.equal(figures.total, 118);
});
