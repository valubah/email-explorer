import React, { useState, useRef, useCallback } from 'react';
import API_URL from '../api';

const BulkValidator = ({ apiConfig, setApiConfig }) => {
    const [stage, setStage] = useState('idle'); // idle | running | done
    const [progress, setProgress] = useState({ done: 0, total: 0 });
    const [results, setResults] = useState({ valid: [], invalid: [], unverifiable: [] });
    const [activeTab, setActiveTab] = useState('valid');
    const [dragging, setDragging] = useState(false);
    const [fileName, setFileName] = useState('');
    const [log, setLog] = useState([]);
    const fileRef = useRef();
    const readerRef = useRef();

    const runBulkFromFile = useCallback(async (file) => {
        setFileName(file.name);
        setStage('running');
        setProgress({ done: 0, total: 0 });
        setLog([]);
        setResults({ valid: [], invalid: [], unverifiable: [] });

        const formData = new FormData();
        formData.append('file', file);
        if (apiConfig?.provider && apiConfig?.apiKey) {
            formData.append('apiConfig', JSON.stringify(apiConfig));
        }

        const response = await fetch(`${API_URL}/api/validate-bulk-file`, {
            method: 'POST',
            body: formData,
        });

        const reader = response.body.getReader();
        readerRef.current = reader;
        const decoder = new TextDecoder();
        let buffer = '';

        const valid = [], invalid = [], unverifiable = [];

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });

            const lines = buffer.split('\n');
            buffer = lines.pop();

            for (const line of lines) {
                if (!line.startsWith('data: ')) continue;
                try {
                    const msg = JSON.parse(line.slice(6));
                    if (msg.type === 'progress') {
                        setProgress({ done: msg.done, total: msg.total });
                        const item = msg.item;
                        const icon = item.status === 'valid' ? '✅' : item.status === 'invalid' ? '❌' : '⚠️';
                        setLog(prev => [`${icon} ${item.email} — ${item.reason}`, ...prev].slice(0, 50));
                        if (item.status === 'valid') valid.push(item);
                        else if (item.status === 'invalid') invalid.push(item);
                        else unverifiable.push(item);
                    } else if (msg.type === 'done') {
                        setResults({ valid, invalid, unverifiable });
                        setStage('done');
                    }
                } catch (e) { }
            }
        }
    }, []);

    const handleFile = (file) => {
        if (!file) return;
        const ext = file.name.split('.').pop().toLowerCase();
        if (!['csv', 'txt'].includes(ext)) { alert('Please upload a .csv or .txt file'); return; }
        runBulkFromFile(file);
    };

    const onDrop = (e) => {
        e.preventDefault(); setDragging(false);
        handleFile(e.dataTransfer.files[0]);
    };

    const downloadCSV = (list, label) => {
        const header = 'Email,Status,Reason\n';
        const body = list.map(r => `"${r.email}","${r.status}","${(r.reason || '').replace(/"/g, '""')}"`).join('\n');
        const blob = new Blob([header + body], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = `${label}_emails.csv`; a.click();
        URL.revokeObjectURL(url);
    };

    const pct = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

    const tabStyle = (t) => `px-4 py-2 rounded-lg text-sm font-bold transition ${activeTab === t ? 'bg-indigo-600 text-white' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'}`;

    const ResultTable = ({ list }) => (
        <div className="overflow-auto max-h-80 rounded-lg border border-gray-200">
            <table className="w-full text-sm">
                <thead className="bg-gray-50 sticky top-0">
                    <tr>
                        <th className="text-left p-3 font-semibold text-gray-600">Email</th>
                        <th className="text-left p-3 font-semibold text-gray-600">Status</th>
                        <th className="text-left p-3 font-semibold text-gray-600">Reason</th>
                    </tr>
                </thead>
                <tbody>
                    {list.length === 0 ? (
                        <tr><td colSpan={3} className="p-4 text-center text-gray-400">No results in this category</td></tr>
                    ) : list.map((r, i) => (
                        <tr key={i} className={`border-t ${i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
                            <td className="p-3 font-mono text-xs">{r.email}</td>
                            <td className="p-3">
                                <span className={`px-2 py-1 rounded-full text-xs font-bold ${r.status === 'valid' ? 'bg-green-100 text-green-800' :
                                    r.status === 'invalid' ? 'bg-red-100 text-red-800' :
                                        'bg-yellow-100 text-yellow-800'}`}>
                                    {r.status}
                                </span>
                            </td>
                            <td className="p-3 text-gray-600 text-xs">{r.reason}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );

    return (
        <div className="max-w-4xl mx-auto">
            <div className="mb-8">
                <h2 className="text-3xl font-bold text-gray-800">Bulk Email Validator</h2>
                <p className="text-gray-500 mt-1">Upload up to 100,000+ emails. Validates via direct SMTP — no emails sent.</p>
            </div>

            {/* Upload zone */}
            {stage === 'idle' && (
                <div
                    className={`border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all ${dragging ? 'border-indigo-500 bg-indigo-50' : 'border-gray-300 hover:border-indigo-400 hover:bg-gray-50'}`}
                    onClick={() => fileRef.current.click()}
                    onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={onDrop}
                >
                    <svg className="w-16 h-16 mx-auto text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                    </svg>
                    <p className="text-xl font-semibold text-gray-600 mb-2">Drop your file here or click to browse</p>
                    <p className="text-gray-400 text-sm">Supports .csv or .txt — one email per line or CSV with email column</p>
                    <p className="text-gray-400 text-sm mt-1">No limit on file size</p>
                    <input ref={fileRef} type="file" accept=".csv,.txt" className="hidden" onChange={e => handleFile(e.target.files[0])} />
                </div>
            )}

            {/* Progress */}
            {(stage === 'running') && (
                <div className="space-y-4">
                    <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
                        <div className="flex justify-between items-center mb-3">
                            <span className="font-bold text-gray-700">Processing: <span className="text-indigo-600">{fileName}</span></span>
                            <span className="text-gray-500 text-sm font-mono">{progress.done} / {progress.total} ({pct}%)</span>
                        </div>
                        <div className="w-full bg-gray-100 rounded-full h-4 overflow-hidden">
                            <div
                                className="h-4 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-300"
                                style={{ width: `${pct}%` }}
                            />
                        </div>
                        <div className="mt-4 grid grid-cols-3 gap-3 text-center text-sm">
                            <div className="bg-green-50 rounded-xl p-3">
                                <div className="text-2xl font-bold text-green-700">{results.valid.length}</div>
                                <div className="text-green-600 font-medium">Valid</div>
                            </div>
                            <div className="bg-red-50 rounded-xl p-3">
                                <div className="text-2xl font-bold text-red-700">{results.invalid.length}</div>
                                <div className="text-red-600 font-medium">Invalid</div>
                            </div>
                            <div className="bg-yellow-50 rounded-xl p-3">
                                <div className="text-2xl font-bold text-yellow-700">{results.unverifiable.length}</div>
                                <div className="text-yellow-600 font-medium">Unverifiable</div>
                            </div>
                        </div>
                    </div>

                    <div className="bg-gray-900 rounded-xl p-4 max-h-48 overflow-auto font-mono text-xs text-gray-300 space-y-1">
                        {log.length === 0 ? <div className="text-gray-500">Starting...</div> : log.map((l, i) => <div key={i}>{l}</div>)}
                    </div>
                </div>
            )}

            {/* Results */}
            {stage === 'done' && (
                <div className="space-y-6">
                    <div className="grid grid-cols-3 gap-4">
                        <div className="bg-green-50 border border-green-200 rounded-2xl p-5 text-center">
                            <div className="text-4xl font-extrabold text-green-700">{results.valid.length}</div>
                            <div className="text-green-700 font-semibold mt-1">✅ Valid</div>
                            <button onClick={() => downloadCSV(results.valid, 'valid')}
                                className="mt-3 text-xs bg-green-600 text-white px-3 py-1.5 rounded-lg hover:bg-green-700 transition">
                                Download CSV
                            </button>
                        </div>
                        <div className="bg-red-50 border border-red-200 rounded-2xl p-5 text-center">
                            <div className="text-4xl font-extrabold text-red-700">{results.invalid.length}</div>
                            <div className="text-red-700 font-semibold mt-1">❌ Invalid</div>
                            <button onClick={() => downloadCSV(results.invalid, 'invalid')}
                                className="mt-3 text-xs bg-red-600 text-white px-3 py-1.5 rounded-lg hover:bg-red-700 transition">
                                Download CSV
                            </button>
                        </div>
                        <div className="bg-yellow-50 border border-yellow-200 rounded-2xl p-5 text-center">
                            <div className="text-4xl font-extrabold text-yellow-700">{results.unverifiable.length}</div>
                            <div className="text-yellow-700 font-semibold mt-1">⚠️ Unverifiable</div>
                            <button onClick={() => downloadCSV(results.unverifiable, 'unverifiable')}
                                className="mt-3 text-xs bg-yellow-600 text-white px-3 py-1.5 rounded-lg hover:bg-yellow-700 transition">
                                Download CSV
                            </button>
                        </div>
                    </div>

                    <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex gap-2">
                                <button className={tabStyle('valid')} onClick={() => setActiveTab('valid')}>
                                    Valid ({results.valid.length})
                                </button>
                                <button className={tabStyle('invalid')} onClick={() => setActiveTab('invalid')}>
                                    Invalid ({results.invalid.length})
                                </button>
                                <button className={tabStyle('unverifiable')} onClick={() => setActiveTab('unverifiable')}>
                                    Unverifiable ({results.unverifiable.length})
                                </button>
                            </div>
                            <button onClick={() => { setStage('idle'); setFileName(''); setResults({ valid: [], invalid: [], unverifiable: [] }); }}
                                className="text-sm text-gray-500 hover:text-gray-700 underline">
                                New Upload
                            </button>
                        </div>
                        <ResultTable list={activeTab === 'valid' ? results.valid : activeTab === 'invalid' ? results.invalid : results.unverifiable} />
                    </div>
                </div>
            )}
        </div>
    );
};

export default BulkValidator;
