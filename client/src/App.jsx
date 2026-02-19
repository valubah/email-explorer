import React, { useState } from 'react';
import Validator from './components/Validator';
import Broadcaster from './components/Broadcaster';
import BulkValidator from './components/BulkValidator';

function App() {
  const [activeTab, setActiveTab] = useState('validate');
  const [smtpConfig, setSmtpConfig] = useState({ host: 'smtp.gmail.com', port: 465, user: '', pass: '', fromName: 'My App' });
  const [apiConfig, setApiConfig] = useState({ provider: '', apiKey: '' });

  const tabs = [
    { id: 'validate', label: '🔍 Validator', color: 'indigo' },
    { id: 'bulk', label: '📋 Bulk Validator', color: 'purple' },
    { id: 'broadcast', label: '📡 Broadcaster', color: 'purple' },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-100 via-purple-50 to-pink-100 flex flex-col items-center py-12 px-4 sm:px-6 lg:px-8 font-sans">
      <header className="mb-10 text-center space-y-2">
        <h1 className="text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600 drop-shadow-sm">
          Email Explorer
        </h1>
        <p className="text-gray-600 text-lg font-medium tracking-wide">
          Secure Validation &amp; Broadcast System
        </p>
      </header>

      <div className="w-full max-w-5xl bg-white/80 backdrop-blur-lg rounded-2xl shadow-xl border border-white/50 overflow-hidden">
        {/* Navigation Tabs */}
        <div className="flex border-b border-gray-200 bg-gray-50/50">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 py-4 text-center font-semibold text-sm sm:text-base transition-all duration-300 ${activeTab === tab.id
                ? 'text-indigo-600 bg-white border-b-2 border-indigo-600 shadow-sm'
                : 'text-gray-500 hover:text-indigo-500 hover:bg-gray-100'
                }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content Area */}
        <main className="p-6 sm:p-10">
          {activeTab === 'validate' && <Validator smtpConfig={smtpConfig} apiConfig={apiConfig} setApiConfig={setApiConfig} />}
          {activeTab === 'bulk' && <BulkValidator apiConfig={apiConfig} setApiConfig={setApiConfig} />}
          {activeTab === 'broadcast' && <Broadcaster smtpConfig={smtpConfig} setSmtpConfig={setSmtpConfig} />}
        </main>
      </div>

      <footer className="mt-12 text-center text-gray-500 text-sm font-medium">
        <p>&copy; {new Date().getFullYear()} Email Explorer. Built for reliability.</p>
      </footer>
    </div>
  );
}

export default App;
