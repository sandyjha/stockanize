const { z } = require('zod');

const createInventorySchema = z.object({
  productName: z.string().min(1).max(200),
  companyName: z.string().min(1).max(200),
  batchNumber: z.string().min(1).max(100),
  unit: z.string().trim().min(1).max(50).optional().nullable(),
  cartonQuantity: z.coerce.number().int().min(1),
  inDate: z.coerce.date(),
  customerId: z.string().uuid().optional().nullable(),
});

const updateInventorySchema = z.object({
  productName: z.string().min(1).max(200).optional(),
  companyName: z.string().min(1).max(200).optional(),
  batchNumber: z.string().min(1).max(100).optional(),
  unit: z.string().trim().min(1).max(50).optional().nullable(),
  cartonQuantity: z.coerce.number().int().min(1).optional(),
  inDate: z.coerce.date().optional(),
  customerId: z.string().uuid().optional().nullable(),
});

const adjustQuantitySchema = z.object({
  quantity: z.coerce.number().int().min(1),
  reason: z.string().optional().nullable(),
});

const rejectStockSchema = z.object({
  rejectionReason: z.string().min(1).max(500).optional().nullable(),
});

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20).optional(),
  search: z.string().optional(),
  customerId: z.string().uuid().optional(),
  approvalStatus: z.enum(['PENDING_APPROVAL', 'APPROVED', 'REJECTED']).optional(),
  sortBy: z.enum(['createdAt', 'productName', 'inDate', 'availableQuantity']).default('createdAt').optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc').optional(),
});

module.exports = {
  createInventorySchema,
  updateInventorySchema,
  adjustQuantitySchema,
  rejectStockSchema,
  listQuerySchema,
};