import { useState, useEffect } from 'react';
import axios from 'axios';
import { MessageSquareText, Search, User, Bot, RefreshCw } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export default function ChatLogs() {
    const [tenants, setTenants] = useState<any[]>([]);
    const [activeTenant, setActiveTenant] = useState<any | null>(null);
    const [logs, setLogs] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);

    const getAuthHeaders = () => {
        const key = localStorage.getItem('admin_api_key') || '';
        if (key.startsWith('Bearer ')) {
            return { Authorization: key };
        }
        return { 'x-api-key': key };
    };

    useEffect(() => {
        fetchTenants();
    }, []);

    useEffect(() => {
        if (activeTenant) {
            fetchLogs(activeTenant.tenantId);
        }
    }, [activeTenant]);

    const fetchTenants = async () => {
        try {
            const res = await axios.get(`${API_URL}/tenants`, { headers: getAuthHeaders() });
            const found = res.data.tenants;
            setTenants(found);
            if (found.length > 0) setActiveTenant(found[0]);
        } catch (err) {
            console.error(err);
        }
    };

    const fetchLogs = async (tenantId: string) => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_URL}/tenants/${tenantId}/sessions`, { headers: getAuthHeaders() });
            setLogs(res.data.sessions || []);
        } catch (err) {
            console.error('Failed to fetch logs', err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-[80vh]">
            <div className="p-6 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <MessageSquareText className="text-blue-600" size={24} />
                    <div>
                        <h2 className="text-lg font-bold text-slate-800">Global Chat Engine Logs</h2>
                        <p className="text-xs text-slate-500">Monitor live AI conversations happening across your widgets.</p>
                    </div>
                </div>

                {tenants.length > 0 && (
                    <select
                        className="bg-white border border-slate-300 text-slate-800 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block p-2 cursor-pointer outline-none shadow-sm"
                        value={activeTenant?.tenantId || ''}
                        onChange={(e) => {
                            const selected = tenants.find(t => t.tenantId === e.target.value);
                            if (selected) setActiveTenant(selected);
                        }}
                    >
                        {tenants.map(t => (
                            <option key={t.tenantId} value={t.tenantId}>{t.name}</option>
                        ))}
                    </select>
                )}
            </div>

            <div className="flex-1 overflow-y-auto p-0 bg-slate-100/50">
                {loading ? (
                    <div className="flex items-center justify-center h-full text-slate-400">
                        <RefreshCw className="animate-spin mr-2" size={20} /> Loading encrypted logs...
                    </div>
                ) : logs.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-slate-400">
                        <Search size={48} className="mb-4 text-slate-300" />
                        <p>No chat history found for this business yet.</p>
                    </div>
                ) : (
                    <div className="divide-y divide-slate-100">
                        {logs.map((log: any, idx: number) => (
                            <div key={idx} className="p-6 hover:bg-slate-50 transition-colors flex gap-4 items-start">
                                <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center border shadow-sm ${log.role === 'assistant' ? 'bg-blue-50 text-blue-600 border-blue-200' : 'bg-emerald-50 text-emerald-600 border-emerald-200'}`}>
                                    {log.role === 'assistant' ? <Bot size={20} /> : <User size={20} />}
                                </div>
                                <div className="flex-1">
                                    <div className="flex items-center justify-between mb-1">
                                        <span className="font-bold text-sm text-slate-800 capitalize">{log.role === 'assistant' ? 'AI Agent' : 'Customer'}</span>
                                        <span className="text-xs text-slate-400 font-mono tracking-tight">{new Date(Number(log.timestamp)).toLocaleString()} <span className="opacity-50">| Session: {log.sessionId.split('-')[0]}</span></span>
                                    </div>
                                    <p className="text-slate-600 text-sm leading-relaxed max-w-4xl whitespace-pre-wrap">{log.content}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
