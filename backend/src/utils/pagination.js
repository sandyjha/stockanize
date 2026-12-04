/**
 * Parse & normalize pagination / sorting / search query params.
 * Returns: { page, limit, skip, take, sortBy, sortOrder, search }
 */
function parsePagination(query, {
  defaultLimit = 20,
  maxLimit = 100,
  allowedSortFields = ['createdAt'],
  defaultSortBy = 'createdAt',
  defaultSortOrder = 'desc',
} = {}) {
  let page = parseInt(query.page, 10);
  if (!Number.isFinite(page) || page < 1) page = 1;

  let limit = parseInt(query.limit, 10);
  if (!Number.isFinite(limit) || limit < 1) limit = defaultLimit;
  if (limit > maxLimit) limit = maxLimit;

  let sortBy = String(query.sortBy || defaultSortBy);
  if (!allowedSortFields.includes(sortBy)) sortBy = defaultSortBy;

  let sortOrder = String(query.sortOrder || defaultSortOrder).toLowerCase();
  if (sortOrder !== 'asc' && sortOrder !== 'desc') sortOrder = defaultSortOrder;

  const search = query.search ? String(query.search).trim() : '';

  return {
    page,
    limit,
    skip: (page - 1) * limit,
    take: limit,
    sortBy,
    sortOrder,
    search,
    orderBy: { [sortBy]: sortOrder },
  };
}

module.exports = { parsePagination };
