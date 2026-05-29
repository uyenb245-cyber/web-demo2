import React, { useState, useEffect, useRef } from "react";
import { X, Sparkles, Send, Bot, Clock, HelpCircle, AlertCircle } from "lucide-react";
import { api } from "../services/api";

interface Message {
  sender: "user" | "bot";
  text: string;
  timestamp: Date;
}

interface ChatbotModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ChatbotModal: React.FC<ChatbotModalProps> = ({ isOpen, onClose }) => {
  const [messages, setMessages] = useState<Message[]>([
    {
      sender: "bot",
      text: "Greetings, avid reader. I am **Socrates**, your AI library consultant. How may I guide your inquiry today? You can ask me to find books on code craftsmanship, stoic values, explore rules, or request a customized reading curriculum.",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const presets = [
    "What computer science books do we have?",
    "What is the policy for late return fines?",
    "Recommend an inspiring book on philosophy.",
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (isOpen) {
      setTimeout(scrollToBottom, 80);
    }
  }, [messages, isOpen]);

  if (!isOpen) return null;

  const handleSend = async (textToSend: string) => {
    if (!textToSend.trim() || loading) return;

    const userMsg: Message = {
      sender: "user",
      text: textToSend,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const response = await api.ai.chat(textToSend);
      const botMsg: Message = {
        sender: "bot",
        text: response.text,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (e: any) {
      setMessages((prev) => [
        ...prev,
        {
          sender: "bot",
          text: `Apologies, traveler. My memory buffers are temporarily saturated. ${e.message || ""}`,
          timestamp: new Date(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div 
        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg h-[550px] flex flex-col overflow-hidden border border-slate-100"
        id="chatbot-modal-panel"
      >
        {/* Header */}
        <div className="p-4 bg-gradient-to-r from-slate-950 to-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 bg-amber-400 text-slate-950 rounded-xl shadow-inner animate-pulse">
              <Sparkles className="w-4 h-4 fill-slate-950" />
            </div>
            <div>
              <h3 className="font-sans font-bold text-sm leading-tight text-white flex items-center gap-1.5">
                Socrates, Scholar System
                <span className="text-[9px] px-1.5 py-0.5 bg-amber-400/20 text-amber-300 font-mono font-medium rounded uppercase tracking-widest">AI Hub</span>
              </h3>
              <p className="text-[10px] text-slate-300">Intelligent Digital Catalog Assistant</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-slate-800 text-slate-300 hover:text-white rounded-lg transition"
            id="close-chatbot-btn"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Messages list */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/50">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex items-start gap-2.5 ${m.sender === "user" ? "flex-row-reverse" : ""}`}
            >
              {m.sender === "bot" ? (
                <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center font-bold text-xs shrink-0 shadow-sm border border-orange-200/50">
                  <Bot className="w-4 h-4" />
                </div>
              ) : (
                <div className="w-8 h-8 rounded-lg bg-slate-850 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm uppercase">
                  You
                </div>
              )}
              <div
                className={`p-3.5 rounded-2xl max-w-[80%] text-xs shadow-sm border text-left leading-relaxed ${
                  m.sender === "user"
                    ? "bg-slate-900 text-white border-slate-950 rounded-tr-none"
                    : "bg-white text-slate-800 border-slate-100 rounded-tl-none font-sans"
                }`}
              >
                {/* Parse basic bold syntax **text** of markdown */}
                <p className="whitespace-pre-line">
                  {m.text.split("**").map((part, i) =>
                    i % 2 === 1 ? <strong key={i} className={m.sender === 'user' ? 'text-white font-extrabold' : 'text-slate-950 font-bold'}>{part}</strong> : part
                  )}
                </p>
                <div className={`text-[9px] mt-1.5 flex items-center gap-1 font-mono ${m.sender === 'user' ? 'text-slate-400' : 'text-slate-400'}`}>
                  <Clock className="w-2.5 h-2.5" />
                  {m.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </div>
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-slate-400 p-2 text-xs">
              <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce"></span>
              <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:0.2s]"></span>
              <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:0.4s]"></span>
              <span className="text-[10px] font-medium font-mono text-slate-400 mt-0.5">Socrates is formulating a response...</span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Presets panel */}
        {messages.length === 1 && (
          <div className="px-4 py-2 border-t border-slate-100 bg-white">
            <p className="text-[10px] text-slate-400 flex items-center gap-1 mb-1 font-semibold uppercase tracking-wider">
              <HelpCircle className="w-3.5 h-3.5" />
              Frequently Asked Queries
            </p>
            <div className="flex flex-col gap-1">
              {presets.map((p, i) => (
                <button
                  key={i}
                  onClick={() => handleSend(p)}
                  className="text-left text-xs bg-slate-55 hover:bg-slate-50 text-slate-700 hover:text-slate-950 px-3 py-1.5 rounded-lg border border-slate-100 transition truncate"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Input Footer */}
        <div className="p-3 border-t border-slate-100 bg-white">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend(input);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything about libraries, policy or philosophies..."
              className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-1 focus:ring-slate-950 focus:border-slate-950 outline-none transition"
              id="chatbot-input"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="p-2.5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-100 text-white disabled:text-slate-300 rounded-xl transition shadow-md active:scale-95"
              id="send-chat-btn"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
          <p className="text-[8px] text-slate-400 text-center mt-1.5 font-mono">
            Powered by Google Gemini Language Engines. Socrates makes decisions with care.
          </p>
        </div>
      </div>
    </div>
  );
};
