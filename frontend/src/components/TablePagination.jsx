import React from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';

const fmt = (n) => Number(n ?? 0).toLocaleString('en-IN');

const pageList = (page, count) => {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i + 1);
  const nums = Array.from(new Set([1, count, page - 1, page, page + 1]))
    .filter((n) => n >= 1 && n <= count)
    .sort((a, b) => a - b);
  const out = [];
  nums.forEach((n, i) => {
    if (i && n - nums[i - 1] > 1) out.push('…');
    out.push(n);
  });
  return out;
};

export default function TablePagination({
  page,
  pageCount,
  total,
  pageSize,
  shown,
  onPage,
  onPageSize,
  pageSizeOptions = [10, 20, 50, 100],
  sizeLabel = 'Rows per page',
  className = '',
  testId = 'table-pagination',
}) {
  const safeCount = Math.max(1, pageCount || 1);
  const safePage = Math.min(Math.max(1, page || 1), safeCount);
  const from = shown === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const to = (safePage - 1) * pageSize + shown;

  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-blue-100 bg-blue-50/40 text-xs text-slate-600',
        className
      )}
      data-testid={testId}
    >
      <div className="flex flex-wrap items-center gap-4">
        <span>
          {total != null ? (
            <>
              Showing <strong className="text-[#08205c]">{from}–{to}</strong> of{' '}
              <strong className="text-[#08205c]">{fmt(total)}</strong>
            </>
          ) : (
            <>
              Page <strong className="text-[#08205c]">{safePage}</strong> of{' '}
              <strong className="text-[#08205c]">{safeCount}</strong>
            </>
          )}
        </span>
        {onPageSize && (
          <div className="flex items-center gap-2">
            <span>{sizeLabel}</span>
            <Select value={String(pageSize)} onValueChange={(v) => onPageSize(Number(v))}>
              <SelectTrigger className="h-8 w-[76px] text-xs bg-white" data-testid={`${testId}-size`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white">
                {pageSizeOptions.map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={safePage <= 1}
          onClick={() => onPage(safePage - 1)}
          className="h-8 px-3 text-xs"
          data-testid={`${testId}-prev`}
        >
          Previous
        </Button>
        {pageList(safePage, safeCount).map((p, i) =>
          p === '…' ? (
            <span key={`gap-${i}`} className="px-1.5 text-slate-400">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPage(p)}
              aria-current={p === safePage ? 'page' : undefined}
              className={`h-8 min-w-8 px-2 rounded-md border text-xs font-semibold ${
                p === safePage
                  ? 'bg-[#1d4ed8] text-white border-[#1d4ed8] shadow-sm'
                  : 'bg-white border-blue-200 text-slate-700 hover:bg-blue-50 hover:text-[#1d4ed8]'
              }`}
              data-testid={`${testId}-page-${p}`}
            >
              {p}
            </button>
          )
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={safePage >= safeCount}
          onClick={() => onPage(safePage + 1)}
          className="h-8 px-3 text-xs"
          data-testid={`${testId}-next`}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
