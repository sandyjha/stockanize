const { z } = require('zod');

const editAdditionalChargesSchema = z.object({
  additionalCharges: z.array(z.object({
    name: z.string().min(1).max(200),
    amount: z.coerce.number().nonnegative(),
  })),
  gstPercent: z.coerce.number().nonnegative().optional(),
});

const markPaidSchema = z.object({
  paymentReference: z.string().optional().nullable(),
  method: z.string().optional().nullable(),
  amount: z.coerce.number().nonnegative().optional(),
  paidAt: z.coerce.date().optional(),
});

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20).optional(),
  search: z.string().optional(),
  status: z.enum(['UNPAID', 'PAID', 'CANCELLED']).optional(),
  customerId: z.string().uuid().optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  sortBy: z.enum(['createdAt', 'issueDate', 'grandTotal', 'status']).default('createdAt').optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc').optional(),
});

module.exports = { editAdditionalChargesSchema, markPaidSchema, listQuerySchema };
