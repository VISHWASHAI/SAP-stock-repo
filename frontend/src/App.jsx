import { useState, useRef, useCallback } from 'react';
import { processExcelClientSide } from './utils/excelProcessor';

// Step indicator
function StepBadge({ number, label, active, done }) {
  return (
    <div className="flex items-center gap-2">
      <div
        className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-300
          ${done  ? 'bg-green-500 text-white'  : ''}
          ${active && !done ? 'bg-blue-600 text-white shadow-lg shadow-blue-200' : ''}
          ${!active && !done ? 'bg-gray-200 text-gray-400' : ''}
        `}
      >
        {done ? '✓' : number}
      </div>
      <span className={`text-sm font-medium ${active ? 'text-blue-700' : done ? 'text-green-600' : 'text-gray-400'}`}>
        {label}
      </span>
    </div>
  );
}

// Progress bar
function ProgressBar({ percent }) {
  return (
    <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
      <div
        className="h-2 rounded-full bg-gradient-to-r from-blue-500 to-blue-700 transition-all duration-300"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

export default function App() {
  const [step, setStep] = useState(1); // 1 | 2 | 3
  const [file, setFile] = useState(null);
  const [uploadedName, setUploadedName] = useState(''); // original filename
  const [outputFilename, setOutput] = useState(''); // Object URL for download
  const [uploadPct, setUploadPct] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [status, setStatus] = useState(''); // user-facing progress message
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const fileInputRef = useRef(null);

  // File selection helpers
  const acceptFile = useCallback((f) => {
    if (!f) return;
    if (!f.name.endsWith('.xlsx')) {
      setError('Only .xlsx files are accepted.');
      return;
    }
    setError('');
    setFile(f);
    setStep(1);
    setUploadedName('');
    setOutput('');
    setUploadPct(0);
    setStatus(`Ready: ${f.name}`);
  }, []);

  const onDrop = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
    const f = e.dataTransfer.files[0];
    acceptFile(f);
  }, [acceptFile]);

  const onDragOver = (e) => { e.preventDefault(); setIsDragging(true); };
  const onDragLeave = () => setIsDragging(false);

  const onFileInputChange = (e) => acceptFile(e.target.files[0]);

  // Upload handler (simulated/client-side only)
  const handleUpload = async () => {
    if (!file) { setError('Please select a file first.'); return; }
    setLoading(true);
    setError('');
    setStatus('Preparing file…');
    setUploadPct(0);

    const interval = setInterval(() => {
      setUploadPct((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          setUploadedName(file.name);
          setStep(2);
          setLoading(false);
          setStatus(`Ready to format: ${file.name}`);
          return 100;
        }
        return prev + 25;
      });
    }, 100);
  };

  // Process handler (runs completely in browser)
  const handleProcess = async () => {
    if (!file) { setError('No file selected to process.'); return; }
    setLoading(true);
    setError('');
    setStatus('Processing Excel…');
    try {
      const processedBlob = await processExcelClientSide(file, setStatus);
      const localUrl = URL.createObjectURL(processedBlob);
      setOutput(localUrl);
      setStatus('Processing complete! Download your file below.');
      setStep(3);
    } catch (err) {
      console.error(err);
      setError(err?.message || 'Processing failed.');
    } finally {
      setLoading(false);
    }
  };

  // Reset
  const handleReset = () => {
    if (outputFilename && outputFilename.startsWith('blob:')) {
      URL.revokeObjectURL(outputFilename);
    }
    setStep(1);
    setFile(null);
    setUploadedName('');
    setOutput('');
    setUploadPct(0);
    setStatus('');
    setError('');
    setLoading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 flex flex-col">

      {/* Header */}
      <header className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-3xl mx-auto px-6 py-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center">
            <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414A1 1 0 0119 9.414V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <div>
            <h1 className="text-lg font-bold text-gray-900 leading-tight">SAP Stock Formatter</h1>
            <p className="text-xs text-gray-500">100% browser-based · no server required</p>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 max-w-3xl mx-auto w-full px-6 py-8 flex flex-col gap-6">

        {/* Step indicators */}
        <div className="flex items-center gap-4">
          <StepBadge number="1" label="Select File"    active={step === 1} done={step > 1} />
          <div className="flex-1 h-px bg-gray-200" />
          <StepBadge number="2" label="Process Excel"  active={step === 2} done={step > 2} />
          <div className="flex-1 h-px bg-gray-200" />
          <StepBadge number="3" label="Download"       active={step === 3} done={false}    />
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">

          {/* Step 1: Upload */}
          {step === 1 && (
            <div>
              <div className="px-6 pt-6 pb-2">
                <h2 className="font-semibold text-gray-800 text-base mb-1">Upload SAP Excel File</h2>
                <p className="text-xs text-gray-500">
                  Accepted format: <span className="font-mono bg-gray-100 px-1 rounded">.xlsx</span>.
                  Must contain columns: <em>Material, Storage Bin, Total Stock</em>.
                </p>
              </div>

              {/* Drop zone */}
              <div className="px-6 py-4">
                <div
                  id="drop-zone"
                  onDrop={onDrop}
                  onDragOver={onDragOver}
                  onDragLeave={onDragLeave}
                  onClick={() => !loading && fileInputRef.current?.click()}
                  className={`
                    border-2 border-dashed rounded-xl p-10 flex flex-col items-center justify-center gap-3
                    transition-all duration-200 select-none
                    ${loading ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}
                    ${isDragging
                      ? 'border-blue-500 bg-blue-50'
                      : file
                      ? 'border-green-400 bg-green-50'
                      : 'border-gray-300 bg-gray-50 hover:border-blue-400 hover:bg-blue-50'}
                  `}
                >
                  {file ? (
                    <>
                      <svg className="w-10 h-10 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                          d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <p className="text-sm font-medium text-green-700">{file.name}</p>
                      <p className="text-xs text-gray-400">{(file.size / 1024).toFixed(1)} KB · Click to change</p>
                    </>
                  ) : (
                    <>
                      <svg className="w-10 h-10 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                          d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                      </svg>
                      <p className="text-sm font-medium text-gray-600">
                        {isDragging ? 'Drop it here!' : 'Drag & drop your .xlsx file'}
                      </p>
                      <p className="text-xs text-gray-400">or click to browse</p>
                    </>
                  )}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx"
                  className="hidden"
                  onChange={onFileInputChange}
                  id="file-input"
                  disabled={loading}
                />
              </div>

              {/* Upload progress */}
              {loading && (
                <div className="px-6 pb-2">
                  <ProgressBar percent={uploadPct} />
                  <p className="text-xs text-gray-400 mt-1">{uploadPct}% loaded</p>
                </div>
              )}

              <div className="px-6 pb-6">
                <button
                  id="upload-btn"
                  onClick={handleUpload}
                  disabled={!file || loading}
                  className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed
                             text-white text-sm font-semibold transition-colors duration-200 shadow-sm"
                >
                  {loading ? 'Preparing…' : 'Next Step'}
                </button>
              </div>
            </div>
          )}

          {/* Step 2: Process */}
          {step === 2 && (
            <div className="px-6 py-6 flex flex-col gap-4">
              <div className="flex items-center gap-3 p-4 rounded-xl bg-blue-50 border border-blue-100">
                <svg className="w-6 h-6 text-blue-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414A1 1 0 0119 9.414V19a2 2 0 01-2 2z" />
                </svg>
                <div>
                  <p className="text-sm font-semibold text-blue-800">{uploadedName}</p>
                  <p className="text-xs text-blue-500">Ready to format locally</p>
                </div>
              </div>

              <div className="bg-gray-50 rounded-xl p-4 text-xs text-gray-600 space-y-1 border border-gray-100">
                <p className="font-semibold text-gray-700 mb-2">What will happen (completely offline):</p>
                <p>✦ Extract <strong>Material</strong>, <strong>Storage Bin</strong>, <strong>Total Stock</strong> columns</p>
                <p>✦ Rename <em>Total Stock</em> → <strong>System Stock</strong></p>
                <p>✦ Add 10 blank columns for manual entry (Reel ID … Remarks)</p>
                <p>✦ Apply colour-coded merged headers &amp; bold formatting</p>
                <p>✦ Generate a formatted <strong>.xlsx</strong> download file</p>
              </div>

              {loading && (
                <div className="flex items-center gap-3">
                  <svg className="w-5 h-5 text-blue-500 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  <span className="text-sm text-blue-700">{status || 'Processing Excel file…'}</span>
                </div>
              )}

              <div className="flex gap-3">
                <button
                  id="back-btn"
                  onClick={handleReset}
                  disabled={loading}
                  className="flex-1 py-2.5 rounded-lg border border-gray-300 text-gray-600 text-sm font-medium
                             hover:bg-gray-50 transition-colors disabled:opacity-40"
                >
                  ← Back
                </button>
                <button
                  id="process-btn"
                  onClick={handleProcess}
                  disabled={loading}
                  className="flex-2 flex-grow py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40
                             text-white text-sm font-semibold transition-colors shadow-sm"
                >
                  {loading ? 'Processing…' : 'Process Excel →'}
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Download */}
          {step === 3 && (
            <div className="px-6 py-6 flex flex-col gap-4">
              <div className="flex flex-col items-center gap-3 py-6">
                <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
                  <svg className="w-8 h-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <h2 className="text-lg font-bold text-gray-800">File Ready!</h2>
                <p className="text-sm text-gray-500 text-center max-w-xs">
                  Your formatted Excel has been generated entirely in your browser.
                </p>
              </div>

              <a
                id="download-link"
                href={outputFilename}
                download={`processed_${uploadedName || 'stock.xlsx'}`}
                className="flex items-center justify-center gap-2 py-3 rounded-xl bg-green-600 hover:bg-green-700
                           text-white text-sm font-semibold transition-colors shadow-md"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                Download Excel
              </a>

              <button
                id="reset-btn"
                onClick={handleReset}
                className="py-2.5 rounded-xl border border-gray-200 text-gray-500 text-sm font-medium
                           hover:bg-gray-50 transition-colors"
              >
                Process Another File
              </button>
            </div>
          )}
        </div>

        {/* Status / error messages */}
        {status && !error && step < 3 && (
          <p className="text-xs text-gray-500 text-center">{status}</p>
        )}
        {error && (
          <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
            <svg className="w-4 h-4 text-red-500 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-xs text-red-700">{error}</p>
          </div>
        )}

        {/* Column mapping reference */}
        <details className="bg-white border border-gray-200 rounded-xl shadow-sm">
          <summary className="px-5 py-3 text-sm font-medium text-gray-700 cursor-pointer select-none">
            📋 Output Column Reference
          </summary>
          <div className="px-5 pb-4 overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse mt-2">
              <thead>
                <tr className="bg-gray-50">
                  <th className="border border-gray-200 px-3 py-1.5 font-semibold text-gray-600">Column</th>
                  <th className="border border-gray-200 px-3 py-1.5 font-semibold text-gray-600">Header</th>
                  <th className="border border-gray-200 px-3 py-1.5 font-semibold text-gray-600">Source</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['A', 'Material',       'SAP', true],
                  ['B', 'Storage Bin',    'SAP', true],
                  ['C', 'System Stock',   'SAP (renamed)', true],
                  ['D', 'Reel ID',        'Manual', false],
                  ['E', 'Modi QR Code',   'Manual', false],
                  ['F', 'Supplier/MFR',   'Manual', false],
                  ['G', 'LOT',            'Manual', false],
                  ['H', 'DC',             'Manual', false],
                  ['I', 'SPQ',            'Manual', false],
                  ['J', 'No of Reel/pack','Manual', false],
                  ['K', 'Total Qty',      'Manual', false],
                  ['L', 'Remarks',        'Manual', false],
                  ['M', 'Add-Option',     'Manual', false],
                ].map(([col, header, source, isSap]) => (
                  <tr key={col} className="hover:bg-gray-50">
                    <td className="border border-gray-200 px-3 py-1.5 font-mono text-gray-500">{col}</td>
                    <td className="border border-gray-200 px-3 py-1.5 font-medium text-gray-800">{header}</td>
                    <td className="border border-gray-200 px-3 py-1.5">
                      <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${isSap ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                        {source}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </main>

      {/* Footer */}
      <footer className="text-center py-4 text-xs text-gray-400 border-t border-gray-100">
        SAP Stock Formatter · 100% browser-based · Your data never leaves your device
      </footer>
    </div>
  );
}
