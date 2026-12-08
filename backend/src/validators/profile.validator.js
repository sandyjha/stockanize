const { z } = require('zod');

const nullableString = (maxLen) =>
  z.string().trim().max(maxLen).optional().nullable();

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(1).max(150).optional(),
  mobile: z.string().trim().min(5).max(20).optional().nullable(),
  businessName: z.string().trim().min(1).max(200).optional(),
  businessLogoUrl: z.string().trim().max(2000).optional().nullable(),
  contactPerson: z.string().trim().min(1).max(150).optional(),
  businessEmail: z.string().trim().email('Valid business email is required').max(180).optional(),
  businessPhone: z.string().trim().min(5).max(20).optional(),
  businessCategory: nullableString(120),
  category: nullableString(120),
  address: z.string().trim().min(1).max(1000).optional(),
  gstNumber: nullableString(30),
  pan: nullableString(20),
  panNumber: nullableString(20),
  city: nullableString(120),
  state: nullableString(120),
  country: nullableString(120),
  pincode: nullableString(20),
});

module.exports = { updateProfileSchema };