import React, { useState, useEffect, useRef } from 'react';

// API URL của Gemini
const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=";

// Component chính của ứng dụng
const BilingualChatApp = () => {
  const [messages, setMessages] = useState([
    { id: 1, sender: 'bot', textVi: 'Xin chào! Tôi có thể giúp gì cho bạn hôm nay?', textEn: 'Hello! How can I help you today?' }
  ]);
  const [inputText, setInputText] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [isAnalyzingClipboard, setIsAnalyzingClipboard] = useState(false);
  const messagesEndRef = useRef(null);

  // Cuộn xuống tin nhắn mới nhất
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, suggestions]);

  const generateResponseAndTranslation = async (userText) => {
    setIsLoading(true);
    setSuggestions([]);
    
    // Tạo prompt cho Gemini
    const systemPrompt = `
      Bạn là một trợ lý thông minh giúp người dùng học và giao tiếp song ngữ Anh - Việt.
      Người dùng sẽ cung cấp một câu (bằng tiếng Việt hoặc tiếng Anh).
      Nhiệm vụ của bạn là:
      1. Nếu câu đầu vào là tiếng Việt, hãy dịch nó sang tiếng Anh. Nếu là tiếng Anh, dịch sang tiếng Việt.
      2. Đưa ra 3 gợi ý CÂU TRẢ LỜI cho câu nói đó (đóng vai người nghe), mỗi gợi ý phải có cả bản tiếng Anh và tiếng Việt.
      
      TRẢ VỀ KẾT QUẢ DƯỚI DẠNG JSON với cấu trúc sau, KHÔNG thêm bất kỳ văn bản nào khác:
      {
        "translatedText": "Câu dịch của người dùng",
        "detectedLanguage": "vi" hoặc "en" (ngôn ngữ gốc của người dùng),
        "suggestions": [
          { "vi": "Gợi ý trả lời 1 tiếng Việt", "en": "Suggestion 1 English" },
          { "vi": "Gợi ý trả lời 2 tiếng Việt", "en": "Suggestion 2 English" },
          { "vi": "Gợi ý trả lời 3 tiếng Việt", "en": "Suggestion 3 English" }
        ]
      }
    `;

    const payload = {
      contents: [{ parts: [{ text: userText }] }],
      systemInstruction: { parts: [{ text: systemPrompt }] },
      generationConfig: { responseMimeType: "application/json" }
    };

    try {
      const response = await fetch(GEMINI_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      const data = await response.json();
      
      if (data.candidates && data.candidates.length > 0) {
        const jsonText = data.candidates[0].content.parts[0].text;
        const result = JSON.parse(jsonText);
        
        // Thêm tin nhắn của người dùng với bản dịch
        const newUserMsg = {
          id: Date.now(),
          sender: 'user',
          textVi: result.detectedLanguage === 'vi' ? userText : result.translatedText,
          textEn: result.detectedLanguage === 'en' ? userText : result.translatedText,
        };
        
        setMessages(prev => [...prev, newUserMsg]);
        
        // Cập nhật gợi ý
        if (result.suggestions && result.suggestions.length > 0) {
          setSuggestions(result.suggestions);
        }
      }
    } catch (error) {
      console.error("Lỗi khi gọi API:", error);
      // Xử lý lỗi cơ bản nếu API thất bại
      setMessages(prev => [...prev, {
        id: Date.now(),
        sender: 'user',
        textVi: userText,
        textEn: "Translation failed"
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendMessage = () => {
    if (!inputText.trim()) return;
    
    generateResponseAndTranslation(inputText);
    setInputText('');
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      handleSendMessage();
    }
  };

  // Xử lý khi chọn một câu gợi ý
  const handleSelectSuggestion = (suggestion) => {
    const lastMsg = messages[messages.length - 1];
    const nextSender = (lastMsg && lastMsg.sender === 'user') ? 'bot' : 'user';

    const newMsg = {
      id: Date.now(),
      sender: nextSender,
      textVi: suggestion.vi,
      textEn: suggestion.en
    };
    
    setMessages(prev => [...prev, newMsg]);
    setSuggestions([]); 
  };

  const handleReadClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) return;

      setIsAnalyzingClipboard(true);
      setSuggestions([]);

      const systemPrompt = `
        Người dùng vừa copy một tin nhắn từ một ứng dụng chat khác (do người khác gửi đến) để nhờ bạn phân tích.
        Tin nhắn gốc: "${text}"
        Nhiệm vụ của bạn là:
        1. Dịch tin nhắn đó sang ngôn ngữ còn lại (Anh/Việt).
        2. Đóng vai người dùng, đưa ra 3 gợi ý CÂU TRẢ LỜI tự nhiên nhất để đáp lại tin nhắn đó.

        TRẢ VỀ KẾT QUẢ DƯỚI DẠNG JSON với cấu trúc sau, KHÔNG thêm bất kỳ văn bản nào khác:
        {
          "translatedText": "Bản dịch của tin nhắn gốc",
          "detectedLanguage": "vi" hoặc "en" (ngôn ngữ của tin nhắn gốc),
          "suggestions": [
            { "vi": "Gợi ý trả lời 1 tiếng Việt", "en": "Suggestion 1 English" },
            { "vi": "Gợi ý trả lời 2 tiếng Việt", "en": "Suggestion 2 English" },
            { "vi": "Gợi ý trả lời 3 tiếng Việt", "en": "Suggestion 3 English" }
          ]
        }
      `;

      const payload = {
        contents: [{ parts: [{ text: text }] }],
        systemInstruction: { parts: [{ text: systemPrompt }] },
        generationConfig: { responseMimeType: "application/json" }
      };

      const response = await fetch(GEMINI_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (data.candidates && data.candidates.length > 0) {
        const jsonText = data.candidates[0].content.parts[0].text;
        const result = JSON.parse(jsonText);

        const newPartnerMsg = {
          id: Date.now(),
          sender: 'bot',
          textVi: result.detectedLanguage === 'vi' ? text : result.translatedText,
          textEn: result.detectedLanguage === 'en' ? text : result.translatedText,
          isExternal: true
        };

        setMessages(prev => [...prev, newPartnerMsg]);

        if (result.suggestions && result.suggestions.length > 0) {
          setSuggestions(result.suggestions);
        }
      }
    } catch (error) {
      console.error("Lỗi đọc clipboard:", error);
      alert("Không thể tự động đọc clipboard. Hãy đảm bảo bạn đã cấp quyền cho trình duyệt.");
    } finally {
      setIsAnalyzingClipboard(false);
    }
  };

  const handleTranslateInput = async () => {
    if (!inputText.trim() || isTranslating) return;
    setIsTranslating(true);
    
    const prompt = `Dịch đoạn văn bản sau sang ngôn ngữ còn lại (Vi->En hoặc En->Vi), chỉ trả về văn bản dịch, không giải thích thêm: "${inputText}"`;
    
    const payload = {
      contents: [{ parts: [{ text: prompt }] }]
    };

    try {
      const response = await fetch(GEMINI_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await response.json();
      if (data.candidates && data.candidates[0].content) {
         setInputText(data.candidates[0].content.parts[0].text);
      }
    } catch (error) {
       console.error("Lỗi dịch:", error);
    } finally {
       setIsTranslating(false);
    }
  };


  return (
    <div className="flex justify-center items-center h-[100dvh] bg-gray-100 sm:p-4 font-sans text-gray-800">
      
      <div className="w-full max-w-2xl h-full sm:h-[90vh] bg-white sm:rounded-2xl shadow-xl flex flex-col overflow-hidden border-0 sm:border border-gray-200">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-700 text-white p-3 sm:p-4 shadow-md z-10 flex justify-between items-center">
          <div>
            <h1 className="text-lg sm:text-xl font-bold flex items-center gap-2">
              <svg className="w-5 h-5 sm:w-6 sm:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>
              Bilingual Chat Assistant
            </h1>
            <p className="text-xs sm:text-sm opacity-80 mt-1">Hội thoại Song ngữ Việt - Anh</p>
          </div>
        </div>

        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4 sm:space-y-6 bg-gray-50">
          {messages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] sm:max-w-[80%] rounded-2xl p-3 sm:p-4 shadow-sm ${msg.sender === 'user' ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-white border border-gray-200 rounded-tl-none'} ${msg.isExternal ? 'ring-2 ring-indigo-400 bg-indigo-50' : ''}`}>
                
                {msg.isExternal && (
                  <div className="mb-2 pb-2 border-b border-indigo-200 text-[9px] sm:text-[10px] font-bold text-indigo-600 flex items-center gap-1 uppercase tracking-wider">
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>
                    Đã copy từ ứng dụng khác
                  </div>
                )}

                {/* Tiếng Việt */}
                <div className="mb-2">
                  <span className="text-[10px] sm:text-xs font-semibold opacity-70 uppercase tracking-wider mb-1 block">Tiếng Việt</span>
                  <p className="text-[14px] sm:text-[15px] leading-relaxed">{msg.textVi}</p>
                </div>
                
                {/* Divider */}
                <div className={`h-px w-full my-2 sm:my-3 ${msg.sender === 'user' ? 'bg-blue-400 opacity-50' : 'bg-gray-200'}`}></div>
                
                {/* Tiếng Anh */}
                <div>
                  <span className="text-[10px] sm:text-xs font-semibold opacity-70 uppercase tracking-wider mb-1 block">English</span>
                  <p className="text-[14px] sm:text-[15px] leading-relaxed italic">{msg.textEn}</p>
                </div>
                
              </div>
            </div>
          ))}
          
          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-white border border-gray-200 rounded-2xl rounded-tl-none p-3 shadow-sm flex items-center space-x-2">
                <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce"></div>
                <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                <span className="text-xs sm:text-sm text-gray-500 ml-2">Đang phân tích và dịch...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Suggestions Area */}
        {suggestions.length > 0 && (
          <div className="bg-indigo-50 border-t border-indigo-100 p-2 sm:p-3 shadow-inner max-h-[40vh] overflow-y-auto">
            <h3 className="text-[10px] sm:text-xs font-bold text-indigo-800 uppercase tracking-wider mb-2 flex items-center">
              <svg className="w-3 h-3 sm:w-4 sm:h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
              Gợi ý trả lời (Suggestions):
            </h3>
            <div className="flex flex-col space-y-2">
              {suggestions.map((suggestion, index) => (
                <div key={index} className="flex gap-2 items-stretch">
                  <button 
                    onClick={() => handleSelectSuggestion(suggestion)}
                    className="flex-1 text-left bg-white border border-indigo-200 hover:border-indigo-400 active:bg-indigo-100 transition-colors rounded-xl p-2 sm:p-3 shadow-sm"
                  >
                    <p className="text-xs sm:text-sm text-gray-800 font-medium">{suggestion.vi}</p>
                    <p className="text-[11px] sm:text-xs text-gray-500 italic mt-1">{suggestion.en}</p>
                  </button>
                  <button
                    onClick={() => navigator.clipboard.writeText(suggestion.en + "\n" + suggestion.vi)}
                    className="px-2 sm:px-3 flex-shrink-0 bg-white border border-indigo-200 text-indigo-500 active:bg-indigo-500 active:text-white transition-colors rounded-xl shadow-sm flex flex-col items-center justify-center"
                  >
                    <svg className="w-4 h-4 sm:w-5 sm:h-5 mb-0.5 sm:mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                    <span className="text-[9px] sm:text-[10px] font-bold uppercase">Copy</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Input Area */}
        <div className="p-2 sm:p-4 bg-white border-t border-gray-200">
          <div className="flex items-center bg-gray-100 rounded-full border border-gray-300 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-200 transition-all p-1 shadow-inner">
            
            {/* Nút Đọc từ Clipboard */}
            <button
              onClick={handleReadClipboard}
              disabled={isLoading || isAnalyzingClipboard}
              className={`p-1.5 sm:p-2 ml-0.5 sm:ml-1 rounded-full transition-colors flex-shrink-0 ${(isLoading || isAnalyzingClipboard) ? 'opacity-50 cursor-not-allowed text-gray-400' : 'text-indigo-600 hover:bg-indigo-200 hover:shadow-sm'}`}
            >
              {isAnalyzingClipboard ? (
                <svg className="animate-spin w-4 h-4 sm:w-5 sm:h-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
              ) : (
                <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
              )}
            </button>

            {/* Input */}
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Nhập tin nhắn..."
              className="flex-1 bg-transparent py-2 px-2 sm:py-3 sm:px-4 outline-none text-gray-700 min-w-0 text-sm sm:text-base"
              disabled={isLoading}
            />
            
            {/* Translate Button */}
            <button 
              onClick={handleTranslateInput}
              disabled={!inputText.trim() || isTranslating || isLoading}
              className={`p-1.5 sm:p-2 mx-0.5 sm:mx-1 flex-shrink-0 rounded-full text-gray-500 transition-colors ${!inputText.trim() || isTranslating ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-200 hover:text-indigo-600'}`}
            >
              {isTranslating ? (
                <svg className="animate-spin w-4 h-4 sm:w-5 sm:h-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
              ) : (
                <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129" /></svg>
              )}
            </button>

            {/* Send Button */}
            <button 
              onClick={handleSendMessage}
              disabled={!inputText.trim() || isLoading}
              className={`bg-blue-600 hover:bg-blue-700 text-white rounded-full p-2 sm:p-3 flex-shrink-0 transition-transform ${!inputText.trim() || isLoading ? 'opacity-50 cursor-not-allowed' : 'hover:scale-105 shadow-md active:scale-95'}`}
            >
              <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BilingualChatApp;