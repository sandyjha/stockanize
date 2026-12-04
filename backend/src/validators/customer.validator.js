const { z } = require('zod');

const phone = z.string().min(5).max(20);

const createCustomerSchema = z.object({
  businessName: z.string().min(1).max(200),
  businessLogoUrl: z.string().url().optional().nullable(),
  contactPerson: z.string().min(1).max(200),
  businessEmail: z.string().email(),
  businessPhone: phone,
  businessCategory: z.string().optional().nullable(),
  address: z.string().min(1).max(500),
  perCartonPerDayRate: z.coerce.number().nonnegative(),
  // Optional profile fields
  gstNumber: z.string().optional().nullable(),
  panNumber: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  state: z.string().optional().nullable(),
  country: z.string().optional().nullable(),
  pincode: z.string().optional().nullable(),
});

const updateCustomerSchema = createCustomerSchema.partial();

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20).optional(),
  search: z.string().optional(),
  status: z.enum(['ACTIVE', 'DISABLED']).optional(),
  sortBy: z.enum(['createdAt', 'businessName', 'status']).default('createdAt').optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc').optional(),
});

module.exports = { createCustomerSchema, updateCustomerSchema, listQuerySchema };
