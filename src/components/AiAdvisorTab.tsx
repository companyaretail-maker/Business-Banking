import React, { useState, useEffect } from 'react';
import { Sparkles, Send, Bot, User, ArrowRight, Loader2, RefreshCw } from 'lucide-react';
import { getCompany, CompanyId, CompanyProfile } from '../data/statementsData';
import { useAuth } from '../context/AuthContext';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface AiAdvisorTabProps {
  selectedCompanyId?: CompanyId;
  loginDate?: Date;
}

export const AiAdvisorTab: React.FC<AiAdvisorTabProps> = ({ 
  selectedCompanyId = 'a1-retail',
  loginDate
}) => {
  const { getIdToken } = useAuth();
  const currentCompany: CompanyProfile = getCompany(selectedCompanyId, loginDate);

  const firstMonth = currentCompany.statements[0]?.month || 'January 2026';
  const lastMonth = currentCompany.statements[currentCompany.statements.length - 1]?.month || 'December 2026';
  const bankLabel = currentCompany.bank.includes('Mercury') ? 'Mercury' : 'KeyBank';

  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: `Hello Richard. I am your AI Chief Financial Officer and Commercial Treasury Advisor for ${currentCompany.name}. I have analyzed all official ${bankLabel} statements from ${firstMonth} through ${lastMonth}. How can I assist you with liquidity analysis, cash flow forecasting, vendor expense optimization, or tax preparation today?`
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  // Reset greeting if entity switches
  useEffect(() => {
    setMessages([
      {
        role: 'assistant',
        content: `Hello Richard. I am your AI Chief Financial Officer and Commercial Treasury Advisor for ${currentCompany.name} (Account #${currentCompany.accountNumber}). I have analyzed all ${bankLabel} verified statements from ${firstMonth} through ${lastMonth}. What financial insights, cash flow forecasts, or transaction analyses would you like to review?`
      }
    ]);
  }, [selectedCompanyId]);

  const samplePrompts = [
    `Analyze cash flow velocity and balance growth for ${currentCompany.shortName} through ${lastMonth}.`,
    `What are our top revenue inflows and vendor expense categories?`,
    `Summarize ${firstMonth}–${lastMonth} numbers for tax preparation and IRS reporting.`,
    `Give me a working capital recommendation for the upcoming quarter.`
  ];

  const handleSend = async (textToSend?: string) => {
    const prompt = textToSend || input;
    if (!prompt.trim() || loading) return;

    const newMessages: Message[] = [...messages, { role: 'user', content: prompt }];
    setMessages(newMessages);
    if (!textToSend) setInput('');
    setLoading(true);

    try {
      // Build statement context string for the active company
      const statementContext = `
Entity: ${currentCompany.name} (${currentCompany.holder})
Account Number: ${currentCompany.accountNumber}, Routing: ${currentCompany.routingNumber}
EIN: ${currentCompany.ein}, UBI: ${currentCompany.ubi}
Business Type: ${currentCompany.type} - ${currentCompany.tagline}
Statements Summary (${firstMonth} - ${lastMonth}):
${JSON.stringify(currentCompany.statements, null, 2)}
Total Transactions Count: ${currentCompany.transactions.length}
`;

      const token = await getIdToken();
      if (!token) {
        setMessages([...newMessages, { role: 'assistant', content: 'Error: Active authorized session token required to access the Commercial Treasury Advisor.' }]);
        return;
      }

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          messages: newMessages,
          statementContext,
          companyName: currentCompany.name,
          accountNumber: currentCompany.accountNumber
        })
      });

      const data = await res.json();
      if (res.ok) {
        setMessages([...newMessages, { role: 'assistant', content: data.text }]);
      } else {
        setMessages([...newMessages, { role: 'assistant', content: `Error: ${data.error || 'Failed to generate response.'}` }]);
      }
    } catch (err: any) {
      setMessages([...newMessages, { role: 'assistant', content: `Network or server error: ${err.message}` }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-fadeIn">
      
      {/* Header */}
      <div className="bg-white p-6 border border-[#D8D8D8] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#CC0000] tracking-tight">
            KeyBank Commercial Treasury Advisor
          </h1>
          <p className="text-xs text-[#666666] mt-1 font-mono">
            {currentCompany.shortName} · Grounded in verified {bankLabel} commercial ledger data ({firstMonth} – {lastMonth})
          </p>
        </div>

        <button
          onClick={() => setMessages([{
            role: 'assistant',
            content: `Conversation reset. Ready to assist with ${currentCompany.name}'s commercial finances.`
          }])}
          className="text-xs font-medium text-[#4A4A4A] hover:text-[#CC0000] flex items-center gap-1.5 px-3 py-2 border border-[#CCCCCC] hover:border-[#CC0000] rounded transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Clear Chat
        </button>
      </div>

      {/* Suggested Prompts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {samplePrompts.map((p, idx) => (
          <button
            key={idx}
            onClick={() => handleSend(p)}
            className="p-3 text-left text-xs bg-white hover:bg-[#FDF8F8] border border-[#D8D8D8] hover:border-[#CC0000] text-[#222222] transition-colors flex items-center justify-between group cursor-pointer"
          >
            <span className="truncate pr-2">{p}</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#767676] group-hover:text-[#CC0000] transition-colors shrink-0" />
          </button>
        ))}
      </div>

      {/* Chat Messages Window */}
      <div className="bg-white border border-[#D8D8D8] flex flex-col h-[520px]">
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {m.role === 'assistant' && (
                <div className="w-8 h-8 rounded bg-[#CC0000] text-white flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4" />
                </div>
              )}
              <div
                className={`max-w-[80%] rounded p-4 text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[#222222] text-white'
                    : 'bg-[#F7F8F9] text-[#222222] border border-[#E2E2E2]'
                }`}
              >
                <div className="whitespace-pre-line font-sans">{m.content}</div>
              </div>
              {m.role === 'user' && (
                <div className="w-8 h-8 rounded bg-[#4A4A4A] text-white flex items-center justify-center shrink-0">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex gap-3 justify-start">
              <div className="w-8 h-8 rounded bg-[#CC0000] text-white flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="bg-[#F7F8F9] text-[#555555] border border-[#E2E2E2] rounded p-4 text-xs flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#CC0000]" />
                <span>Analyzing ledger statements...</span>
              </div>
            </div>
          )}
        </div>

        {/* Input Field */}
        <div className="p-4 border-t border-[#E2E2E2] bg-[#F7F8F9]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              placeholder={`Ask a financial question regarding ${currentCompany.shortName}...`}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
              className="flex-1 bg-white border border-[#CCCCCC] rounded px-4 py-2.5 text-xs text-[#222222] placeholder-[#767676] focus:outline-none focus:border-[#CC0000]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="bg-[#CC0000] hover:bg-[#A80000] text-white px-4 py-2.5 rounded transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>

    </div>
  );
};
