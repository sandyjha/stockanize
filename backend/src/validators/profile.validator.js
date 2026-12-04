const { z } = require('zod');

const updateProfileSchema = z.object({
  fullName: z.string().min(1).max(150).optional(),
  mobile: z.string().min(5).max(20).optional().nullable(),
});

module.exports = { updateProfileSchema };
