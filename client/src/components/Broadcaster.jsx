import React, { useState } from 'react';

const Broadcaster = ({ smtpConfig, setSmtpConfig }) => {
    // smtpConfig and setSmtpConfig come from props now to share state
    const [recipients, setRecipients] = useState('');
    const [subject, setSubject] = useState('');
    const [content, setContent] = useState('');
    const [status, setStatus] = useState(null);
    const [loading, setLoading] = useState(false);

    const handleSend = async () => {
        setLoading(true);
        setStatus(null);
        const recipientList = recipients.split(',').map(e => e.trim()).filter(e => e);

        try {
            const response = await fetch('http://localhost:5000/api/send', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    smtpConfig,
                    recipients: recipientList,
                    subject,
                    content
                }),
            });
            const data = await response.json();
            setStatus(data);
        } catch (error) {
            setStatus({ success: false, message: 'Failed to connect to backend' });
        }
        setLoading(false);
    };

    return (
        <div className="max-w-4xl mx-auto">
            <div className="mb-8">
                <h2 className="text-2xl font-bold text-gray-800">Email Broadcaster</h2>
                <p className="text-gray-500">Configure your SMTP server and send bulk emails reliably.</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left Column: SMTP Config */}
                <div className="lg:col-span-1 space-y-6">
                    <div className="bg-gray-50 p-6 rounded-2xl border border-gray-200 shadow-inner">
                        <h3 className="font-bold text-gray-700 mb-4 flex items-center gap-2">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                            SMTP Settings
                        </h3>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Host Server</label>
                                <input className="w-full p-2.5 border rounded-lg text-sm bg-white focus:ring-2 focus:ring-purple-500 outline-none" placeholder="smtp.gmail.com" value={smtpConfig.host} onChange={e => setSmtpConfig({ ...smtpConfig, host: e.target.value })} />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Port</label>
                                <input className="w-full p-2.5 border rounded-lg text-sm bg-white focus:ring-2 focus:ring-purple-500 outline-none" placeholder="587" type="number" value={smtpConfig.port} onChange={e => setSmtpConfig({ ...smtpConfig, port: parseInt(e.target.value) })} />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Username</label>
                                <input className="w-full p-2.5 border rounded-lg text-sm bg-white focus:ring-2 focus:ring-purple-500 outline-none" placeholder="email@example.com" value={smtpConfig.user} onChange={e => setSmtpConfig({ ...smtpConfig, user: e.target.value })} />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Password</label>
                                <input className="w-full p-2.5 border rounded-lg text-sm bg-white focus:ring-2 focus:ring-purple-500 outline-none" placeholder="App Password" type="password" value={smtpConfig.pass} onChange={e => setSmtpConfig({ ...smtpConfig, pass: e.target.value })} />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">From Name</label>
                                <input className="w-full p-2.5 border rounded-lg text-sm bg-white focus:ring-2 focus:ring-purple-500 outline-none" placeholder="Broadcaster" value={smtpConfig.fromName} onChange={e => setSmtpConfig({ ...smtpConfig, fromName: e.target.value })} />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right Column: Content */}
                <div className="lg:col-span-2 space-y-6">
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Recipients</label>
                        <textarea
                            className="w-full p-4 border border-gray-300 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none shadow-sm transition-all h-32 font-mono text-sm"
                            placeholder="user1@example.com, user2@example.com, user3@example.com"
                            value={recipients}
                            onChange={e => setRecipients(e.target.value)}
                        />
                        <p className="text-xs text-gray-500 mt-1 text-right">Separate multiple emails with commas</p>
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Subject Line</label>
                        <input
                            className="w-full p-4 border border-gray-300 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none shadow-sm transition-all"
                            placeholder="Important Announcement..."
                            value={subject}
                            onChange={e => setSubject(e.target.value)}
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Email Content (HTML)</label>
                        <textarea
                            className="w-full p-4 border border-gray-300 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none shadow-sm transition-all h-48 font-mono text-sm"
                            placeholder="<h1>Hello!</h1><p>This is a broadcast message.</p>"
                            value={content}
                            onChange={e => setContent(e.target.value)}
                        />
                    </div>

                    <button
                        onClick={handleSend}
                        disabled={loading || !smtpConfig.host}
                        className="w-full bg-purple-600 text-white p-4 rounded-xl font-bold text-lg hover:bg-purple-700 disabled:bg-purple-300 disabled:cursor-not-allowed shadow-md hover:shadow-lg transition-all transform hover:-translate-y-0.5 active:translate-y-0"
                    >
                        {loading ? 'Sending Broadcast...' : 'Send Broadcast Now'}
                    </button>

                    {status && (
                        <div className={`mt-6 p-6 rounded-xl border ${status.results?.failed === 0 ? 'bg-green-50 border-green-200' : 'bg-gray-50 border-gray-200'}`}>
                            <h4 className="font-bold text-gray-800 mb-2">Broadcast Report</h4>
                            {status.results ? (
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="bg-green-100 p-3 rounded-lg text-green-800 text-center">
                                        <span className="block text-2xl font-bold">{status.results.success}</span>
                                        <span className="text-xs uppercase font-bold opacity-70">Sent</span>
                                    </div>
                                    <div className="bg-red-100 p-3 rounded-lg text-red-800 text-center">
                                        <span className="block text-2xl font-bold">{status.results.failed}</span>
                                        <span className="text-xs uppercase font-bold opacity-70">Failed</span>
                                    </div>

                                    {status.results.errors.length > 0 && (
                                        <div className="col-span-2 mt-2">
                                            <p className="text-sm font-bold text-red-800 mb-1">Errors:</p>
                                            <ul className="text-xs text-red-700 space-y-1 bg-red-50 p-2 rounded max-h-32 overflow-auto">
                                                {status.results.errors.map((err, i) => (
                                                    <li key={i}>{err.email}: {err.error}</li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <p className="text-red-600">{status.message}</p>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Broadcaster;
