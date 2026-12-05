const test = require('node:test');
const assert = require('node:assert/strict');

const pricing = require('../lib/pricing');
const invoice = require('../lib/invoice');
const reports = require('../lib/reports');

test('order pricing applies HSN GST to the discounted taxable value', () => {
  const totals = pricing.computeTotals([
    { id: 1, name: 'Rice', hsn: '1006', price: 100, qty: 1 }
  ], 'WELCOME');

  assert.deepEqual(
    { subtotal: totals.subtotal, discount: totals.discount, taxable: totals.taxable, tax: totals.tax, cgst: totals.cgst, sgst: totals.sgst, total: totals.total },
    { subtotal: 100, discount: 5, taxable: 95, tax: 4.75, cgst: 2.38, sgst: 2.37, total: 99.75 }
  );
});

test('invoice resolves GST from the line HSN and matches order pricing', () => {
  const actual = invoice.computeInvoiceFigures({
    items: [{ name: 'Rice', hsn: '1006', price: 100, qty: 1 }],
    coupon: ''
  });

  assert.deepEqual(
    { subtotal: actual.subtotal, tax: actual.tax, total: actual.total, lineGst: actual.rows[0].gstPercent },
    { subtotal: 100, tax: 5, total: 105, lineGst: 5 }
  );
});

test('invoice applies the coupon discount before calculating GST', () => {
  const actual = invoice.computeInvoiceFigures({
    items: [{ name: 'Rice', hsn: '1006', price: 100, qty: 1 }],
    coupon: 'WELCOME', discount: 5, tax: 4.75, total: 99.75
  });

  assert.deepEqual(
    { discount: actual.discount, tax: actual.tax, total: actual.total },
    { discount: 5, tax: 4.75, total: 99.75 }
  );
});

test('invoice coupon discount matches order subtotal discount and configured cap', () => {
  const actual = invoice.computeInvoiceFigures({
    items: [{ name: 'Ghee', hsn: '0405', price: 1000, qty: 1 }],
    coupon: 'SAVE10'
  });

  assert.deepEqual(
    { discount: actual.discount, tax: actual.tax, total: actual.total },
    { discount: 100, tax: 108, total: 1008 }
  );
});

test('GST reconciliation reports no mismatch when invoice matches billed order', () => {
  const order = {
    id: 7, date: '05/12/2026', customer: 'In-memory customer', status: 'completed',
    items: [{ id: 1, name: 'Rice', hsn: '1006', price: 100, qty: 1 }],
    coupon: 'WELCOME', subtotal: 100, discount: 5, tax: 4.75, total: 99.75
  };
  const result = reports.getGstReconciliation({ orders: [order] });

  assert.equal(result.mismatchCount, 0);
  assert.equal(result.rows[0].ledgerTax, 4.75);
  assert.equal(result.rows[0].invoiceTax, 4.75);
  assert.equal(result.rows[0].ledgerTotal, 99.75);
  assert.equal(result.rows[0].invoiceTotal, 99.75);
  assert.equal(result.rows[0].delta, 0);
  assert.equal(result.rows[0].matched, true);
});
