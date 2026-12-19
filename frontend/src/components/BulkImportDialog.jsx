import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  Upload,
  Download,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle2,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import client, { apiErrorDetails, apiErrorMessage, downloadAuthenticatedFile } from '@/lib/api';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';

export default function BulkImportDialog({
  open,
  onOpenChange,
  title,
  description,
  templatePath,
  templateFilenameBase = 'template',
  importPath,
  columnsHint = [],
  onDone,
  testIdPrefix = 'bulk-import',
}) {
  const fileRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [validating, setValidating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [validationDetails, setValidationDetails] = useState([]);
  const [preview, setPreview] = useState(null);
  const [importedResult, setImportedResult] = useState(null);

  useEffect(() => {
    if (open) {
      setSelectedFile(null);
      setValidating(false);
      setImporting(false);
      setValidationError('');
      setValidationDetails([]);
      setPreview(null);
      setImportedResult(null);
      if (fileRef.current) fileRef.current.value = '';
    }
  }, [open]);

  async function downloadSample(format) {
    try {
      await downloadAuthenticatedFile(
        templatePath,
        { format },
        `${templateFilenameBase}.${format}`
      );
    } catch (err) {
      toast.error(err.message || 'Failed to download sample template');
    }
  }

  async function runValidation(file) {
    if (!file) return;
    setValidating(true);
    setValidationError('');
    setValidationDetails([]);
    setPreview(null);
    setImportedResult(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await client.post(`${importPath}?dryRun=true`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setPreview(res.data?.data || null);
    } catch (err) {
      const msg = apiErrorMessage(err, 'Validation failed');
      const details = apiErrorDetails(err);
      setValidationError(msg);
      if (Array.isArray(details)) setValidationDetails(details);
    } finally {
      setValidating(false);
    }
  }

  function handleFileChange(e) {
    const file = e.target.files?.[0] || null;
    setSelectedFile(file);
    if (file) {
      runValidation(file);
    } else {
      setPreview(null);
      setValidationError('');
      setValidationDetails([]);
    }
  }

  async function handleImport(e) {
    e.preventDefault();
    if (!selectedFile) {
      toast.error('Please choose a CSV or Excel file');
      return;
    }
    setImporting(true);
    setValidationError('');
    try {
      const fd = new FormData();
      fd.append('file', selectedFile);
      const res = await client.post(importPath, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const data = res.data?.data;
      setImportedResult(data);
      toast.success(
        `Imported ${data?.created ?? 0} of ${data?.total ?? 0} (${data?.skipped ?? 0} skipped, ${data?.failed ?? 0} failed)`
      );
      if (onDone) onDone(data);
    } catch (err) {
      const msg = apiErrorMessage(err, 'Import failed');
      const details = apiErrorDetails(err);
      setValidationError(msg);
      if (Array.isArray(details)) setValidationDetails(details);
      toast.error(msg);
    } finally {
      setImporting(false);
    }
  }

  const activeReport = importedResult || preview;
  const canImport =
    Boolean(selectedFile) &&
    !validating &&
    !importing &&
    !validationError &&
    !importedResult &&
    (preview?.valid ?? 0) > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl bg-white max-h-[88vh] flex flex-col" data-testid={`${testIdPrefix}-dialog`}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold text-[#08205c]">
            <FileSpreadsheet className="w-5 h-5 text-[#1d4ed8]" />
            {title}
          </DialogTitle>
          {description && <DialogDescription className="text-xs text-slate-500">{description}</DialogDescription>}
        </DialogHeader>

        <form onSubmit={handleImport} className="space-y-4 overflow-y-auto pr-1">
          <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#08205c]">1. Download Sample Template</span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => downloadSample('csv')}
                  className="h-8 text-xs bg-white"
                  data-testid={`${testIdPrefix}-sample-csv`}
                >
                  <Download className="w-3.5 h-3.5 mr-1.5" /> Sample CSV
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => downloadSample('xlsx')}
                  className="h-8 text-xs bg-white"
                  data-testid={`${testIdPrefix}-sample-xlsx`}
                >
                  <Download className="w-3.5 h-3.5 mr-1.5" /> Sample Excel (.xlsx)
                </Button>
              </div>
            </div>
            {columnsHint.length > 0 && (
              <div className="text-[11px] text-slate-500">
                Columns: <span className="font-mono text-[#08205c]">{columnsHint.join(', ')}</span>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-slate-700">2. Upload CSV or Excel File (.csv, .xlsx, .xls)*</Label>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
              onChange={handleFileChange}
              className="mt-1 block w-full text-xs text-slate-700 file:mr-3 file:py-2 file:px-4 file:rounded-md file:border file:border-blue-200 file:text-xs file:font-medium file:bg-blue-50 file:text-[#1d4ed8] file:hover:bg-blue-100 file:cursor-pointer"
              data-testid={`${testIdPrefix}-file`}
            />
          </div>

          {validating && (
            <div className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50/60 px-3.5 py-2.5 text-xs text-[#08205c]">
              <Loader2 className="w-4 h-4 animate-spin text-[#1d4ed8]" />
              Validating file headers and rows…
            </div>
          )}

          {validationError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 space-y-1.5" data-testid={`${testIdPrefix}-error`}>
              <div className="flex items-start gap-2 font-semibold">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{validationError}</span>
              </div>
              {validationDetails.length > 0 && (
                <ul className="list-disc pl-6 space-y-0.5 text-rose-700">
                  {validationDetails.map((d, idx) => (
                    <li key={idx}>{d.message || d.field}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeReport && (
            <div className="rounded-lg border border-blue-100 bg-blue-50/40 p-3.5 space-y-3" data-testid={`${testIdPrefix}-result`}>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <div className="flex flex-wrap items-center gap-3">
                  <span>Total: <strong>{activeReport.total}</strong></span>
                  {importedResult ? (
                    <span className="text-emerald-700">Created: <strong>{activeReport.created}</strong></span>
                  ) : (
                    <span className="text-emerald-700">Valid: <strong>{activeReport.valid}</strong></span>
                  )}
                  <span className="text-amber-700">Skipped (Existing): <strong>{activeReport.skipped}</strong></span>
                  <span className="text-rose-700">Errors: <strong>{activeReport.failed}</strong></span>
                </div>
                {!importedResult && activeReport.failed === 0 && activeReport.valid > 0 && (
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-sans font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Ready to import
                  </span>
                )}
              </div>

              {activeReport.errors?.length > 0 && (
                <div className="border border-rose-200 rounded-md bg-white overflow-hidden">
                  <div className="bg-rose-50 px-3 py-1.5 text-[11px] font-semibold text-rose-800 flex items-center gap-1.5 border-b border-rose-200">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                    Validation Errors ({activeReport.errors.length})
                  </div>
                  <div className="max-h-44 overflow-y-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-blue-50/70 text-[10px] uppercase text-[#08205c] border-b border-blue-100 sticky top-0">
                        <tr>
                          <th className="px-3 py-1.5 w-16">Row</th>
                          <th className="px-3 py-1.5 w-32">Field</th>
                          <th className="px-3 py-1.5">Error</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-blue-100">
                        {activeReport.errors.map((err, i) => (
                          <tr key={i} className="text-rose-700">
                            <td className="px-3 py-1.5 font-mono font-semibold">#{err.row}</td>
                            <td className="px-3 py-1.5 font-mono text-[11px] text-slate-700">{err.field || '—'}</td>
                            <td className="px-3 py-1.5">{err.message}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeReport.skippedRows?.length > 0 && (
                <div className="border border-amber-200 rounded-md bg-white overflow-hidden">
                  <div className="bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-800 border-b border-amber-200">
                    Skipped Existing Rows ({activeReport.skippedRows.length})
                  </div>
                  <div className="max-h-28 overflow-y-auto px-3 py-1.5 text-[11px] text-amber-900 space-y-0.5">
                    {activeReport.skippedRows.slice(0, 20).map((s, i) => (
                      <div key={i}>
                        <span className="font-mono font-semibold">Row #{s.row}</span> ({s.name}): {s.message}
                      </div>
                    ))}
                    {activeReport.skippedRows.length > 20 && (
                      <div className="text-slate-500">…and {activeReport.skippedRows.length - 20} more</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          <DialogFooter className="pt-2 border-t border-blue-100">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {importedResult ? 'Close' : 'Cancel'}
            </Button>
            {!importedResult && (
              <Button
                type="submit"
                disabled={!canImport}
                className="bg-[#1d4ed8] hover:bg-[#1e40af] text-white gap-1.5"
                data-testid={`${testIdPrefix}-submit`}
              >
                {importing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                {preview?.valid > 0
                  ? preview.failed > 0
                    ? `Import ${preview.valid} valid row${preview.valid === 1 ? '' : 's'}`
                    : `Import ${preview.valid} row${preview.valid === 1 ? '' : 's'}`
                  : 'Import'}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
