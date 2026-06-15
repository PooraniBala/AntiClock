> **Epic context:** EPIC-INV · Invoicing & Revenue Tracking

### INV-9 · Story · UI: Invoice form (line items + GST)
- **Points:** 3 **SRS:** IN-001 **Depends on:** INV-7
- **Description:** mirror `form-08-invoice.html` (header, line items table, GST 18%, totals); Cancel→list.
- **AC:** [ ] live totals compute.
- **Unit Tests:** [ ] line item math; [ ] GST; [ ] submit.

## Implementation corrections (found during local testing)
- **Form layout didn't match mockup**: rewrote `InvoiceFormPage.tsx` matching `form-08-invoice.html` — preserved `useFieldArray` line-items logic; added live totals sidebar (subTotal, taxAmount at `taxRate`%, totalAmount); per-row delete hidden when only 1 row.
- **UI-only field**: `paymentTerms` stripped before POST — API only receives `{invoiceNumber, accountId, issueDate, dueDate, taxRate, lineItems, notes}`.
- **Live calculation**: subTotal = sum of qty×unitPrice; taxAmount = subTotal × (taxRate/100); all update on every field change via `watch()`.