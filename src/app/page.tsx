'use client';

import React, { useState, useEffect, useRef } from 'react';
import { ChatMessage, PatientSession } from '@/lib/db';

type Language = 'en' | 'am' | 'om';

const DICTIONARY = {
  en: {
    title: "Fayyaa Care",
    subtitle: "AI SYMPTOM TRIAGE",
    welcome: "How are you feeling today?",
    welcomeSub: "Explain your symptoms by voice or text. The assistant will guide you to the right care tier.",
    disclaimer: "⚠️ Important: Fayyaa is a triage and navigation tool, not a diagnostic service. It does not replace a doctor. In case of a medical emergency, call emergency services immediately.",
    placeholder: "Type your symptoms in detail...",
    emergencyDisclaimer: "Disclaimer: This is a triage and navigation tool, not a diagnostic service. In case of a medical emergency, please contact emergency services immediately.",
    historyTitle: "Past Visits",
    newChat: "New Session",
    continueChat: "Continue chatting",
    clearHistory: "Clear History",
    statusActive: "Active Intake",
    statusCompleted: "Triage Resolved",
    listening: "Listening... speak now",
    speaking: "Reading response...",
    stopRecording: "Tap to stop",
    noHistory: "No history found on this device",
    loading: "Thinking",
    recommendations: "Recommended Next Steps",
    whyTriage: "Triage Reasoning",
    tierSelfCare: "🟢 Self-care",
    tierSeeDoctor: "🟡 See a doctor soon",
    tierEmergency: "🔴 Emergency",
    templateTitle: "Or select a common symptom to get started:",
    templates: [
      {
        title: "🚨 Potential Emergency",
        desc: "Sudden chest pain radiating to left arm and shortness of breath.",
        text: "I am having sudden, sharp chest pain that spreads to my left arm, and I am finding it hard to breathe."
      },
      {
        title: "📅 Routine Doctor Visit",
        desc: "Fever of 38.5°C for 4 days with dry cough and body aches.",
        text: "I have had a fever of 38.5C for the past four days, along with a dry cough and general body aches."
      },
      {
        title: "🏠 Home Self-Care",
        desc: "Mild runny nose, sore throat, and sneezing starting this morning.",
        text: "I woke up this morning with a mild runny nose, a slightly scratchy sore throat, and I am sneezing occasionally."
      }
    ]
  },
  am: {
    title: "ፋያ ሕክምና",
    subtitle: "የህመም መለያ ረዳት",
    welcome: "ዛሬ ጤንነትዎ እንዴት ነው?",
    welcomeSub: "የህመም ምልክቶዎን በድምጽ ወይም በጽሑፍ ያስረዱ። ይህ ረዳት መድሰት ይለያ የሕክምና ደረጃ ያሳዩዎታል።",
    disclaimer: "⚠️ አስፈላጊ ማስታወሻ: ፋያ የህመም ደረጃ መለያ መሣሪያ ነው፣ ሀኪም አይደለም። ለአስቸኳይ አደጋ ሁኔታ ወዲያውኑ የአደጋ አገልግሎት ይደውሉ።",
    placeholder: "የህመም ምልክቶዎን በዝርዝር እዚህ ይጻፉ...",
    emergencyDisclaimer: "ማስጠንቀቂያ: ይህ የህመም ደረጃ መለያ መሣሪያ ነው እንጂ ሕክምና አይደለም። ለአስቸኳይ አደጋ ሁኔታ ወደሚጎርጅኝ ሆስፒታል ይሂዱ።",
    historyTitle: "የቀድሞ ታሪክ",
    newChat: "አዲስ ሁኖ ጀምር",
    continueChat: "መወያየት ቀጥል",
    clearHistory: "ታሪክ አጥፋ",
    statusActive: "መረጃ በመሰብሰብ ላይ",
    statusCompleted: "ትምሳን ተሰጥቷል",
    listening: "እያዳመጥኩ ነው... ይናገሩ",
    speaking: "ድምጽ በማሰማት ላይ...",
    stopRecording: "ለማቆም ይንኩ",
    noHistory: "በዚህ መሣሪያ ላይ ምንም ታሪክ አልተገኘም",
    loading: "በማሰብ ላይ",
    recommendations: "የሚመከሩ ቀጣይ እርምጃዎች",
    whyTriage: "የትምሳን ምክንያት",
    tierSelfCare: "🟢 በቤት ውስጥ መታከም",
    tierSeeDoctor: "🟡 ሀኪም ያማክሩ",
    tierEmergency: "🔴 የአደጋ ጊዜ እርዳታ",
    templateTitle: "ወይም ለመጀመር አንዱን የህመም ምሳሌ ይምረጡ:",
    templates: [
      {
        title: "🚨 የአደጋ ጊዜ ምልክት",
        desc: "ድንገተኛ የደረት ህመም ወደ ግራ እጅ የሚሰራጭ እና የትንፋሽ ማጣት።",
        text: "በድንገት ጠንካራ የደረት ህመም አለኝ፣ ወደ ግራ እጄ ይሰራጫል እና እንዲሁም መተንፈስ መቸገሬ አለ።"
      },
      {
        title: "📅 ሀኪም ማማከር የሚያስፈልግ",
        desc: "ለ 4 ቀናት የቆየ 38.5 ዲግሪ ትኩሳት ከደረቅ ሳልና የሰውነት ማቃዘን ጋር።",
        text: "ለአራት ቀናት የቆየ 38.5 ዲግሪ ትኩሳት አለኝ፣ ደረቅ ሳልና የሰውነት መጎዳዎትም ምልክት ይሰማኛል።"
      },
      {
        title: "🏠 በቤት ውስጥ መታከም የሚቻል",
        desc: "ቀለሉ የጉንዳን ስሜት፣ የጉሮሮ መቁሰት እና ማንጠፍ ዛሬ ጠዋት የጀመረ።",
        text: "ዛሬ ጠዋት ስሜና ቀለሉ የጉንዳን ምልክት፣ የጉሮሮ መቁሰት ስሜት ያለ እና አንጠፍጠፍ አለኝ።"
      }
    ]
  },
  om: {
    title: "Fayyaa Triage",
    subtitle: "QAJEELCHA GARGAARSA FAYYAA",
    welcome: "Har'a maaltu sitti dhagahama?",
    welcomeSub: "Mallattoolee dhukkubbii keessanii sagaleen ykn barreeffamaan ibsaa. Gargaaraan keenya tarkaanfii isiniif ta'u isinitti agarsiisa.",
    disclaimer: "⚠️ Beeksisa Barbaachisaa: Fayyaa meeshaa qindoomina yaalaa ti, qorannoo dhukkubaa miti. Dhimma hatattamaaf tajaajila hatattamaa bilbilaa.",
    placeholder: "Mallattoolee dhukkuba keessanii asitti barreessaa...",
    emergencyDisclaimer: "Beeksisa: Kun meeshaa qindoomina yaalaa ti, qorannoo dhukkubaa miti. Dhimma ariifachiisaaf hatattamaan gara buufata fayyaa ykn bilbila balaa bilbilaa.",
    historyTitle: "Seenaa Duraa",
    newChat: "Kutaa Haaraa",
    continueChat: "Itti fufaa",
    clearHistory: "Seenaa Haqi",
    statusActive: "Kutaa Hojjechaa Jiru",
    statusCompleted: "Triage Xumurame",
    listening: "Dhaggeeffachaa jira... dubbadhu",
    speaking: "Dubbachaa jira...",
    stopRecording: "Dhaabuuf cuqaasi",
    noHistory: "Seenaan duraa meeshaa kanarratti hin argamne",
    loading: "Yaadaa jira",
    recommendations: "Tarkaanfii Gochaa",
    whyTriage: "Sababa Murtee",
    tierSelfCare: "🟢 Of-kunnuunsuu",
    tierSeeDoctor: "🟡 Hakiimiin mari'adhu",
    tierEmergency: "🔴 Ariifachiisaa (Emergency)",
    templateTitle: "Yookan mallattoo dhukkubaa tokko filadhaa:",
    templates: [
      {
        title: "🚨 Dhimma Ariifachiisaa",
        desc: "Dhukkubbii qomaa tasaa gara harka bitaatti daddarbu fi harganuu dadhabuu.",
        text: "Tasa dhukkubbiin qomaa cimaan na qabe, gara harka bitaa kootti siqa, akkasumas harganuun natti ulfaateera."
      },
      {
        title: "📅 Hakiimiin Argachuu",
        desc: "Ho'a qaamaa 38.5°C guyyaa 4 qufaa gogaa fi dhukkubbii qaamaa wajjin.",
        text: "Guyyoota afuriif ho'i qaamaa koo 38.5C ta'ee qufaa gogaa fi dhukkubbii qaamaa qaba."
      },
      {
        title: "🏠 Of-Kunnuunsuu",
        desc: "Furiin salphaa, dhukkubbii kokkee fi sneezing ganama kana jalqabe.",
        text: "Ganama kana furiin salphaan, kokkee na ququccuun fi sneezing natti jalqabe."
      }
    ]
  }
};

