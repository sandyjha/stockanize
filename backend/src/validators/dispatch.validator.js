const { z } = require('zod');

const dispatchItemSchema = z.object({
  inventoryId: z.string().uuid(),
  requestedQuantity: z.coerce.number().int().min(1),
});

const createDispatchSchema = z.object({
  items: z.array(dispatchItemSchema).min(1, 'At least one item is required'),
  notes: z.string().optional().nullable(),
  dispatchLocation: z.string().optional().nullable(),
  requestedDispatchDate: z.coerce.date().optional(),
  dispatchDate: z.coerce.date().optional(),
  customerInvoiceNumber: z.string().max(100).optional().nullable(),
  dispatchInvoiceNumber: z.string().max(100).optional().nullable(), // <-- ADDED
  invoiceNumber: z.string().max(100).optional().nullable(),
});

const updateDispatchSchema = z.object({
  items: z.array(dispatchItemSchema).min(1).optional(),
  notes: z.string().optional().nullable(),
  dispatchLocation: z.string().optional().nullable(),
  requestedDispatchDate: z.coerce.date().optional(),
  dispatchDate: z.coerce.date().optional(),
  customerInvoiceNumber: z.string().max(100).optional().nullable(),
  dispatchInvoiceNumber: z.string().max(100).optional().nullable(), // <-- ADDED
  invoiceNumber: z.string().max(100).optional().nullable(),
});

const cancelDispatchSchema = z.object({
  cancellationNote: z.string().min(1).max(500),
});

const rejectSchema = z.object({
  rejectionReason: z.string().min(1).max(500),
});

const approveSchema = z.object({
  dispatchDate: z.coerce.date().optional(),
});

const bulkApproveSchema = z.object({
  ids: z.array(z.string().uuid()).min(1, 'Select at least one dispatch request').max(100),
  dispatchDate: z.coerce.date().optional(),
});

const bulkRejectSchema = z.object({
  ids: z.array(z.string().uuid()).min(1, 'Select at least one dispatch request').max(100),
  rejectionReason: z.string().trim().min(1, 'Rejection reason is required').max(500),
});

const completeSchema = z.object({
  additionalCharges: z.array(z.object({
    name: z.string().min(1).max(200),
    amount: z.coerce.number().nonnegative(),
  })).optional(),
  gstPercent: z.coerce.number().nonnegative().optional(),
  dispatchDate: z.coerce.date().optional(),
  dispatchInvoiceNumber: z.string().max(100).optional().nullable(), // <-- ADDED (optional on completion)
});
const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20).optional(),
  search: z.string().optional(),
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'COMPLETED', 'CANCELLED']).optional(),
  customerId: z.string().uuid().optional(),
  sortBy: z.enum(['createdAt', 'requestedAt', 'status']).default('createdAt').optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc').optional(),
});

module.exports = {
  createDispatchSchema,
  updateDispatchSchema,
  cancelDispatchSchema,
  rejectSchema,
  approveSchema,
  bulkApproveSchema,
  bulkRejectSchema,
  completeSchema,
  listQuerySchema,
};
