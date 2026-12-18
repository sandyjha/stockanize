const { z } = require('zod');

const phone = z.string().min(5).max(20);

const createWarehouseSchema = z.object({
  name: z.string().min(1).max(200),
  logoUrl: z.string().url().optional().nullable(),
  contactPersonName: z.string().min(1).max(200),
  email: z.string().email(),
  mobile: phone,
  alternateContactNumber: phone.optional().nullable(),
  address: z.string().min(1).max(500),
  freeTrialEnabled: z.boolean().optional().default(false),
  trialStartDate: z.coerce.date().optional().nullable(),
  trialEndDate: z.coerce.date().optional().nullable(),
  membershipStartDate: z.coerce.date().optional().nullable(),
  membershipEndDate: z.coerce.date().optional().nullable(),
  // Profile fields (optional)
  gstNumber: z.string().optional().nullable(),
  panNumber: z.string().optional().nullable(),
  companyName: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  state: z.string().optional().nullable(),
  country: z.string().optional().nullable(),
  pincode: z.string().optional().nullable(),
});

const updateWarehouseSchema = createWarehouseSchema.partial().extend({
  email: z.string().email().optional(),
  name: z.string().min(1).max(200).optional(),
  contactPersonName: z.string().min(1).max(200).optional(),
  mobile: phone.optional(),
  address: z.string().min(1).max(500).optional(),
});

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20).optional(),
  search: z.string().optional(),
  status: z.enum(['ACTIVE', 'DISABLED']).optional(),
  sortBy: z.enum(['createdAt', 'name', 'status']).default('createdAt').optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc').optional(),
});

module.exports = { createWarehouseSchema, updateWarehouseSchema, listQuerySchema };