export default function Home() {
  const [language, setLanguage] = useState<Language>('en');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [patientId, setPatientId] = useState<string>('');
  const [sessionId, setSessionId] = useState<string>('');
  const [inputText, setInputText] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingStatus, setRecordingStatus] = useState<string>('');
  const [history, setHistory] = useState<PatientSession[]>([]);
  const [triageTier, setTriageTier] = useState<string | null>(null);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [recommendations, setRecommendations] = useState<string[]>([]);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [currentlySpeakingMsgIdx, setCurrentlySpeakingMsgIdx] = useState<number | null>(null);
  const speechUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const t = DICTIONARY[language];

  useEffect(() => {
    let patId = localStorage.getItem('fayyaa-patient-id');
    if (!patId) {
      patId = `pat_${Math.random().toString(36).substring(2, 10)}`;
      localStorage.setItem('fayyaa-patient-id', patId);
    }
    setPatientId(patId);
    fetchHistory(patId);
  }, []);

  const fetchHistory = async (patId: string) => {
    try {
      const res = await fetch(`/api/history?patientId=${patId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.sessions) {
          const sorted = [...data.sessions].sort(
            (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
          );
          setHistory(sorted);
        }
      }
    } catch (err) {
      console.error('Error fetching history:', err);
    }
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const continueSession = () => {
    setIsCompleted(false);
    setTriageTier(null);
    setExplanation(null);
    setRecommendations([]);
    setSessionId('');
  };

  const startNewSession = () => {
    stopSpeaking();
    setMessages([]);
    setSessionId('');
    setTriageTier(null);
    setExplanation(null);
    setRecommendations([]);
    setIsCompleted(false);
    setInputText('');
  };

  const clearHistory = () => {
    localStorage.removeItem('fayyaa-patient-id');
    const newId = `pat_${Math.random().toString(36).substring(2, 10)}`;
    localStorage.setItem('fayyaa-patient-id', newId);
    setPatientId(newId);
    setHistory([]);
    startNewSession();
  };

  const loadPastSession = (session: PatientSession) => {
    stopSpeaking();
    setSessionId(session.sessionId);
    setLanguage(session.language);
    setMessages(session.messages);
    if (session.completed) {
      setTriageTier(session.triageTier);
      setExplanation(session.explanation);
      setRecommendations(session.recommendations);
      setIsCompleted(true);
    } else {
      setTriageTier(null);
      setExplanation(null);
      setRecommendations([]);
      setIsCompleted(false);
    }
  };

  const handleSendMessage = async (textToSend: string) => {
    if (!textToSend.trim() || isLoading) return;

    stopSpeaking();
    setInputText('');
    setIsLoading(true);

    const userMsg: ChatMessage = {
      role: 'user',
      content: textToSend,
      timestamp: new Date().toISOString(),
    };
    setMessages(prev => [...prev, userMsg]);

    try {
      const response = await fetch('/api/triage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: textToSend, language, patientId, sessionId }),
      });

      if (!response.ok) throw new Error('API server returned an error.');

      const data = await response.json();

      if (!sessionId && data.sessionId) setSessionId(data.sessionId);

      if (data.message) {
        setMessages(prev => [...prev, data.message]);
        const newMsgIndex = messages.length + 1;
        setTimeout(() => speakMessage(data.message.content, newMsgIndex), 100);
      }

      if (data.completed) {
        setTriageTier(data.triageTier);
        setExplanation(data.explanation);
        setRecommendations(data.recommendations);
        setIsCompleted(true);
      }

      fetchHistory(patientId);

    } catch (err) {
      console.error('Error sending message:', err);
      const errorMsg: ChatMessage = {
        role: 'system',
        content: 'System error: Unable to connect to triage agent. Please try again.',
        timestamp: new Date().toISOString(),
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const speakMessage = async (text: string, msgIdx: number) => {
    stopSpeaking();
    setCurrentlySpeakingMsgIdx(msgIdx);

    try {
      if (language === 'en') {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, language }),
        });

        if (res.ok) {
          const data = await res.json();
          if (data.voiceSupported && data.audioContent) {
            const audioSrc = `data:audio/mp3;base64,${data.audioContent}`;
            audioRef.current = new Audio(audioSrc);
            audioRef.current.onended = () => setCurrentlySpeakingMsgIdx(null);
            audioRef.current.play();
            return;
          }
        }
      }

      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const cleanText = text.replace(/[🟢🟡🔴]/g, '').trim();
        const utterance = new SpeechSynthesisUtterance(cleanText);

        if (language === 'am') {
          utterance.lang = 'am-ET';
        } else if (language === 'om') {
          utterance.lang = 'om-ET';
        } else {
          utterance.lang = 'en-US';
        }

        utterance.rate = 0.9;
        utterance.pitch = 1;

        const setVoiceAndSpeak = () => {
          const voices = window.speechSynthesis.getVoices();
          const matchingVoice = voices.find(v =>
            v.lang.startsWith(language === 'am' ? 'am' : language === 'om' ? 'om' : 'en')
          );
          if (matchingVoice) utterance.voice = matchingVoice;
          utterance.onend = () => setCurrentlySpeakingMsgIdx(null);
          utterance.onerror = () => setCurrentlySpeakingMsgIdx(null);
          speechUtteranceRef.current = utterance;
          window.speechSynthesis.speak(utterance);
        };

        if (window.speechSynthesis.getVoices().length === 0) {
          window.speechSynthesis.onvoiceschanged = setVoiceAndSpeak;
        } else {
          setVoiceAndSpeak();
        }
      } else {
        setCurrentlySpeakingMsgIdx(null);
      }
    } catch (error) {
      console.error('Speech synthesis error:', error);
      setCurrentlySpeakingMsgIdx(null);
    }
  };

  const stopSpeaking = () => {
    if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setCurrentlySpeakingMsgIdx(null);
  };

  const toggleRecording = async () => {
    if (isRecording) { stopRecording(); } else { await startRecording(); }
  };

  const startRecording = async () => {
    stopSpeaking();
    audioChunksRef.current = [];

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRec && (language === 'en' || language === 'am')) {
      const recognition = new SpeechRec();
      recognition.lang = language === 'am' ? 'am-ET' : 'en-US';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onstart = () => { setIsRecording(true); setRecordingStatus(t.listening); };
      recognition.onresult = (event: any) => {
        const resultText = event.results[0][0].transcript;
        if (resultText) handleSendMessage(resultText);
      };
      recognition.onerror = (event: any) => {
        console.warn('SpeechRecognition error, falling back:', event.error);
        fallbackToAudioRecorder();
      };
      recognition.onend = () => { setIsRecording(false); };
      try { recognition.start(); return; } catch (err) {
        console.warn('Failed to start SpeechRecognition:', err);
      }
    }
    fallbackToAudioRecorder();
  };

  const fallbackToAudioRecorder = async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert('Microphone access requires a secure HTTPS connection. Please type your symptoms instead.');
        setIsRecording(false);
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const options = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? { mimeType: 'audio/webm;codecs=opus' } : { mimeType: 'audio/ogg' };
      const recorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) audioChunksRef.current.push(e.data); };
      recorder.onstop = async () => {
        setIsLoading(true);
        const audioBlob = new Blob(audioChunksRef.current, { type: options.mimeType });
        stream.getTracks().forEach(track => track.stop());
        const formData = new FormData();
        formData.append('audio', audioBlob, 'record.webm');
        formData.append('language', language);
        try {
          const res = await fetch('/api/stt', { method: 'POST', body: formData });
          if (res.ok) {
            const data = await res.json();
            if (data.transcript && !data.transcript.startsWith('[STT Mock')) {
              handleSendMessage(data.transcript);
            } else if (data.transcript) { alert(data.transcript); }
          }
        } catch (err) { console.error('Failed to translate speech to text:', err); }
        finally { setIsLoading(false); }
      };
      recorder.start();
      setIsRecording(true);
      setRecordingStatus(t.listening);
    } catch (err) {
      console.error('Error accessing microphone:', err);
      alert('Unable to access microphone. Please verify site permissions or use text typing.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  return (
    <div className="app-container">
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="logo-container">
            <div className="logo-icon">F</div>
            <div>
              <h2 className="logo-text">{t.title}</h2>
              <div className="logo-subtitle">{t.subtitle}</div>
            </div>
          </div>
          <button className="btn-new-chat" style={{ width: '100%', marginTop: '1rem' }} onClick={startNewSession}>
            + {t.newChat}
          </button>
          <button
            className="btn-new-chat"
            style={{ width: '100%', marginTop: '0.5rem', background: 'transparent', border: '1px solid var(--fg-muted)', color: 'var(--fg-muted)', fontSize: '0.8rem' }}
            onClick={clearHistory}
          >
            🗑️ {t.clearHistory}
          </button>
        </div>

        <div className="history-list">
          <h3 style={{ fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--fg-muted)', marginBottom: '0.25rem' }}>
            {t.historyTitle}
          </h3>
          {history.length === 0 ? (
            <div style={{ fontSize: '0.85rem', color: 'var(--fg-muted)', padding: '1rem 0' }}>{t.noHistory}</div>
          ) : (
            history.map((h) => (
              <div
                key={h.sessionId}
                className={`history-item ${sessionId === h.sessionId ? 'active' : ''}`}
                onClick={() => loadPastSession(h)}
              >
                <div className="history-meta">
                  <span className="history-date">{new Date(h.timestamp).toLocaleDateString()}</span>
                  <span className={`tier-badge ${h.triageTier.includes('Self-care') || h.triageTier.includes('Of-kunnuunsuu') ? 'green' : h.triageTier.includes('doctor') || h.triageTier.includes('mari') ? 'yellow' : 'red'}`}>
                    {h.triageTier.replace(/🟢|🟡|🔴/g, '').trim()}
                  </span>
                </div>
                <div className="history-desc">{h.symptomsRaw}</div>
              </div>
            ))
          )}
        </div>
      </aside>

      <main className="main-chat">
        <header className="chat-header">
          <div className="header-title-container">
            <h1 className="header-title">{t.title} {t.subtitle}</h1>
            <div className="header-status">
              <span className="status-dot"></span>
              <span>{isCompleted ? t.statusCompleted : t.statusActive}</span>
            </div>
          </div>
          <div className="header-controls">
            <select
              className="lang-selector"
              value={language}
              onChange={(e) => setLanguage(e.target.value as Language)}
            >
              <option value="en">English (US)</option>
              <option value="am">አማርኛ (Amharic)</option>
              <option value="om">Oromoo (Afaan Oromo)</option>
            </select>
            <button className="btn-new-chat" onClick={startNewSession}>{t.newChat}</button>
          </div>
        </header>

        <div className="chat-messages">
          {messages.length === 0 ? (
            <div className="welcome-screen">
              <h1>{t.welcome}</h1>
              <p>{t.welcomeSub}</p>

              {/* DISCLAIMER BOX on welcome screen */}
              <div style={{
                background: 'rgba(255, 200, 0, 0.08)',
                border: '1px solid rgba(255, 200, 0, 0.35)',
                borderRadius: '8px',
                padding: '0.75rem 1rem',
                fontSize: '0.82rem',
                color: 'var(--fg-muted)',
                marginBottom: '1.5rem',
                textAlign: 'left',
                lineHeight: '1.5'
              }}>
                {t.disclaimer}
              </div>

              <div className="welcome-cards-title" style={{ textAlign: 'left', fontWeight: 600, fontSize: '0.9rem', color: 'var(--fg-muted)' }}>
                {t.templateTitle}
              </div>
              <div className="welcome-cards">
                {t.templates.map((card, idx) => (
                  <div key={idx} className="welcome-card" onClick={() => handleSendMessage(card.text)}>
                    <div className="welcome-card-title">{card.title}</div>
                    <div className="welcome-card-desc">{card.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div key={idx} className={`message-row ${msg.role}`}>
                <div className="message-bubble">
                  {msg.role === 'model' && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', marginBottom: '0.4rem' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--primary)' }}>
                        Navigator
                      </span>
                      <button
                        className={`btn-voice-out ${currentlySpeakingMsgIdx === idx ? 'speaking' : ''}`}
                        onClick={() => currentlySpeakingMsgIdx === idx ? stopSpeaking() : speakMessage(msg.content, idx)}
                      >
                        {currentlySpeakingMsgIdx === idx ? (
                          <div className="voice-visualizer">
                            <span className="visualizer-bar"></span>
                            <span className="visualizer-bar"></span>
                            <span className="visualizer-bar"></span>
                            <span className="visualizer-bar"></span>
                          </div>
                        ) : (
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                            <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                          </svg>
                        )}
                      </button>
                    </div>
                  )}

                  <div style={{ whiteSpace: 'pre-line' }}>{msg.content}</div>

                  {isCompleted && idx === messages.length - 1 && triageTier && (
                    <div className={`triage-card ${triageTier.includes('Self-care') || triageTier.includes('Of-kunnuunsuu') ? 'green' : triageTier.includes('doctor') || triageTier.includes('mari') ? 'yellow' : 'red'}`}>
                      <div className="triage-card-header">
                        <span className={`triage-card-title ${triageTier.includes('Self-care') || triageTier.includes('Of-kunnuunsuu') ? 'green' : triageTier.includes('doctor') || triageTier.includes('mari') ? 'yellow' : 'red'}`}>
                          {triageTier}
                        </span>
                      </div>
                      {explanation && (
                        <div className="triage-card-explanation">
                          <strong>{t.whyTriage}:</strong> {explanation}
                        </div>
                      )}
                      {recommendations.length > 0 && (
                        <div className="triage-card-recs">
                          <div className="triage-rec-title">{t.recommendations}</div>
                          {recommendations.map((rec, rIdx) => (
                            <div key={rIdx} className="triage-rec-item">
                              <span className="triage-rec-bullet">•</span>
                              <span>{rec}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      {/* Continue and New Session buttons */}
                      <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <button
                          className="btn-new-chat"
                          onClick={continueSession}
                          style={{ fontSize: '0.85rem', padding: '0.5rem 1rem' }}
                        >
                          💬 {t.continueChat}
                        </button>
                        <button
                          className="btn-new-chat"
                          onClick={startNewSession}
                          style={{ fontSize: '0.85rem', padding: '0.5rem 1rem', background: 'transparent', border: '1px solid var(--fg-muted)', color: 'var(--fg-muted)' }}
                        >
                          + {t.newChat}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {isLoading && (
            <div className="message-row model">
              <div className="message-bubble" style={{ display: 'inline-flex', padding: '0.8rem 1.2rem' }}>
                <div className="loading-indicator">
                  <span>{t.loading}</span>
                  <span className="loading-dots">
                    <span className="loading-dot"></span>
                    <span className="loading-dot"></span>
                    <span className="loading-dot"></span>
                  </span>
                </div>
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        <footer className="chat-input-container">
          <form className="chat-input-form" onSubmit={(e) => { e.preventDefault(); handleSendMessage(inputText); }}>
            <button
              type="button"
              className={`btn-mic ${isRecording ? 'recording' : ''}`}
              onClick={toggleRecording}
              disabled={isLoading}
              title={isRecording ? t.stopRecording : "Record Voice"}
            >
              {isRecording ? (
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="4" y="4" width="16" height="16" rx="2" ry="2"></rect>
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path>
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
                  <line x1="12" y1="19" x2="12" y2="23"></line>
                  <line x1="8" y1="23" x2="16" y2="23"></line>
                </svg>
              )}
            </button>

            <div className="text-input-wrapper">
              <input
                type="text"
                className="chat-text-input"
                placeholder={isRecording ? recordingStatus : t.placeholder}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                disabled={isLoading || isRecording}
              />
            </div>

            <button
              type="submit"
              className="btn-send"
              disabled={!inputText.trim() || isLoading || isRecording}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13"></line>
                <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
              </svg>
            </button>
          </form>
          <div className="disclaimer-text">{t.emergencyDisclaimer}</div>
        </footer>
      </main>
    </div>
  );
}
