-- Partial payments now keep the invoice UNPAID until the balance reaches zero.
UPDATE "Invoice" SET "status" = 'UNPAID' WHERE "status" = 'PARTIALLY_PAID';
