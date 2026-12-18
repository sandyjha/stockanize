const { z } = require('zod');

const setCostSchema = z.object({
  costPerCustomer: z.coerce.number().nonnegative(),
});

const generateInvoicesSchema = z.object({
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
  warehouseId: z.string().uuid().optional(),
});

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20).optional(),
  status: z.enum(['UNPAID', 'PAID']).optional(),
  warehouseId: z.string().uuid().optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  sortBy: z.enum(['createdAt', 'billingYear', 'billingMonth', 'amount']).default('createdAt').optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc').optional(),
});

const markPaidSchema = z.object({
  method: z.enum(['BANK_TRANSFER', 'UPI', 'CASH', 'CHEQUE', 'OTHER']).optional().nullable(),
  reference: z.string().max(150).optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
});

module.exports = { setCostSchema, generateInvoicesSchema, listQuerySchema, markPaidSchema };
