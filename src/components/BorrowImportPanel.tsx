import React, { useState, useRef } from "react";
import { Upload, FileCode, CheckCircle2, AlertCircle, RefreshCw, X } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "react-hot-toast";
import { api } from "../services/api";

interface BorrowImportPanelProps {
  onImportSuccess: () => void;
  onClose?: () => void;
}

export const BorrowImportPanel: React.FC<BorrowImportPanelProps> = ({ onImportSuccess, onClose }) => {
  const [dragActive, setDragActive] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<"idle" | "parsing" | "syncing" | "success" | "error">("idle");
  const [progress, setProgress] = useState(0);
  const [progressText, setProgressText] = useState("");
  const [importResult, setImportResult] = useState<{ importedCount: number; errors: string[] | null } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const triggerFileSelect = () => {
    fileInputRef.current?.click();
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const processCsvFile = async (file: File) => {
    if (!file.name.endsWith(".csv")) {
      toast.error("Please select a valid .csv file");
      return;
    }

    setUploadStatus("parsing");
    setProgress(15);
    setProgressText("Reading file from client file-system...");

    const reader = new FileReader();
    reader.onload = async (event) => {
      const csvText = event.target?.result as string;
      if (!csvText || !csvText.trim()) {
        toast.error("The selected file is empty!");
        setUploadStatus("idle");
        return;
      }

      // Progress animation
      setProgress(45);
      setProgressText("Parsing relational rows & columns...");

      setTimeout(async () => {
        setProgress(75);
        setProgressText("Submitting to secure server backend validation engines...");

        try {
          const res = await api.borrow.importCsv(csvText);
          setProgress(100);
          setProgressText("Rebuilding library analytics and ledger indexes...");

          setTimeout(() => {
            setUploadStatus("success");
            setImportResult({
              importedCount: res.importedCount,
              errors: res.errors
            });
            if (res.importedCount > 0) {
              toast.success(`Successfully imported ${res.importedCount} borrow logs`);
              onImportSuccess();
            } else {
              toast("Import finished with zero new records.");
            }
          }, 600);
        } catch (err: any) {
          setUploadStatus("error");
          setImportResult({
            importedCount: 0,
            errors: [err.message || "Failed to parse records on backend database."]
          });
          toast.error(err.message || "Import verification failed");
        }
      }, 500);
    };

    reader.onerror = () => {
      setUploadStatus("error");
      toast.error("Failed to read file on student client disk.");
    };

    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processCsvFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processCsvFile(e.target.files[0]);
    }
  };

  const resetImporter = () => {
    setUploadStatus("idle");
    setProgress(0);
    setProgressText("");
    setImportResult(null);
  };

  return (
    <div className="bg-white border border-slate-150 rounded-3xl p-6 shadow-sm max-w-2xl mx-auto space-y-6 text-left">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div>
          <h3 className="font-sans font-black text-slate-900 text-base flex items-center gap-2">
            <FileCode className="w-5 h-5 text-indigo-500" />
            Borrow Transaction Batch CSV Importer
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">Import historical logs, retroactively calculate late payments, and verify loans in real-time.</p>
        </div>
        {onClose && (
          <button 
            onClick={onClose}
            className="p-1 px-2.5 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-lg text-xs font-bold transition hover:scale-105"
          >
            Collapse
          </button>
        )}
      </div>

      <AnimatePresence mode="wait">
        {uploadStatus === "idle" && (
          <motion.div
            key="idle-panel"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-4"
          >
            {/* Drag & Drop Area */}
            <div
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              onClick={triggerFileSelect}
              className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center space-y-3 ${
                dragActive
                  ? "border-indigo-500 bg-indigo-50/30 ring-4 ring-indigo-50"
                  : "border-slate-200 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-300"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="p-4 bg-indigo-50 text-indigo-600 rounded-full">
                <Upload className="w-6 h-6 animate-bounce" />
              </div>
              <div>
                <span className="block text-xs font-bold text-slate-800">Drag and drop your borrow_logs.csv here</span>
                <span className="block text-[11px] text-slate-400 mt-1">or click on this pane to locate on your system</span>
              </div>
              <span className="px-2.5 py-1 bg-white border border-slate-200 text-[10px] font-bold uppercase rounded-lg shadow-sm">
                Choose file
              </span>
            </div>

            {/* Template Card Info */}
            <div className="bg-slate-50 border border-slate-150 p-4 rounded-xl space-y-2.5">
              <span className="inline-block text-[10px] font-bold text-slate-500 font-mono uppercase tracking-widest">
                CSV Layout Structure (6 Columns):
              </span>
              <pre className="text-[10.5px] font-mono p-2 bg-slate-900 text-slate-200 rounded-lg overflow-x-auto select-all leading-relaxed">
                member_email,book_title,borrow_date,due_date,actual_return_date,status
              </pre>
              <div className="text-[10px] text-slate-500 space-y-1 leading-normal font-sans">
                <span className="block font-bold">Import requirements:</span>
                <span className="block">• <span className="underline">member_email</span> & <span className="underline">book_title</span> must match active records registered in search indexes.</span>
                <span className="block">• <span className="underline">borrow_date</span> & <span className="underline">due_date</span> must use <code className="bg-slate-250 p-0.5 rounded px-1 text-slate-700">YYYY-MM-DD</code> format.</span>
                <span className="block">• <span className="underline">actual_return_date</span> can be blank for open leases.</span>
                <span className="block">• Fine values are calculated automatically against policies based on delay tenure.</span>
              </div>
            </div>
          </motion.div>
        )}

        {(uploadStatus === "parsing" || uploadStatus === "syncing") && (
          <motion.div
            key="parsing-panel"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className="py-12 flex flex-col items-center justify-center space-y-4"
          >
            <RefreshCw className="w-8 h-8 text-indigo-500 animate-spin" />
            <div className="text-center space-y-2 max-w-sm">
              <p className="text-xs font-black text-slate-800">{progressText}</p>
              <p className="text-[10px] text-slate-400 font-mono">Completed: {progress}%</p>
              {/* Progress Bar Container */}
              <div className="w-48 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-350" 
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          </motion.div>
        )}

        {(uploadStatus === "success" || uploadStatus === "error") && (
          <motion.div
            key="result-panel"
            className="space-y-4 animate-in fade-in zoom-in duration-200"
          >
            {uploadStatus === "success" ? (
              <div className="p-4 bg-emerald-50 border border-emerald-150 rounded-2xl flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-emerald-900">Batch Import Finalized Success</h4>
                  <p className="text-[11px] text-emerald-700 mt-1">
                    Successfully loaded <strong>{importResult?.importedCount}</strong> new borrow logs directly into core ledger records tables.
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-4 bg-rose-50 border border-rose-150 rounded-2xl flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-rose-900">Batch Import Aborted</h4>
                  <p className="text-[11px] text-rose-700 mt-1">
                    System halted transaction insertions due to unparseable values or logic constraints.
                  </p>
                </div>
              </div>
            )}

            {/* Warn or error list logger */}
            {importResult?.errors && importResult.errors.length > 0 && (
              <div className="space-y-2">
                <span className="text-[10px] uppercase font-mono tracking-wider font-bold text-slate-400">
                  CSV Parser Diagnostics & Alerts Warning Logs ({importResult.errors.length}):
                </span>
                <div className="max-h-40 overflow-y-auto bg-slate-900 text-slate-200 border border-slate-800 p-3.5 rounded-xl font-mono text-[10px] space-y-1.5 leading-normal select-all">
                  {importResult.errors.map((err, idx) => (
                    <div key={idx} className="flex gap-2 text-amber-400">
                      <span className="text-indigo-400 shrink-0">[{idx + 1}]</span>
                      <span>{err}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={resetImporter}
                className="px-4 py-2 hover:bg-slate-50 text-slate-600 text-[11px] font-bold rounded-lg border border-slate-200 transition"
              >
                Upload another file
              </button>
              {onClose && (
                <button
                  onClick={onClose}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-950 text-white text-[11px] font-bold rounded-lg transition"
                >
                  Close panel
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
