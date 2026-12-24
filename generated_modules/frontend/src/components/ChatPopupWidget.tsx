'use client';

import React, { useState, useEffect, useRef } from 'react';
import { MessageSquare, X, Send, ChevronUp, Bot } from 'lucide-react';
import { NotificationBadge } from './NotificationBadge';

interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  timestamp: string;
  is_read: boolean;
}

interface ChatPopupWidgetProps {
  userId: string;
  chatPartnerId?: string;
}

export const ChatPopupWidget: React.FC<ChatPopupWidgetProps> = ({
  userId,
  chatPartnerId = 'hr-default-1'
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState<string>('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const fetchUnreadCount = async () => {
    try {
      const response = await fetch(`/api/messages/unread-count?user_id=${userId}`);
      if (response.ok) {
        const data = await response.json();
        setUnreadCount(data.unread_count);
      }
    } catch (error) {
      console.error('Lỗi khi tải số lượng tin nhắn chưa đọc:', error);
    }
  };

  const fetchMessages = async () => {
    try {
      const response = await fetch(`/api/messages?sender_id=${userId}&receiver_id=${chatPartnerId}`);
      if (response.ok) {
        const data = await response.json();
        setMessages(data.messages);
      }
    } catch (error) {
      console.error('Lỗi khi tải lịch sử tin nhắn:', error);
    }
  };

  useEffect(() => {
    fetchUnreadCount();
    const interval = setInterval(fetchUnreadCount, 10000);
    return () => clearInterval(interval);
  }, [userId]);

  useEffect(() => {
    if (isOpen) {
      fetchMessages();
    }
  }, [isOpen, userId, chatPartnerId]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;

    const newMessage: Message = {
      id: Date.now().toString(),
      sender_id: userId,
      receiver_id: chatPartnerId,
      content: inputValue,
      timestamp: new Date().toISOString(),
      is_read: false
    };

    try {
      const response = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newMessage)
      });

      if (response.ok) {
        setMessages((prev) => [...prev, newMessage]);
        setInputValue('');
      }
    } catch (error) {
      console.error('Lỗi khi gửi tin nhắn:', error);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end space-y-3">
      {/* Popup Chat Box */}
      {isOpen && (
        <div className="w-80 sm:w-96 h-[480px] bg-white rounded-2xl shadow-2xl border border-gray-200 flex flex-col overflow-hidden transition-all duration-300 transform scale-100">
          {/* Header */}
          <div className="bg-blue-600 text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-green-400 rounded-full animate-pulse"></div>
              <h3 className="font-semibold text-sm">Hộp thoại trao đổi tuyển dụng</h3>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-white/80 hover:text-white transition-colors p-1 rounded-full hover:bg-blue-700"
              aria-label="Đóng cửa sổ chat"
            >
              <X size={18} />
            </button>
          </div>

          {/* Messages Body */}
          <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-gray-50">
            {messages.length === 0 ? (
              <div className="text-center text-gray-400 mt-20 text-sm">
                Chưa có cuộc trò chuyện nào. Hãy bắt đầu nhắn tin ngay!
              </div>
            ) : (
              messages.map((msg) => {
                const isMe = msg.sender_id === userId;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-sm shadow-sm ${
                        isMe
                          ? 'bg-blue-600 text-white rounded-br-none'
                          : 'bg-white text-gray-800 border border-gray-200 rounded-bl-none'
                      }`}
                    >
                      {msg.content}
                    </div>
                    <span className="text-[10px] text-gray-400 mt-1 px-1">
                      {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Footer */}
          <form onSubmit={handleSendMessage} className="p-3 bg-white border-t border-gray-200 flex items-center space-x-2">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Nhập tin nhắn..."
              className="flex-1 px-4 py-2 text-sm border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <button
              type="submit"
              className="bg-blue-600 text-white p-2.5 rounded-full hover:bg-blue-700 transition-colors shadow-md flex items-center justify-center"
              aria-label="Gửi tin nhắn"
            >
              <Send size={16} />
            </button>
          </form>
        </div>
      )}

      {/* Chat Icon (Đặt ngay phía trên icon Chatbot gốc) */}
      <div className="relative flex flex-col items-center group">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="relative bg-gradient-to-tr from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white p-3.5 rounded-full shadow-xl transition-all duration-300 transform hover:scale-105 flex items-center justify-center focus:outline-none focus:ring-4 focus:ring-blue-300"
          aria-label="Mở hộp thoại tin nhắn"
        >
          <MessageSquare size={22} />
          <NotificationBadge count={unreadCount} />
        </button>
        <span className="absolute right-14 top-2 px-2.5 py-1 bg-gray-900 text-white text-xs rounded-md shadow-md opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
          Tin nhắn trực tiếp
        </span>
      </div>

      {/* Chatbot Trợ lý ảo gốc (Mô phỏng vị trí dưới cùng) */}
      <div className="relative flex items-center justify-center bg-gradient-to-tr from-emerald-600 to-teal-600 text-white p-3.5 rounded-full shadow-lg opacity-90 cursor-pointer hover:opacity-100 transition-opacity">
        <Bot size={22} />
      </div>
    </div>
  );
};
