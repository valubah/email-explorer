import React, { useState } from 'react';
import API_URL from '../api';

const Validator = ({ smtpConfig, apiConfig, setApiConfig }) => {
    const [email, setEmail] = useState('');
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const [showApiSettings, setShowApiSettings] = useState(false);

    const handleValidate = async () => {
        if (!email) return;
        setLoading(true);
        setResult(null);
        try {
            const response = await fetch(`${API_URL}/api/validate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, apiConfig }),
            });
            const data = await response.json();
            setResult(data);
        } catch (error) {
            setResult({ valid: false, status: 'error', reason: 'Network error or server down' });
        }
        setLoading(false);
    };

    const statusStyle = () => {
        if (!result) return '';
        if (result.status === 'valid') return 'bg-green-50 border-green-200 text-green-900';
        if (result.status === 'invalid') return 'bg-red-50 border-red-200 text-red-900';
        return 'bg-yellow-50 border-yellow-200 text-yellow-900';
    };

    const iconBg = () => {
        if (!result) return '';
        if (result.status === 'valid') return 'bg-green-200 text-green-700';
        if (result.status === 'invalid') return 'bg-red-200 text-red-700';
        return 'bg-yellow-200 text-yellow-700';
    };

    const StatusIcon = () => {
        if (result?.status === 'valid') return <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" /></svg>;
        if (result?.status === 'invalid') return <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>;
        return <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>;
    };

    const label = () => {
        if (result?.status === 'valid') return '✅ Valid — Mailbox Confirmed';
        if (result?.status === 'invalid') return '❌ Invalid — Mailbox Does Not Exist';
        return '⚠️ Unverifiable — Domain OK, SMTP Blocked';
    };

    const hasApiKey = apiConfig?.apiKey && apiConfig?.provider;

    return (
        <div className="max-w-2xl mx-auto">
            <div className="text-center mb-6">
                <h2 className="text-3xl font-bold text-gray-800">Email Validator</h2>
                <p className="text-gray-500 mt-1">Direct SMTP handshake — no email sent.</p>
            </div>

            {/* API Key Banner */}
            <div className={`mb-4 p-3 rounded-xl border text-sm flex items-center justify-between ${hasApiKey ? 'bg-green-50 border-green-200 text-green-800' : 'bg-blue-50 border-blue-200 text-blue-800'}`}>
                <span>
                    {hasApiKey
                        ? `✅ Using ${apiConfig.provider === 'abstractapi' ? 'AbstractAPI' : 'ZeroBounce'} — 100% accuracy on any internet`
                        : '💡 Add a free API key for 100% accuracy even on home internet'}
                </span>
                <button onClick={() => setShowApiSettings(v => !v)} className="ml-3 text-xs font-bold underline whitespace-nowrap">
                    {showApiSettings ? 'Hide' : hasApiKey ? 'Change' : 'Set API Key'}
                </button>
            </div>

            {/* API Settings Panel */}
            {showApiSettings && (
                <div className="mb-6 p-5 bg-white border border-gray-200 rounded-2xl shadow-sm space-y-4">
                    <h4 className="font-bold text-gray-700">Verification API Settings</h4>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Provider</label>
                            <select
                                className="w-full p-2.5 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                                value={apiConfig?.provider || ''}
                                onChange={e => setApiConfig(c => ({ ...c, provider: e.target.value }))}
                            >
                                <option value="">-- Select Provider --</option>
                                <option value="abstractapi">AbstractAPI (100 free/month)</option>
                                <option value="zerobounce">ZeroBounce (100 free credits)</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">API Key</label>
                            <input
                                className="w-full p-2.5 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none font-mono"
                                placeholder="Paste your API key..."
                                value={apiConfig?.apiKey || ''}
                                onChange={e => setApiConfig(c => ({ ...c, apiKey: e.target.value }))}
                            />
                        </div>
                    </div>
                    <div className="text-xs text-gray-500 space-y-1">
                        <div>📌 <strong>AbstractAPI:</strong> Get free key at <a href="https://app.abstractapi.com/api/email-validation" target="_blank" rel="noreferrer" className="text-indigo-600 underline">app.abstractapi.com</a> (no credit card)</div>
                        <div>📌 <strong>ZeroBounce:</strong> Get free key at <a href="https://www.zerobounce.net" target="_blank" rel="noreferrer" className="text-indigo-600 underline">zerobounce.net</a> (100 free credits)</div>
                    </div>
                    <button onClick={() => setShowApiSettings(false)} className="text-xs bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition">Save & Close</button>
                </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 mb-6">
                <input
                    type="email"
                    className="flex-1 p-4 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-lg shadow-sm"
                    placeholder="Enter email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleValidate()}
                />
                <button
                    onClick={handleValidate}
                    disabled={loading || !email}
                    className="bg-indigo-600 text-white px-8 py-4 rounded-xl font-bold text-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-md transition-all"
                >
                    {loading ? (
                        <span className="flex items-center gap-2">
                            <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                            Checking...
                        </span>
                    ) : 'Validate'}
                </button>
            </div>

            {loading && (
                <p className="text-center text-sm text-gray-500 mb-4">
                    {hasApiKey ? 'Querying verification API...' : 'Connecting to mail server... (up to 8s)'}
                </p>
            )}

            {result && (
                <div className={`p-6 rounded-2xl border ${statusStyle()}`}>
                    <div className="flex items-start gap-4">
                        <div className={`p-3 rounded-full ${iconBg()}`}><StatusIcon /></div>
                        <div className="flex-1">
                            <h3 className="text-xl font-bold mb-1">{label()}</h3>
                            <p className="text-base opacity-90 mb-4">{result.reason}</p>

                            {result.checks && (
                                <div className="grid grid-cols-3 gap-2">
                                    <div className={`text-sm p-2 rounded text-center ${result.checks.syntax ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                                        <div className="font-bold">Syntax</div>
                                        <div>{result.checks.syntax ? '✓ Valid' : '✗ Invalid'}</div>
                                    </div>
                                    <div className={`text-sm p-2 rounded text-center ${result.checks.mx ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                                        <div className="font-bold">MX Record</div>
                                        <div>{result.checks.mx ? '✓ Found' : '✗ Missing'}</div>
                                    </div>
                                    <div className={`text-sm p-2 rounded text-center ${result.checks.smtp === true ? 'bg-green-100 text-green-800' :
                                        result.checks.smtp === false ? 'bg-red-100 text-red-800' :
                                            'bg-yellow-100 text-yellow-800'}`}>
                                        <div className="font-bold">Mailbox</div>
                                        <div>{result.checks.smtp === true ? '✓ Exists' : result.checks.smtp === false ? '✗ No mailbox' : '? Blocked'}</div>
                                    </div>
                                </div>
                            )}

                            {result.status === 'unverifiable' && !hasApiKey && (
                                <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-800">
                                    <strong>Get 100% accuracy:</strong> Add a free API key above (AbstractAPI or ZeroBounce) — they verify from their own servers, bypassing your ISP's port 25 block.
                                </div>
                            )}

                            {result.detail && (
                                <div className="mt-3 text-xs font-mono bg-black/10 rounded p-2 opacity-70">
                                    {result.detail}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Validator;
