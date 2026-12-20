import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UploadCloud, Check, RefreshCw, Cpu, BrainCircuit } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { useToast } from '../components/ui/useToast';
import { Input, Select } from '../components/ui/Input';
import { api } from '../services/api';

export const ReceiptUpload = ({ addExpense, currency }) => {
  const navigate = useNavigate();
  const toast = useToast();

  const [dragActive, setDragActive] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);
  
  // Scanning state machine
  const [scanStatus, setScanStatus] = useState('idle'); // idle | uploading | scanning | completed
  const [uploadProgress, setUploadProgress] = useState(0);
  const [parsedData, setParsedData] = useState(null);
  const [rawOcrText, setRawOcrText] = useState('');


  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const processFile = async (file) => {
    setPreviewUrl(URL.createObjectURL(file));
    
    setScanStatus('uploading');
    setUploadProgress(30);
    
    try {
      setUploadProgress(70);
      const data = await api.uploadReceipt(file);
      setUploadProgress(100);
      
      setScanStatus('completed');
      setParsedData({
        vendor: data.parsed_data.merchant,
        amount: data.parsed_data.amount ?? '',
        category: data.parsed_data.category,
        date: data.parsed_data.date,
        notes: data.parsed_data.description || "Uploaded receipt ledger entry",
      });
      
      setRawOcrText(data.receipt.extracted_text);
      if (data.parsed_data.amount == null) {
        toast.warning("Enter the receipt total before saving.");
      } else {
        toast.success("Review the scan before saving.");
      }
    } catch (error) {
      console.error(error);
      toast.error(error.message || "Scanning failed. Please try again.");
      resetScanner();
    }
  };


  const [saving, setSaving] = useState(false);
  const confirmParsedExpense = async () => {
    if (saving) return;
    if (!parsedData.vendor.trim() || !parsedData.date || !(Number(parsedData.amount) > 0)) {
      toast.error('Check the merchant, date and amount.');
      return;
    }
    setSaving(true);
    try {
      await addExpense(parsedData);
      toast.success('Expense saved');
      navigate('/dashboard');
    } catch (error) {
      toast.error(error.message || 'Could not save expense');
      setSaving(false);
    }
  };

  React.useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const changeField = field => event => {
    const value = event.target.value;
    setParsedData(previous => ({ ...previous, [field]: value }));
  };

  const resetScanner = () => {
    setScanStatus('idle');
    setPreviewUrl(null);
    setParsedData(null);
    setRawOcrText('');
  };

  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <h2 className="text-3xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight my-0">
          AI Receipt Scanner
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 font-medium">
          Scan a receipt and review the details before saving.
        </p>
      </div>

      {scanStatus === 'idle' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Main Upload Dropzone */}
          <div className="lg:col-span-2">
            <Card
              className={`glass-card border-dashed border-2 h-[420px] flex flex-col items-center justify-center relative transition-all duration-300 ${
                dragActive
                  ? 'border-indigo-500 bg-indigo-50/5 dark:bg-indigo-950/5 scale-[1.01]'
                  : 'border-slate-300 dark:border-slate-800 hover:border-indigo-500/50'
              }`}
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
            >
              <input
                type="file"
                id="file-upload"
                multiple={false}
                accept="image/jpeg,image/png"
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10"
                onChange={handleFileChange}
              />
              
              <div className="flex flex-col items-center justify-center p-6 text-center space-y-4">
                <div className="p-4 bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 rounded-full animate-bounce-slow">
                  <UploadCloud className="w-10 h-10" />
                </div>
                <div>
                  <p className="text-base font-bold text-slate-800 dark:text-slate-200">
                    Drag and drop your receipt image here
                  </p>
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-1.5 font-medium">
                    Supports PNG or JPG up to 5 MB and 16 megapixels
                  </p>
                </div>
                
                <span className="text-xs text-slate-400 font-semibold uppercase tracking-widest">— OR —</span>
                
                <Button variant="primary" size="sm" className="relative z-20 pointer-events-none">
                  Choose image
                </Button>
              </div>
            </Card>
          </div>

        </div>
      ) : (
        /* Progress & OCR Panel Display */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          
          {/* Left panel: Scanning Image Preview */}
          <Card className="glass-card overflow-hidden flex flex-col justify-between">
            <CardHeader className="flex justify-between items-center py-3.5">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Receipt Media</span>
              {scanStatus === 'completed' && (
                <button
                  onClick={resetScanner}
                  className="text-xs text-indigo-600 dark:text-indigo-400 font-bold hover:underline flex items-center cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3 mr-1" /> Re-scan
                </button>
              )}
            </CardHeader>
            <CardContent className="p-0 flex-1 flex items-center justify-center bg-slate-950/40 relative min-h-[380px]">
              
              {/* Receipt Image */}
              <img
                src={previewUrl}
                alt="Receipt scan preview"
                className="max-h-[360px] object-contain rounded-lg opacity-85 select-none"
              />
              
              {/* Running Laser scanner animation */}
              {scanStatus === 'scanning' && (
                <div className="absolute inset-0 overflow-hidden pointer-events-none">
                  <div className="animate-laser"></div>
                </div>
              )}

              {/* Uploading progress slider */}
              {scanStatus === 'uploading' && (
                <div className="absolute inset-0 bg-slate-950/70 flex flex-col items-center justify-center p-6 text-center space-y-4">
                  <div className="w-full max-w-xs space-y-2">
                    <div className="flex justify-between text-xs text-white font-bold">
                      <span>Reading receipt…</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="w-full bg-slate-800 rounded-full h-2.5 overflow-hidden">
                      <div className="h-2.5 bg-indigo-600 rounded-full transition-all duration-150" style={{ width: `${uploadProgress}%` }}></div>
                    </div>
                  </div>
                </div>
              )}

              {/* Scanning visual state */}
              {scanStatus === 'scanning' && (
                <div className="absolute inset-x-0 bottom-6 flex justify-center">
                  <div className="bg-indigo-600/90 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-lg flex items-center space-x-2 animate-pulse border border-indigo-400/20">
                    <BrainCircuit className="w-4 h-4 animate-spin" />
                    <span>Reading receipt...</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Right panel: Parsed structured results */}
          <div className="space-y-6">
            
            {scanStatus !== 'completed' ? (
              <Card className="glass-card h-full flex flex-col justify-center items-center p-8 text-center min-h-[380px] space-y-4">
                <div className="p-4 bg-slate-100 dark:bg-slate-900 rounded-full text-slate-400 animate-pulse">
                  <Cpu className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 dark:text-slate-200">
                    Waiting for a receipt
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed max-w-xs mt-1">
                    Review the merchant, date and total before saving.
                  </p>
                </div>
              </Card>
            ) : (
              /* Scanning successfully completed! */
              <div className="space-y-6">
                {/* Structured Extraction Card */}
                <Card className="glass-card border-indigo-500/20 shadow-xl">
                  <CardHeader className="bg-indigo-600/5 py-3 border-b border-slate-200/40 dark:border-slate-800/30">
                    <CardTitle className="text-sm font-bold flex items-center space-x-2">
                      <BrainCircuit className="w-4 h-4 text-indigo-500" />
                      <span>Extracted Expense Fields</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-5 p-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Input label="Merchant" id="merchant" value={parsedData.vendor}
                        onChange={changeField('vendor')} />
                      <Select label="Category" id="category" value={parsedData.category}
                        onChange={changeField('category')}
                        options={[...new Set(['Food', 'Bills', 'Shopping', 'Transport', 'Health', 'Entertainment', 'Others', parsedData.category])]
                          .map(value => ({ value, label: value }))} />
                      <Input label="Date" id="date" type="date" value={parsedData.date}
                        onChange={changeField('date')} />
                      <Input label={'Total (' + currency + ')'} id="amount" type="number" min="0.01"
                        error={parsedData.amount === '' ? 'Enter the total shown on the receipt.' : ''}
                        step="0.01" value={parsedData.amount} onChange={changeField('amount')} />
                    </div>

                    {/* Save CTA */}
                    <div className="pt-2 flex items-center space-x-3">
                      <Button
                        disabled={saving} onClick={resetScanner}
                        variant="outline"
                        className="flex-1 cursor-pointer font-semibold"
                      >
                        Reset / Cancel
                      </Button>
                      <Button
                        disabled={saving || !(Number(parsedData.amount) > 0)} onClick={confirmParsedExpense}
                        variant="primary"
                        className="flex-1 cursor-pointer font-semibold"
                        icon={Check}
                      >
                        Save expense
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                {/* Raw OCR logs */}
                <Card className="glass-card">
                  <CardHeader className="py-2.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Raw Extracted OCR Log</span>
                  </CardHeader>
                  <CardContent className="p-4 bg-slate-950/60 dark:bg-slate-950/80 rounded-xl">
                    <pre className="text-[9px] font-mono text-indigo-300/80 dark:text-indigo-400/85 leading-relaxed overflow-x-auto whitespace-pre">
                      {rawOcrText}
                    </pre>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
