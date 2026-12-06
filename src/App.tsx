import { useEffect, useRef, useState } from 'react';
import { api, auth, image, notifications } from './lib/alpha-client';
import * as mammoth from 'mammoth/mammoth.browser';
import * as XLSX from 'xlsx';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/legacy/build/pdf.worker.mjs', import.meta.url).toString();

type User = { userId: string; name?: string; email?: string };
type Message = {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt?: number;
  source?: string;
};
type Memory = {
  id: string;
  content: string;
  createdAt?: number;
  category?: string;
};
type Preference = { id: string; content: string; rationale: string; createdAt: number };
type Approval = { id: string; title: string; details: string; status: string; createdAt: number };
type Mission = { id: string; title: string; done: boolean; createdAt: number; remindAt?: number; priority?: 'low' | 'normal' | 'high' | 'urgent'; project?: string };
type DocumentReport = { id: string; filename: string; sourceType?: string; extractedText?: string; title: string; summary: string; keyPoints: string[]; actionItems: string[]; questions: string[]; createdAt: number };
type NotificationItem = { id: string; title: string; body: string; createdAt: number; readAt?: number };
type AgentRun = { id: string; agent_id: string; status: string; started_at: number; finished_at?: number; duration_ms?: number; input_chars: number; output_chars: number; tool_count: number; error_code?: string };
type AgentEvent = { id: string; runId: string; eventType: string; toolName?: string; durationMs?: number; success?: number; summary?: string; createdAt: number };
type ResearchItem = { id: string; title: string; url: string; summary: string; createdAt: number };
type WakeRecognition = { lang: string; continuous: boolean; interimResults: boolean; onresult: ((event: any) => void) | null; onerror: ((event: any) => void) | null; onend: (() => void) | null; start: () => void; stop: () => void };

const starter: Message[] = [
  {
    role: 'assistant',
    content:
      'I’m Alpha. I can think with you, organize your missions, and keep the memories you choose to save. What should we work on?',
  },
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authBusy, setAuthBusy] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [systemHealth, setSystemHealth] = useState<'checking' | 'online' | 'offline'>('checking');
  const [messages, setMessages] = useState<Message[]>(starter);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [draft, setDraft] = useState('');
  const [url, setUrl] = useState('');
  const [research, setResearch] = useState('');
  const [researchMeta, setResearchMeta] = useState<ResearchItem | null>(null);
  const [researchHistory, setResearchHistory] = useState<ResearchItem[]>([]);
  const [agentRuns, setAgentRuns] = useState<AgentRun[]>([]);
  const [agentEvents, setAgentEvents] = useState<AgentEvent[]>([]);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<'chat' | 'missions' | 'notifications' | 'memory' | 'research' | 'documents' | 'access' | 'settings' | 'activity'>('chat');
  const [missions, setMissions] = useState<Mission[]>([]);
  const [documents, setDocuments] = useState<DocumentReport[]>([]);
  const [notificationItems, setNotificationItems] = useState<NotificationItem[]>([]);
  const [pushStatus, setPushStatus] = useState('Push notifications not enabled on this device');
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [documentBusy, setDocumentBusy] = useState(false);
  const [activeDocument, setActiveDocument] = useState<DocumentReport | null>(null);
  const [documentSearch, setDocumentSearch] = useState('');
  const [screenSharing, setScreenSharing] = useState(false);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement>(null);
  const [audioFileBusy, setAudioFileBusy] = useState(false);
  const audioFileInputRef = useRef<HTMLInputElement>(null);
  const documentInputRef = useRef<HTMLInputElement>(null);
  const [missionDraft, setMissionDraft] = useState('');
  const [missionReminderDraft, setMissionReminderDraft] = useState('');
  const [missionPriorityDraft, setMissionPriorityDraft] = useState<'low' | 'normal' | 'high' | 'urgent'>('normal');
  const [missionProjectDraft, setMissionProjectDraft] = useState('');
  const [missionFilter, setMissionFilter] = useState<'all' | 'active' | 'done'>('all');
  const [editingMissionId, setEditingMissionId] = useState<string | null>(null);
  const [editMissionTitle, setEditMissionTitle] = useState('');
  const [editMissionPriority, setEditMissionPriority] = useState<'low' | 'normal' | 'high' | 'urgent'>('normal');
  const [editMissionProject, setEditMissionProject] = useState('');
  const [missionBusy, setMissionBusy] = useState(false);
  const [preferences, setPreferences] = useState<Preference[]>([]);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [memoryQuery, setMemoryQuery] = useState('');
  const [memoryResults, setMemoryResults] = useState<Memory[]>([]);
  const [notice, setNotice] = useState('');
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [recording, setRecording] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const [wakeEnabled, setWakeEnabled] = useState(false);
  const [wakeStatus, setWakeStatus] = useState('Wake phrase off');
  const wakeStreamRef = useRef<MediaStream | null>(null);
  const wakeContextRef = useRef<AudioContext | null>(null);
  const wakeFrameRef = useRef<number | null>(null);
  const wakeRecognitionRef = useRef<WakeRecognition | null>(null);
  const lastClapRef = useRef(0);
  const recognitionTimeoutRef = useRef<number | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [isIosDevice, setIsIosDevice] = useState(false);
  const [appInstalled, setAppInstalled] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const checkHealth = async () => {
      try {
        const result = await api.get('/api/health');
        if (active) setSystemHealth(result.data?.ok ? 'online' : 'offline');
      } catch {
        if (active) setSystemHealth('offline');
      }
    };
    void checkHealth();
    const timer = window.setInterval(() => { void checkHealth(); }, 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    const userAgent = window.navigator.userAgent.toLowerCase();
    setIsIosDevice(/iphone|ipad|ipod/.test(userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
    setAppInstalled(window.matchMedia('(display-mode: standalone)').matches || Boolean((navigator as any).standalone));
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./service-worker.js').catch(() => undefined);
    }
    const handleInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as any);
    };
    const handleAppInstalled = () => {
      setAppInstalled(true);
      setInstallPrompt(null);
      setNotice('Alpha is installed on this phone. You can open it from your home screen.');
    };
    window.addEventListener('beforeinstallprompt', handleInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  useEffect(() => {
    auth
      .getUser()
      .then(async current => {
        setUser(current);
        setAuthReady(true);
        if (current) {
          try {
            const [history, saved, taskList, learning, actionQueue, notificationList, docList, activity, researchList] = await Promise.all([
              api.get('/api/chat/history'),
              api.get('/api/memories'),
              api.get('/api/tasks'),
              api.get('/api/preferences'),
              api.get('/api/approvals'),
              api.get('/api/notifications'),
              api.get('/api/documents'),
              api.get('/api/agents/activity'),
              api.get('/api/research/history'),
            ]);
            if (history.data.messages?.length) setMessages(history.data.messages);
            setMemories(saved.data.memories || []);
            setMissions(taskList.data.tasks || []);
            setPreferences(learning.data.preferences || []);
            setApprovals(actionQueue.data.approvals || []);
            setNotificationItems(notificationList.data.notifications || []);
            setDocuments(docList.data.documents || []);
            setAgentRuns(activity.data.runs || []);
            setAgentEvents(activity.data.events || []);
            setResearchHistory(researchList.data.research || []);
          } catch {
            setNotice(
              'Could not load your saved Alpha data. Please refresh or sign in again.'
            );
          }
        }
      })
      .catch(() => {
        setAuthReady(true);
        setNotice('Sign-in could not be restored. Please try again.');
      });
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (screenSharing && screenVideoRef.current && screenStreamRef.current) {
      screenVideoRef.current.srcObject = screenStreamRef.current;
    }
  }, [screenSharing]);

  useEffect(() => {
    if (!user) return;
    return notifications.onMessage(payload => {
      const message = payload.notification;
      if (message) setNotice(message.title + ': ' + message.body);
      api.get('/api/notifications').then(result => setNotificationItems(result.data.notifications || [])).catch(() => undefined);
    });
  }, [user]);


  useEffect(() => {
    if (!authReady || user) return;
    const w = window as any;
    const renderGoogleButton = () => {
      if (!w.google?.accounts?.id) return;
      w.google.accounts.id.initialize({
        client_id: "1022828826597-a83fg4hkidfm0b40kf2hi71qb3aqb7ms.apps.googleusercontent.com",
        callback: (response: { credential: string }) => { void signInWithGoogle(response.credential); },
      });
      const target = document.getElementById('alpha-google-button');
      if (target) {
        target.innerHTML = '';
        w.google.accounts.id.renderButton(target, {
          theme: 'outline', size: 'large', shape: 'rectangular', text: 'continue_with', width: 320,
        });
      }
    };
    if (w.google?.accounts?.id) { renderGoogleButton(); return; }
    const existing = document.querySelector('script[data-alpha-google="true"]') as HTMLScriptElement | null;
    if (existing) { existing.addEventListener('load', renderGoogleButton); return; }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.alphaGoogle = 'true';
    script.onload = renderGoogleButton;
    document.head.appendChild(script);
  }, [authReady, user]);

  async function installAlpha() {
    if (appInstalled) return;
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setNotice(choice.outcome === 'accepted' ? 'Alpha installation started. Follow your phone prompts to finish.' : 'You can install Alpha later from this browser.');
      setInstallPrompt(null);
      return;
    }
    if (isIosDevice) {
      setNotice('To install Alpha on iPhone: open this page in Safari, tap Share, choose Add to Home Screen, then tap Add.');
    } else {
      setNotice('To install Alpha on Android: open Chrome’s menu (⋮), choose Install app or Add to Home screen, then confirm.');
    }
  }

  async function finishSignIn(current: User, successMessage: string) {
    setUser(current);
    setAuthReady(true);
    const [history, saved, taskList, learning, actionQueue, notificationList, docList, activity, researchList] = await Promise.all([
      api.get('/api/chat/history'), api.get('/api/memories'), api.get('/api/tasks'),
      api.get('/api/preferences'), api.get('/api/approvals'), api.get('/api/notifications'), api.get('/api/documents'),
      api.get('/api/agents/activity'), api.get('/api/research/history'),
    ]);
    if (history.data.messages?.length) setMessages(history.data.messages);
    setMemories(saved.data.memories || []);
    setMissions(taskList.data.tasks || []);
    setPreferences(learning.data.preferences || []);
    setApprovals(actionQueue.data.approvals || []);
    setNotificationItems(notificationList.data.notifications || []);
    setDocuments(docList.data.documents || []);
    setAgentRuns(activity.data.runs || []);
    setAgentEvents(activity.data.events || []);
    setResearchHistory(researchList.data.research || []);
    setNotice(successMessage);
  }

  async function signInWithGoogle(credential: string) {
    if (authBusy) return;
    setAuthBusy(true);
    setNotice('');
    try {
      const current = await auth.googleSignIn(credential);
      await finishSignIn(current, 'Welcome to Alpha.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Google sign-in failed. Please try again.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function signIn() {
    if (authBusy) return;
    setAuthBusy(true);
    setNotice('');
    try {
      const current = await auth.signIn(authEmail.trim(), authPassword, authName.trim(), authMode === 'register');
      await finishSignIn(current, authMode === 'register' ? 'Your Alpha account is ready.' : 'Welcome back.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Sign-in failed. Please check your details.');
    } finally {
      setAuthBusy(false);
    }
  }

  function speakText(text: string) {
    if (!('speechSynthesis' in window)) {
      setNotice('Speech playback is not supported by this browser.');
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1;
    window.speechSynthesis.speak(utterance);
  }

  function stopWakeListener() {
    if (wakeFrameRef.current !== null) cancelAnimationFrame(wakeFrameRef.current);
    wakeFrameRef.current = null;
    if (recognitionTimeoutRef.current !== null) window.clearTimeout(recognitionTimeoutRef.current);
    recognitionTimeoutRef.current = null;
    try { wakeRecognitionRef.current?.stop(); } catch { /* already stopped */ }
    wakeRecognitionRef.current = null;
    wakeStreamRef.current?.getTracks().forEach(track => track.stop());
    wakeStreamRef.current = null;
    void wakeContextRef.current?.close();
    wakeContextRef.current = null;
    setWakeEnabled(false);
    setWakeStatus('Wake phrase off');
  }

  async function announceUnreadNotifications(greeting = '') {
    try {
      const result = await api.get('/api/notifications');
      const items = (result.data.notifications || []) as NotificationItem[];
      setNotificationItems(items);
      const unread = items.filter(item => !item.readAt).slice(0, 3);
      if (!unread.length) {
        speakText(greeting + (greeting ? ' ' : '') + 'You have no unread Alpha notifications.');
        return;
      }
      const briefing = unread.map((item, index) => (index + 1) + '. ' + item.title + '. ' + item.body).join('. ');
      speakText(greeting + (greeting ? ' ' : '') + 'You have ' + unread.length + ' unread notification' + (unread.length === 1 ? '' : 's') + '. ' + briefing);
    } catch {
      speakText(greeting + (greeting ? ' ' : '') + 'I could not load your notifications just now.');
    }
  }

  async function enableDeviceNotifications() {
    try {
      const environment = await notifications.getEnvironment();
      if (!environment.isSupported) {
        const guidance = await notifications.getEnableGuidance();
        setPushStatus(guidance.message);
        setNotice(guidance.steps.join(' '));
        return;
      }
      await notifications.subscribe();
      const updated = await notifications.getEnvironment();
      setPushStatus('Enabled on this ' + updated.platform + ' device');
      setNotice('Push notifications enabled on this device. Enable them separately on your other devices.');
    } catch (error) {
      setPushStatus('Could not enable notifications');
      setNotice(error instanceof Error ? error.message : 'Notification permission could not be enabled.');
    }
  }

  async function markNotificationRead(id: string) {
    try {
      await api.post('/api/notifications/' + encodeURIComponent(id) + '/read', {});
      setNotificationItems(current => current.map(item => item.id === id ? { ...item, readAt: Date.now() } : item));
    } catch {
      setNotice('That notification could not be marked as read.');
    }
  }

  function startWakeRecognition() {
    const browserWindow = window as any;
    const Recognition = browserWindow.SpeechRecognition || browserWindow.webkitSpeechRecognition;
    if (!Recognition) {
      setWakeStatus('Speech recognition unavailable in this browser');
      return;
    }
    if (wakeRecognitionRef.current) return;
    const recognition = new Recognition() as WakeRecognition;
    recognition.lang = 'en-US';
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.onresult = (event: any) => {
      let heard = '';
      for (let index = event.resultIndex || 0; index < event.results.length; index++) {
        heard += event.results[index][0]?.transcript || '';
      }
      if (/\balpha\b/i.test(heard)) {
        const displayName = user?.name?.trim() || user?.email?.split('@')[0] || 'there';
        setWakeStatus('Wake phrase recognized');
        try { recognition.stop(); } catch { /* recognition may have ended */ }
        window.setTimeout(() => {
          void announceUnreadNotifications('Yes please, ' + displayName + '.');
        }, 350);
      }
    };
    recognition.onerror = () => setWakeStatus('Could not hear the wake phrase — try again');
    recognition.onend = () => {
      if (wakeRecognitionRef.current === recognition) wakeRecognitionRef.current = null;
      if (wakeStreamRef.current) setWakeStatus('Listening for two claps');
    };
    wakeRecognitionRef.current = recognition;
    setWakeStatus('Two claps detected — say Alpha');
    try {
      recognition.start();
      recognitionTimeoutRef.current = window.setTimeout(() => {
        try { recognition.stop(); } catch { /* timed out */ }
      }, 6500);
    } catch {
      wakeRecognitionRef.current = null;
      setWakeStatus('Voice recognition could not start');
    }
  }

  async function startWakeListener() {
    if (wakeEnabled) return;
    const browserWindow = window as any;
    const AudioContextClass = window.AudioContext || browserWindow.webkitAudioContext;
    if (!navigator.mediaDevices?.getUserMedia || !AudioContextClass) {
      setNotice('Wake listening needs microphone access and a supported browser over HTTPS.');
      return;    }
    if (!(browserWindow.SpeechRecognition || browserWindow.webkitSpeechRecognition)) {
      setNotice('Wake-word speech recognition is not supported in this browser. Try current Chrome or Edge.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } });
      const context = new AudioContextClass() as AudioContext;
      const source = context.createMediaStreamSource(stream);
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      const samples = new Uint8Array(analyser.fftSize);
      wakeStreamRef.current = stream;
      wakeContextRef.current = context;
      setWakeEnabled(true);
      setWakeStatus('Listening for two claps');
      lastClapRef.current = 0;
      const detectClaps = () => {
        if (!wakeStreamRef.current) return;
        analyser.getByteTimeDomainData(samples);
        let peak = 0;
        let sum = 0;
        for (let index = 0; index < samples.length; index++) {
          const amplitude = Math.abs(samples[index] - 128) / 128;
          if (amplitude > peak) peak = amplitude;
          sum += amplitude * amplitude;
        }
        const rms = Math.sqrt(sum / samples.length);
        const now = Date.now();
        if (peak > 0.72 && rms > 0.10 && now - lastClapRef.current > 220) {
          if (now - lastClapRef.current < 950) {
            lastClapRef.current = 0;
            startWakeRecognition();
          } else {
            lastClapRef.current = now;
            setWakeStatus('One clap detected — clap once more');
          }
        }
        wakeFrameRef.current = requestAnimationFrame(detectClaps);
      };
      detectClaps();
    } catch {
      setNotice('Microphone permission was not granted. Allow microphone access to enable the wake phrase.');
      stopWakeListener();
    }
  }

  useEffect(() => () => {
    if (wakeFrameRef.current !== null) cancelAnimationFrame(wakeFrameRef.current);
    try { wakeRecognitionRef.current?.stop(); } catch { /* cleanup */ }
    wakeStreamRef.current?.getTracks().forEach(track => track.stop());
    void wakeContextRef.current?.close();
  }, []);

  async function startVoiceCapture() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setNotice('Voice recording is not supported here. Try a current browser over HTTPS.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = event => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach(track => track.stop());
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size > 2 * 1024 * 1024) {
          setNotice('That recording is over 2 MB. Please record a shorter message.');
          return;
        }
        const reader = new FileReader();
        reader.onload = async () => {
          const data = String(reader.result || '').split(',')[1];
          if (!data) {
            setNotice('The recording could not be read. Please try again.');
            return;
          }
          try {
            const result = await api.post('/api/voice/transcribe', {
              audio: { data, mimeType: (blob.type || 'audio/webm').split(';')[0] },
            });
            const transcript = String(result.data.transcript || '').trim();
            if (transcript) {
              setDraft(current => [current, transcript].filter(Boolean).join(' '));
              setNotice('Voice transcribed. Review it, then send to Alpha.');
            } else setNotice('No clear speech was detected.');
          } catch (error) {
            setNotice(error instanceof Error ? error.message : 'Voice transcription failed.');
          }
        };
        reader.readAsDataURL(blob);
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
      setNotice('Listening… select Stop when you are finished.');
    } catch {
      setNotice('Microphone access was not granted. Check your browser permissions.');
    }
  }

  function stopVoiceCapture() {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
      recorderRef.current = null;
    }
    setRecording(false);
  }

  async function sendMessage() {
    const content = draft.trim();
    if ((!content && !selectedImage) || busy) return;
    setDraft('');
    setMessages(current => [...current, { role: 'user', content: content || 'Please describe this image.' }]);
    setBusy(true);
    setNotice('');
    try {
      let imagePayload: { data: string; mimeType: string } | undefined;
      if (selectedImage) {
        const prepared = await image.resizeIfNeeded(selectedImage);
        imagePayload = { data: prepared.data, mimeType: prepared.mimeType };
      }
      const result = await api.post('/api/chat', {
        message: content || 'Please describe this image.',
        ...(imagePayload ? { image: imagePayload } : {}),
      });
      setSelectedImage(null);
      if (imageInputRef.current) imageInputRef.current.value = '';
      setMessages(current => [
        ...current,
        { role: 'assistant', content: result.data.message?.content || result.data.reply || 'Alpha could not produce a reply.' },
      ]);
      if (result.data.memories) setMemories(result.data.memories);
    } catch (error) {
      setMessages(current => [
        ...current,
        {
          role: 'assistant',
          content:
            'I hit a problem reaching my reasoning service. Your message is still visible here; please try again.',
        },
      ]);
      setNotice(error instanceof Error ? error.message : 'The request failed.');
    } finally {
      setBusy(false);
    }
  }

  async function analyzeDocument() {
    if (!documentFile || documentBusy) return;
    setDocumentBusy(true);
    setNotice('');
    try {
      const filename = documentFile.name;
      const extension = filename.toLowerCase().split('.').pop() || '';
      const isImage = /^image\/(jpeg|png|webp)$/.test(documentFile.type);
      let payload: { filename: string; sourceType: string; content?: string; image?: { data: string; mimeType: string } };
      if (isImage) {
        const prepared = await image.resizeIfNeeded(documentFile);
        payload = { filename, sourceType: 'image', image: { data: prepared.data, mimeType: prepared.mimeType } };
      } else {
        let content = '';
        if (extension === 'pdf' || documentFile.type === 'application/pdf') {
          const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await documentFile.arrayBuffer()) }).promise;
          const pages: string[] = [];
          for (let pageNo = 1; pageNo <= pdf.numPages; pageNo += 1) {
            const page = await pdf.getPage(pageNo);
            const textContent = await page.getTextContent();
            pages.push(textContent.items.map(item => ('str' in item ? item.str : '')).join(' '));
            if (pages.join('\n').length > 60000) break;
          }
          content = pages.join('\n\n');
        } else if (extension === 'docx') {
          const result = await mammoth.extractRawText({ arrayBuffer: await documentFile.arrayBuffer() });
          content = result.value;
        } else if (extension === 'xlsx' || extension === 'xls') {
          const workbook = XLSX.read(await documentFile.arrayBuffer(), { type: 'array' });
          content = workbook.SheetNames.map(name => 'SHEET: ' + name + '\n' + XLSX.utils.sheet_to_csv(workbook.Sheets[name])).join('\n\n');
        } else {
          content = await documentFile.text();
        }
        if (!content.trim()) throw new Error('No readable text was found. Scanned PDFs may need OCR from a page image.');
        if (content.length > 60000) throw new Error('Extracted document text exceeds 60,000 characters. Please use a smaller file.');
        payload = { filename, sourceType: extension || 'text', content };
      }
      const result = await api.post('/api/documents/analyze', payload);
      setDocuments(current => [result.data.report, ...current]);
      setActiveDocument(result.data.report);
      setDocumentFile(null);
      if (documentInputRef.current) documentInputRef.current.value = '';
      setNotice('Document analyzed and saved to your private library.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Document analysis failed. Please try again.');
    } finally {
      setDocumentBusy(false);
    }
  }

  async function addDocumentAction(report: DocumentReport, index: number) {
    try {
      const result = await api.post('/api/documents/' + report.id + '/actions/' + index, {});
      setMissions(current => [result.data.task, ...current]);
      setNotice('Action item added to Missions.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not add this action item.');
    }
  }

  async function startScreenShare() {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setNotice('This browser does not support screen sharing. Many phone browsers do not expose this permission.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      screenStreamRef.current = stream;
      setScreenSharing(true);
      stream.getVideoTracks()[0]?.addEventListener('ended', stopScreenShare);
      setNotice('Screen sharing is active only for this browser session. You can stop it at any time.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Screen sharing was cancelled or unavailable.');
    }
  }

  function stopScreenShare() {
    screenStreamRef.current?.getTracks().forEach(track => track.stop());
    screenStreamRef.current = null;
    setScreenSharing(false);
  }

  async function inspectSharedScreen() {
    const video = screenVideoRef.current;
    if (!video || video.readyState < 2) {
      setNotice('Wait for the shared screen preview to become ready.');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.82));
    if (!blob) {
      setNotice('Could not capture a frame from the shared screen.');
      return;
    }
    setSelectedImage(new File([blob], 'shared-screen.jpg', { type: 'image/jpeg' }));
    setDraft('Please inspect the screen I explicitly shared. Describe what is visible and help with my request.');
    setTab('chat');
    setNotice('A single frame is ready to send to Alpha. Review it in the chat composer before sending.');
  }

  async function transcribeSelectedAudio(file?: File) {
    if (!file || audioFileBusy) return;
    if (file.size > 2 * 1024 * 1024) {
      setNotice('Choose an audio clip under 2 MB for transcription.');
      return;
    }
    setAudioFileBusy(true);
    try {
      const allowed = ['audio/webm', 'audio/ogg', 'audio/wav', 'audio/mpeg', 'audio/mp4', 'audio/aac'];
      if (!allowed.includes(file.type)) throw new Error('Choose a supported audio file such as MP3, M4A, WAV or WebM.');
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read this audio file.'));
        reader.readAsDataURL(file);
      });
      const result = await api.post('/api/voice/transcribe', { audio: { data: dataUrl.split(',')[1], mimeType: file.type } });
      setDraft(current => (current ? current + '\n\n' : '') + 'Audio transcript (' + file.name + '):\n' + result.data.transcript);
      setTab('chat');
      setNotice('Audio transcript is ready in the composer. Review it before sending.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Audio transcription failed.');
    } finally {
      setAudioFileBusy(false);
      if (audioFileInputRef.current) audioFileInputRef.current.value = '';
    }
  }

  async function addMission() {
    const title = missionDraft.trim();
    if (!title || missionBusy) return;
    setMissionBusy(true);
    try {
      const result = await api.post('/api/tasks', { title, priority: missionPriorityDraft, project: missionProjectDraft, ...(missionReminderDraft ? { remindAt: new Date(missionReminderDraft).toISOString() } : {}) });
      setMissions(current => [result.data.task, ...current]);
      setMissionDraft('');
      setMissionReminderDraft('');
      setMissionPriorityDraft('normal');
      setMissionProjectDraft('');
      setNotice(result.data.task.remindAt ? 'Mission saved with a scheduled reminder.' : 'Mission added to your personal operations list.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Mission could not be saved.');
    } finally {
      setMissionBusy(false);
    }
  }

  function beginEditMission(task: Mission) {
    setEditingMissionId(task.id);
    setEditMissionTitle(task.title);
    setEditMissionPriority(task.priority || 'normal');
    setEditMissionProject(task.project || '');
  }

  async function saveMissionEdit(task: Mission) {
    const title = editMissionTitle.trim();
    if (!title || missionBusy) return;
    setMissionBusy(true);
    try {
      const result = await api.patch('/api/tasks/' + encodeURIComponent(task.id), { title, priority: editMissionPriority, project: editMissionProject });
      setMissions(current => current.map(item => item.id === task.id ? result.data.task : item));
      setEditingMissionId(null);
      setNotice('Mission updated.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Mission could not be updated.');
    } finally {
      setMissionBusy(false);
    }
  }
  async function toggleMission(task: Mission) {
    try {
      await api.patch('/api/tasks/' + encodeURIComponent(task.id), { done: !task.done });
      setMissions(current => current.map(item => item.id === task.id ? { ...item, done: !item.done } : item));
    } catch {
      setNotice('Mission status could not be updated.');
    }
  }

  async function deleteMission(id: string) {
    try {
      await api.delete('/api/tasks/' + encodeURIComponent(id));
      setMissions(current => current.filter(item => item.id !== id));
      setNotice('Mission removed.');
    } catch {
      setNotice('Mission could not be deleted.');
    }
  }

  async function saveMemory() {
    const content = draft.trim();
    if (!content || busy) return;
    setBusy(true);
    try {
      const result = await api.post('/api/memories', {
        content,
        category: 'personal note',
      });
      setMemories(current => [result.data.memory, ...current]);
      setDraft('');
      setNotice('Saved to Alpha memory.');
    } catch {
      setNotice('Memory could not be saved.');
    } finally {
      setBusy(false);
    }
  }

  async function removeMemory(id: string) {
    try {
      await api.delete('/api/memories/' + encodeURIComponent(id));
      setMemories(current => current.filter(item => item.id !== id));
    } catch {
      setNotice('Could not delete that memory.');
    }
  }

  async function searchMemories() {
    if (!memoryQuery.trim() || busy) return;
    setBusy(true);
    try {
      const result = await api.get('/api/memories?q=' + encodeURIComponent(memoryQuery.trim()));
      setMemoryResults(result.data.memories || []);
    } catch {
      setNotice('Memory search failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function decidePreference(id: string, decision: 'approve' | 'reject') {
    try {
      await api.post('/api/preferences/' + encodeURIComponent(id) + '/decision', { decision });
      setPreferences(current => current.filter(item => item.id !== id));
      if (decision === 'approve') {
        const result = await api.get('/api/memories');
        setMemories(result.data.memories || []);
        setNotice('Preference approved and saved to memory.');
      } else setNotice('Learning suggestion dismissed.');
    } catch {
      setNotice('Could not update that learning suggestion.');
    }
  }

  async function decideApproval(id: string, decision: 'approve' | 'reject') {
    try {
      await api.post('/api/approvals/' + encodeURIComponent(id) + '/decision', { decision });
      setApprovals(current => current.map(item => item.id === id ? { ...item, status: decision === 'approve' ? 'approved' : 'rejected' } : item));
      setNotice(decision === 'approve' ? 'Approval recorded. No action was executed.' : 'Request rejected.');
    } catch {
      setNotice('Could not update that approval.');
    }
  }

  async function researchUrl() {
    if (!url.trim() || busy) return;
    setBusy(true);
    setResearch('');
    setNotice('');
    try {
      const result = await api.post('/api/research', { url: url.trim() });
      const item = result.data as ResearchItem;
      setResearch(item.summary);
      setResearchMeta(item);
      setResearchHistory(current => [item, ...current.filter(entry => entry.id !== item.id)].slice(0, 30));
      void api.get('/api/agents/activity').then(activity => { setAgentRuns(activity.data.runs || []); setAgentEvents(activity.data.events || []); }).catch(() => undefined);
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : 'Research failed. Check the URL and try again.'
      );
    } finally {
      setBusy(false);
    }
  }

  if (!authReady)
    return (
      <main className="boot">
        <div className="core pulse" />
        <p>Waking Alpha…</p>
      </main>
    );

  if (!user)
    return (
      <main className="login-shell">
        <div className="login-grid" />
        <section className="login-card">
          <div className="brand-mark">
            <span>α</span>
          </div>
          <p className="eyebrow">PERSONAL INTELLIGENCE SYSTEM</p>
          <h1>
            Meet <em>Alpha.</em>
          </h1>
          <p className="muted">
            A thinking partner with memory you control, web research, and a
            growing set of integrations.
          </p>
          <div id="alpha-google-button" style={{ display: 'flex', justifyContent: 'center', margin: '22px 0 14px', minHeight: 42 }} />
          <p className="tiny" style={{ textAlign: 'center' }}>OR CONTINUE WITH EMAIL</p>
          {authMode === 'register' && <input className="auth-field" value={authName} onChange={event => setAuthName(event.target.value)} placeholder="Your name" autoComplete="name" />}
          <input className="auth-field" type="email" value={authEmail} onChange={event => setAuthEmail(event.target.value)} placeholder="Email address" autoComplete="email" />
          <input className="auth-field" type="password" value={authPassword} onChange={event => setAuthPassword(event.target.value)} placeholder="Password (at least 10 characters)" autoComplete={authMode === 'register' ? 'new-password' : 'current-password'} />
          <button className="primary wide" onClick={signIn} disabled={authBusy || !authEmail.trim() || authPassword.length < (authMode === 'register' ? 10 : 1)}>
            {authBusy ? 'Connecting…' : authMode === 'register' ? 'Create first Alpha account' : 'Sign in to Alpha'} <span>↗</span>
          </button>
          <button className="quiet-button auth-switch" onClick={() => { setAuthMode(mode => mode === 'login' ? 'register' : 'login'); setNotice(''); }}>
            {authMode === 'login' ? 'First setup? Create the first account' : 'Already have an account? Sign in'}
          </button>
          <p className="tiny">Alpha is currently private to its first account. Password recovery is not available yet, so keep your sign-in details safe.</p>
          <p className="tiny">
            Your conversations and memories are private to your Alpha account. Passwords are securely hashed on the server.
          </p>
        </section>
        {notice && <p className="notice">{notice}</p>}
      </main>
    );

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark small">
            <span>α</span>
          </div>
          <div>
            <strong>ALPHA</strong>
            <small>PERSONAL INTELLIGENCE</small>
          </div>
        </div>
        <div className={'status ' + systemHealth} aria-live="polite">
          <i /> {systemHealth === 'checking' ? 'CHECKING API' : systemHealth === 'online' ? 'WORKER ONLINE' : 'WORKER OFFLINE'} <span>v1.0</span>
        </div>
        <nav>
          <button
            className={tab === 'chat' ? 'nav-item active' : 'nav-item'}
            onClick={() => setTab('chat')}
          >
            <b>◈</b> Conversation
          </button>
          <button
            className={tab === 'missions' ? 'nav-item active' : 'nav-item'}
            onClick={() => setTab('missions')}
          >
            <b>✓</b> Missions <span>{missions.filter(item => !item.done).length}</span>
          </button>
          <button
            className={tab === 'notifications' ? 'nav-item active' : 'nav-item'}
            onClick={() => setTab('notifications')}
          >
            <b>◉</b> Notifications <span>{notificationItems.filter(item => !item.readAt).length}</span>
          </button>
          <button
            className={tab === 'memory' ? 'nav-item active' : 'nav-item'}
            onClick={() => setTab('memory')}
          >
            <b>⌁</b> Memory <span>{memories.length}</span>
          </button>
          <button
            className={tab === 'research' ? 'nav-item active' : 'nav-item'}
            onClick={() => setTab('research')}
          >
            <b>◎</b> Web research
          </button>
          <button
            className={tab === 'documents' ? 'nav-item active' : 'nav-item'}
            onClick={() => setTab('documents')}
          >
            <b>▤</b> Documents <span>{documents.length}</span>
          </button>
          <button
            className={tab === 'access' ? 'nav-item active' : 'nav-item'}
            onClick={() => setTab('access')}
          >
            <b>⌘</b> Device access
          </button>
          <button
            className={tab === 'settings' ? 'nav-item active' : 'nav-item'}
            onClick={() => setTab('settings')}
          >
            <b>⚙</b> Intelligence & approvals
            {(preferences.length + approvals.filter(item => item.status === 'pending').length) > 0 && <span>{preferences.length + approvals.filter(item => item.status === 'pending').length}</span>}
          </button>
          <button
            className={tab === 'activity' ? 'nav-item active' : 'nav-item'}
            onClick={async () => { setTab('activity'); try { const result = await api.get('/api/agents/activity'); setAgentRuns(result.data.runs || []); setAgentEvents(result.data.events || []); } catch { setNotice('Could not load agent activity.'); } }}
          >
            <b>◷</b> Agent activity <span>{agentRuns.length}</span>
          </button>
        </nav>
        <div className="sidebar-bottom">
          <div className="mini-core" />
          <p>
            LEARNING MODE
            <br />
            <span>Memory is user-controlled</span>
          </p>
          <button
            className="signout"
            onClick={async () => { await auth.signOut(); location.reload(); }}
          >
            Sign out ↗
          </button>
        </div>
      </aside>

      <div className="mobile-dock" role="navigation" aria-label="Main navigation">
        <button className={tab === 'chat' ? 'dock-item active' : 'dock-item'} onClick={() => { setTab('chat'); setMobileMoreOpen(false); }}>
          <span className="dock-icon">◈</span><small>Chat</small>
        </button>
        <button className={tab === 'missions' ? 'dock-item active' : 'dock-item'} onClick={() => { setTab('missions'); setMobileMoreOpen(false); }}>
          <span className="dock-icon">✓</span><small>Missions</small>
        </button>
        <button className={tab === 'notifications' ? 'dock-item active' : 'dock-item'} onClick={() => { setTab('notifications'); setMobileMoreOpen(false); }}>
          <span className="dock-icon">◉{notificationItems.some(item => !item.readAt) ? <i /> : null}</span><small>Alerts</small>
        </button>
        <button className={tab === 'memory' ? 'dock-item active' : 'dock-item'} onClick={() => { setTab('memory'); setMobileMoreOpen(false); }}>
          <span className="dock-icon">⌁</span><small>Memory</small>
        </button>
        <button className={['research', 'documents', 'access', 'settings', 'activity'].includes(tab) || mobileMoreOpen ? 'dock-item active' : 'dock-item'} onClick={() => setMobileMoreOpen(value => !value)}>
          <span className="dock-icon">•••</span><small>More</small>
        </button>
      </div>
      {mobileMoreOpen && (
        <div className="mobile-more-menu">
          <button onClick={() => { setTab('research'); setMobileMoreOpen(false); }}>◎ <span>Web research</span></button>
          <button onClick={() => { setTab('documents'); setMobileMoreOpen(false); }}>▤ <span>Documents</span></button>
          <button onClick={() => { setTab('access'); setMobileMoreOpen(false); }}>⌘ <span>Device access</span></button>
          <button onClick={() => { setTab('settings'); setMobileMoreOpen(false); }}>⚙ <span>Intelligence & approvals</span></button>
          <button onClick={async () => { setTab('activity'); setMobileMoreOpen(false); try { const result = await api.get('/api/agents/activity'); setAgentRuns(result.data.runs || []); setAgentEvents(result.data.events || []); } catch { setNotice('Could not load agent activity.'); } }}>◷ <span>Agent activity</span></button>
          <button onClick={async () => { await auth.signOut(); location.reload(); }}>↗ <span>Sign out</span></button>
        </div>
      )}

      <section className="workspace">
        <header className="topbar">
          <div>
            <span className="crumb">ALPHA</span>
            <span className="slash">/</span>
            <span>{tab.toUpperCase()}</span>
          </div>
          <div className="topbar-actions">
            <button className="install-button" onClick={installAlpha} disabled={appInstalled}>
              {appInstalled ? '✓ Installed' : installPrompt ? 'Install Alpha' : 'Install guide'}
            </button>
            <div className="user-chip">
              <i />
              {user.name || user.email || 'Signed in'}
            </div>
          </div>
        </header>
        {tab === 'chat' && (
          <div className="chat-layout">
            <div className="chat-heading">
              <div>
                <p className="eyebrow">YOUR THINKING PARTNER</p>
                <h1>Good to have you here.</h1>
                <p className="muted">
                  A real conversation, with context that can carry forward.
                </p>
              </div>
              <div className={"orb" + (busy ? " is-thinking" : recording ? " is-listening" : screenSharing ? " is-analyzing" : wakeEnabled ? " is-awake" : "")} aria-label={busy ? "Alpha is thinking" : recording ? "Alpha is listening" : screenSharing ? "Alpha screen sharing is active" : wakeEnabled ? "Alpha wake listener is active" : "Alpha is ready"}>
                <div className="orb-ring" />
                <div className="orb-inner">α</div>
                <span className="orb-signal">{busy ? "THINKING" : recording ? "LISTENING" : screenSharing ? "SCREEN LINK" : wakeEnabled ? "ON STANDBY" : "READY"}</span>
              </div>
              <div className={'wake-control' + (wakeEnabled ? ' active' : '')}>
                <div><strong>Clap twice + say “Alpha”</strong><span>{wakeStatus}</span></div>
                {wakeEnabled ? <button className="quiet-button" onClick={stopWakeListener}>Disable wake phrase</button> : <button className="primary" onClick={startWakeListener}>Enable wake phrase</button>}
              </div>
            </div>
            <div className="messages">
              {messages.map((message, index) => (
                <article
                  className={'message ' + message.role}
                  key={message.id || index}
                >
                  <div className="avatar">
                    {message.role === 'assistant' ? 'α' : 'YOU'}
                  </div>
                  <div>
                    <div className="message-label">
                      {message.role === 'assistant' ? 'ALPHA' : 'YOU'}
                    </div>
                    <p>{message.content}</p>
                    {message.role === 'assistant' && <button className="speak-button" onClick={() => speakText(message.content)} aria-label="Read response aloud">▶ Listen</button>}
                  </div>
                </article>
              ))}
              {busy && (
                <article className="message assistant">
                  <div className="avatar">α</div>
                  <div>
                    <div className="message-label">ALPHA</div>
                    <p className="thinking">
                      Thinking<span> · · ·</span>
                    </p>
                  </div>
                </article>
              )}
              <div ref={endRef} />
            </div>
            <div className="composer">
              <textarea
                value={draft}
                onChange={event => setDraft(event.target.value)}
                onKeyDown={event => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    sendMessage();
                  }                }}
                placeholder="Talk to Alpha… (Enter to send)"
                rows={2}
              />
              {selectedImage && <div className="attachment-chip">▧ {selectedImage.name} <button onClick={() => { setSelectedImage(null); if (imageInputRef.current) imageInputRef.current.value = ''; }}>×</button></div>}
              <input ref={imageInputRef} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" onChange={event => setSelectedImage(event.target.files?.[0] || null)} />
              <div className="composer-footer">
                <div className="composer-tools">
                  <button className="tool-button" onClick={() => imageInputRef.current?.click()} disabled={busy}>▧ Image</button>
                  {recording ? <button className="tool-button recording" onClick={stopVoiceCapture}>■ Stop</button> : <button className="tool-button" onClick={startVoiceCapture} disabled={busy}>● Voice</button>}
                </div>
                <span>SHIFT + ENTER FOR NEW LINE</span>
                <button
                  className="send"
                  disabled={busy || (!draft.trim() && !selectedImage)}
                  onClick={sendMessage}
                >
                  Send <span>↑</span>
                </button>
              </div>
            </div>
          </div>
        )}
        {tab === 'missions' && (
          <div className="content-page mission-page">
            <p className="eyebrow">PERSONAL OPERATIONS · TASK CONTROL</p>
            <h1>Mission control.</h1>
            <p className="muted">Keep your priorities visible. Missions are private to your account and stay available when you sign in again.</p>
            <div className="mission-overview">
              <div className="mission-core"><div className="mission-orbit mission-orbit-one" /><div className="mission-orbit mission-orbit-two" /><div className="mission-core-letter">α</div></div>
              <div className="mission-stats">
                <div><strong>{missions.filter(item => !item.done).length.toString().padStart(2, '0')}</strong><span>ACTIVE MISSIONS</span></div>
                <div><strong>{missions.filter(item => item.done).length.toString().padStart(2, '0')}</strong><span>COMPLETED</span></div>
                <div><strong>{missions.length ? Math.round(missions.filter(item => item.done).length / missions.length * 100) : 0}%</strong><span>COMPLETION</span></div>
              </div>
            </div>
            <form className="mission-form" onSubmit={event => { event.preventDefault(); addMission(); }}>
              <input value={missionDraft} onChange={event => setMissionDraft(event.target.value)} maxLength={300} placeholder="Add a priority, goal, or next action…" />
              <label className="mission-select-field"><span>PRIORITY</span><select value={missionPriorityDraft} onChange={event => setMissionPriorityDraft(event.target.value as 'low' | 'normal' | 'high' | 'urgent')}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select></label>
              <label className="mission-select-field"><span>PROJECT / AREA</span><input value={missionProjectDraft} onChange={event => setMissionProjectDraft(event.target.value)} maxLength={60} placeholder="e.g. Alpha development" /></label>
              <label className="mission-reminder-field"><span>REMIND ME (OPTIONAL)</span><input type="datetime-local" value={missionReminderDraft} min={new Date(Date.now() + 60000).toISOString().slice(0, 16)} onChange={event => setMissionReminderDraft(event.target.value)} aria-label="Mission reminder date and time" /></label>
              <button className="primary" type="submit" disabled={!missionDraft.trim() || missionBusy}>{missionBusy ? 'Adding…' : 'Add mission +'}</button>
            </form>
            <div className="mission-list-toolbar">
              <div className="section-line"><span>YOUR MISSION LIST</span><span>{missions.length} TOTAL</span></div>
              <div className="mission-filters" role="group" aria-label="Filter missions">
                <button className={missionFilter === 'all' ? 'active' : ''} onClick={() => setMissionFilter('all')}>All</button>
                <button className={missionFilter === 'active' ? 'active' : ''} onClick={() => setMissionFilter('active')}>Active</button>
                <button className={missionFilter === 'done' ? 'active' : ''} onClick={() => setMissionFilter('done')}>Completed</button>
              </div>
            </div>
            {missions.length === 0 ? <div className="empty">No missions yet. Add one priority above and Alpha will keep it organized here.</div> : <div className="mission-list">{missions.filter(task => missionFilter === 'all' || (missionFilter === 'active' ? !task.done : task.done)).map(task => <article className={'mission-row' + (task.done ? ' complete' : '')} key={task.id}>
              <button className="mission-check" onClick={() => toggleMission(task)} aria-label={task.done ? 'Mark mission active' : 'Complete mission'}>{task.done ? '✓' : ''}</button>
              {editingMissionId === task.id ? <div className="mission-edit-fields">
                <input value={editMissionTitle} onChange={event => setEditMissionTitle(event.target.value)} maxLength={300} aria-label="Edit mission title" />
                <div className="mission-edit-meta"><select value={editMissionPriority} onChange={event => setEditMissionPriority(event.target.value as 'low' | 'normal' | 'high' | 'urgent')} aria-label="Edit priority"><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select><input value={editMissionProject} onChange={event => setEditMissionProject(event.target.value)} maxLength={60} placeholder="Project / area" aria-label="Edit project" /></div>
                <div className="mission-edit-actions"><button onClick={() => saveMissionEdit(task)} disabled={!editMissionTitle.trim() || missionBusy}>Save</button><button onClick={() => setEditingMissionId(null)}>Cancel</button></div>
              </div> : <div className="mission-copy"><strong>{task.title}</strong><div className="mission-tags"><span className={'mission-priority priority-' + (task.priority || 'normal')}>{(task.priority || 'normal').toUpperCase()}</span>{task.project && <span className="mission-project">{task.project}</span>}</div><span>{task.done ? 'COMPLETED' : task.remindAt ? 'REMINDER · ' + new Date(task.remindAt).toLocaleString() : 'ACTIVE'}</span></div>}
              {editingMissionId !== task.id && <button className="mission-edit" onClick={() => beginEditMission(task)} aria-label="Edit mission">Edit</button>}
              <button className="mission-delete" onClick={() => deleteMission(task.id)} aria-label="Delete mission">×</button>
            </article>)}</div>}
            <p className="tiny mission-note">Alpha will not carry out external actions from a mission list. Tasks are a personal planning tool; connected actions still require explicit approval and a working integration.</p>
          </div>
        )}
        {tab === 'notifications' && (
          <div className="content-page">
            <p className="eyebrow">CROSS-DEVICE ALERTS · PERSONAL INBOX</p>
            <h1>Notifications.</h1>
            <p className="muted">Alpha keeps an account-linked inbox of important updates. Enable push on each device to receive supported alerts even when Alpha is not in the foreground.</p>
            <section className="settings-panel">
              <span className="section-kicker">THIS DEVICE</span>
              <h2>Browser push</h2>
              <p>{pushStatus}</p>
              <button className="primary" onClick={enableDeviceNotifications}>Enable notifications on this device</button>
              <p className="tiny">Your phone and computer each need permission. On iPhone, install Alpha to the Home Screen first if the browser asks for it.</p>
            </section>
            <div className="section-line"><span>YOUR NOTIFICATION INBOX</span><span>{notificationItems.filter(item => !item.readAt).length} UNREAD</span></div>
            {notificationItems.length === 0 ? <div className="empty">No notifications yet. New missions, completed document analyses and action requests will appear here.</div> : notificationItems.map(item => <article className="review-row" key={item.id}><div><strong>{item.title}</strong><p>{item.body}</p><span className="memory-tag">{item.readAt ? 'READ' : 'UNREAD'} · {new Date(item.createdAt).toLocaleString()}</span></div>{!item.readAt && <div className="review-actions"><button className="quiet-button" onClick={() => markNotificationRead(item.id)}>Mark read</button></div>}</article>)}
            <button className="quiet-button" onClick={() => { void announceUnreadNotifications(); }}>Read up to three unread notifications aloud</button>
          </div>
        )}
        {tab === 'memory' && (
          <div className="content-page">
            <p className="eyebrow">CONTINUITY ENGINE</p>
            <h1>Memory vault.</h1>
            <p className="muted">
              Only save details you want Alpha to carry into future
              conversations. You can remove them at any time.
            </p>
            <div className="memory-compose">
              <textarea
                rows={3}
                value={draft}
                onChange={event => setDraft(event.target.value)}
                placeholder="A preference, project detail, goal, or instruction to remember…"
              />
              <button
                className="primary"
                disabled={!draft.trim() || busy}
                onClick={saveMemory}
              >
                Save memory ↗
              </button>
            </div>
            <div className="section-line">
              <span>SAVED MEMORIES</span>
              <span>{memories.length} ITEMS</span>
            </div>
            <div className="memory-search"><input value={memoryQuery} onChange={event => setMemoryQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') searchMemories(); }} placeholder="Search your saved memories…" /><button className="primary" disabled={!memoryQuery.trim() || busy} onClick={searchMemories}>Search</button></div>
            {memoryResults.length > 0 && <div className="memory-results"><div className="section-line"><span>SEARCH RESULTS</span><button className="quiet-button" onClick={() => setMemoryResults([])}>Clear</button></div>{memoryResults.map(item => <article className="memory-row" key={item.id}><div><span className="memory-tag">{item.category || 'NOTE'}</span><p>{item.content}</p></div></article>)}</div>}
            {memories.length === 0 ? (
              <div className="empty">
                Your memory vault is clear. Add something you want Alpha to
                remember.
              </div>
            ) : (
              memories.map(item => (
                <article className="memory-row" key={item.id}>
                  <div>
                    <span className="memory-tag">
                      {item.category || 'NOTE'}
                    </span>
                    <p>{item.content}</p>
                  </div>
                  <button
                    onClick={() => removeMemory(item.id)}
                    aria-label="Delete memory"
                  >
                    ×
                  </button>
                </article>
              ))
            )}
          </div>
        )}
        {tab === 'research' && (
          <div className="content-page research-page">
            <p className="eyebrow">OPEN-WEB INTELLIGENCE · SOURCE-GROUNDED</p>
            <h1>Research a webpage.</h1>
            <p className="muted">
              Submit a public HTTPS webpage. Alpha fetches its readable text, treats page content as untrusted, and creates a summary grounded in that source.
            </p>
            <div className="research-form">
              <input
                type="url"
                value={url}
                onChange={event => setUrl(event.target.value)}
                placeholder="https://example.com/article"
                onKeyDown={event => { if (event.key === 'Enter') void researchUrl(); }}
              />
              <button className="primary" disabled={busy || !url.trim()} onClick={researchUrl}>
                {busy ? 'Researching…' : 'Analyze ↗'}
              </button>
            </div>
            <p className="tiny">HTTPS pages only · Maximum 1.5 MB · Public webpages only · No private or local network addresses</p>
            {busy && <div className="empty">Fetching the page, extracting text and preparing a source-grounded brief…</div>}
            {research && (
              <article className="research-result">
                <div className="section-line"><span>RESEARCH BRIEF</span><span>VERIFIED FETCH · AI SUMMARY</span></div>
                {researchMeta && <><h2>{researchMeta.title}</h2><a href={researchMeta.url} target="_blank" rel="noreferrer">{researchMeta.url}</a></>}
                <p>{research}</p>
              </article>
            )}
            <section className="research-history">
              <div className="section-line"><span>RECENT RESEARCH</span><span>{researchHistory.length} SAVED</span></div>
              {researchHistory.length === 0 ? <p className="tiny">Your completed research briefs will appear here.</p> : researchHistory.map(item => (
                <button className="research-history-row" key={item.id} onClick={() => { setResearch(item.summary); setResearchMeta(item); setUrl(item.url); }}>
                  <span><strong>{item.title || new URL(item.url).hostname}</strong><small>{new Date(item.createdAt).toLocaleString()}</small></span><b>↗</b>
                </button>
              ))}
            </section>
          </div>
        )}
        {tab === 'activity' && (
          <div className="content-page activity-page">
            <p className="eyebrow">AGENT OBSERVABILITY · PRIVATE TO YOUR ACCOUNT</p>
            <h1>Agent activity.</h1>
            <p className="muted">A transparent record of Alpha runs, selected agents, outcomes and processing time. No background agent is claimed to be running.</p>
            <div className="activity-toolbar">
              <span>{agentRuns.length} recent runs</span>
              <button className="quiet-button" onClick={async () => { try { const result = await api.get('/api/agents/activity'); setAgentRuns(result.data.runs || []); setAgentEvents(result.data.events || []); } catch { setNotice('Could not refresh agent activity.'); } }}>↻ Refresh</button>
            </div>
            {agentRuns.length === 0 ? <div className="empty">No agent runs have been recorded yet. Chat, research, document analysis or voice transcription will appear here.</div> : (
              <div className="activity-list">
                {agentRuns.map(run => (
                  <article className="activity-card" key={run.id}>
                    <span className="activity-orbit">◈</span>
                    <div className="activity-main">
                      <div className="activity-title"><strong>{run.agent_id.replace(/_/g, ' ')}</strong><span className={'activity-status ' + run.status}>{run.status}</span></div>
                      <p>{run.status === 'succeeded' ? 'Run completed successfully' : run.status === 'failed' ? 'Run ended with an error' : 'Run is in progress'}</p>
                      <small>{new Date(run.started_at).toLocaleString()} · {run.duration_ms ? (run.duration_ms / 1000).toFixed(1) + 's' : '—'} · {run.tool_count} tool steps · {run.input_chars + run.output_chars} characters</small>
                      {agentEvents.filter(event => event.runId === run.id).map(event => (
                        <div className="activity-event" key={event.id}><span>↳ {event.eventType.replace(/_/g, ' ')}</span><small>{event.summary || event.toolName || 'Activity recorded'}</small></div>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
        {tab === 'documents' && (
          <div className="content-page document-page">
            <p className="eyebrow">DOCUMENT INTELLIGENCE · PRIVATE WORKSPACE</p>
            <h1>Understand your files.</h1>
            <p className="muted">Upload PDF, Word, Excel, CSV, text or image files. Alpha extracts key information and action items, then saves a searchable report to your private library.</p>
            <div className="document-upload">
              <input
                ref={documentInputRef}
                className="visually-hidden"
                type="file"
                accept=".txt,.md,.csv,.json,.log,.html,.xml,.pdf,.docx,.xlsx,.xls,image/jpeg,image/png,image/webp"
                onChange={event => setDocumentFile(event.target.files?.[0] || null)}
              />
              <div className="document-upload-mark">▤</div>
              <div className="document-upload-copy">
                <strong>{documentFile ? documentFile.name : 'Choose a document or page image'}</strong>
                <span>PDF · DOCX · XLSX · XLS · CSV · TEXT · JSON · JPG · PNG · WEBP</span>
                <small>PDF text, Word text and spreadsheet sheets are extracted on this device before AI analysis. Scanned PDFs may need page images. Extracted text limit: 60,000 characters.</small>
              </div>
              <button className="quiet-button" onClick={() => documentInputRef.current?.click()} disabled={documentBusy}>Browse files</button>
              <button className="primary" onClick={analyzeDocument} disabled={!documentFile || documentBusy}>{documentBusy ? 'Analyzing…' : 'Analyze file ↗'}</button>
            </div>
            {documentBusy && <div className="empty">Reading the file and extracting its structure…</div>}
            {activeDocument && (
              <article className="document-report">
                <div className="section-line"><span>ANALYSIS REPORT</span><span>{new Date(activeDocument.createdAt).toLocaleString()}</span></div>
                <h2>{activeDocument.title}</h2>
                <p className="document-source">{activeDocument.filename}</p>
                <p className="document-summary">{activeDocument.summary}</p>
                {activeDocument.keyPoints.length > 0 && <section><h3>Key points</h3><ul>{activeDocument.keyPoints.map((item, index) => <li key={index}>{item}</li>)}</ul></section>}
                {activeDocument.actionItems.length > 0 && <section><h3>Action items · add to Missions</h3><ul>{activeDocument.actionItems.map((item, index) => <li key={index}>{item} <button className="mission-edit" onClick={() => addDocumentAction(activeDocument, index)}>+ Mission</button></li>)}</ul></section>}
                {activeDocument.questions.length > 0 && <section><h3>Open questions</h3><ul>{activeDocument.questions.map((item, index) => <li key={index}>{item}</li>)}</ul></section>}
                <p className="tiny">This is an AI-generated reading aid. Check important facts against the original file.</p>
              </article>
            )}
            <div className="section-line"><span>YOUR DOCUMENT LIBRARY</span><span>{documents.length} REPORTS</span></div>
            <input value={documentSearch} onChange={event => setDocumentSearch(event.target.value)} placeholder="Search titles, summaries and key points…" aria-label="Search document library" style={{ width: '100%', minWidth: 0, margin: '10px 0', padding: '12px', border: '1px solid #28536a', borderRadius: 8, background: '#071725', color: '#dcecf7' }} />
            {documents.length === 0 ? <div className="empty">No documents analyzed yet. Your reports will appear here and remain private to your signed-in account.</div> : <div className="document-history">{documents.filter(item => (item.title + ' ' + item.filename + ' ' + item.summary + ' ' + item.keyPoints.join(' ')).toLowerCase().includes(documentSearch.toLowerCase())).map(item => <button className={'document-history-row' + (activeDocument?.id === item.id ? ' active' : '')} key={item.id} onClick={() => setActiveDocument(item)}><span><strong>{item.title}</strong><small>{item.filename} · {(item.sourceType || 'text').toUpperCase()}</small></span><time>{new Date(item.createdAt).toLocaleDateString()}</time></button>)}</div>}
          </div>
        )}
        {tab === 'settings' && (
          <div className="content-page">
            <p className="eyebrow">MODEL ROUTING · GOVERNANCE</p>
            <h1>Intelligence & approvals.</h1>
            <p className="muted">Cloudflare Workers AI currently powers Alpha's responses. You remain in control of what Alpha learns and what it may do.</p>
            <div className="settings-grid">
              <section className="settings-panel">
                <span className="section-kicker">ACTIVE MODEL</span>
                <h2>Hybrid intelligence</h2>
                <p>Everyday requests currently use Cloudflare Workers AI. Additional model providers and advanced reasoning routes can be added later without exposing provider keys to the browser.</p>
                <span className="integration-state">CLOUDFLARE WORKERS AI · FREE-TIER ROUTE</span>
                <div className="model-line"><span>Provider</span><strong>Cloudflare Workers AI</strong></div>
                <div className="model-line"><span>Model</span><strong>GLM-4.7 Flash</strong></div>
              </section>
              <section className="settings-panel">
                <span className="section-kicker">AUTONOMY POLICY</span>
                <h2>Approval required</h2>
                <p>Alpha must request your explicit approval before sensitive, external, irreversible, financial, communication, or device actions. Approving a request records consent; it does not run an integration that has not been connected.</p>
                <span className="integration-state">APPROVAL-FIRST · NO SILENT ACTIONS</span>
              </section>
            </div>
            <section className="settings-section">
              <div className="section-line"><span>LEARNING SUGGESTIONS</span><span>{preferences.length} PENDING</span></div>
              {preferences.length === 0 ? <div className="empty">No learning suggestions waiting for review. Alpha will ask before saving inferred preferences.</div> : preferences.map(item => <article className="review-row" key={item.id}><div><strong>{item.content}</strong><p>{item.rationale}</p></div><div className="review-actions"><button className="primary" onClick={() => decidePreference(item.id, 'approve')}>Approve</button><button className="quiet-button" onClick={() => decidePreference(item.id, 'reject')}>Dismiss</button></div></article>)}
            </section>
            <section className="settings-section">
              <div className="section-line"><span>ACTION APPROVAL QUEUE</span><span>{approvals.filter(item => item.status === 'pending').length} PENDING</span></div>
              {approvals.length === 0 ? <div className="empty">No action requests. When Alpha proposes an action, it will appear here before anything can proceed.</div> : approvals.map(item => <article className="review-row" key={item.id}><div><strong>{item.title}</strong><p>{item.details}</p><span className="memory-tag">{item.status.toUpperCase()}</span></div>{item.status === 'pending' && <div className="review-actions"><button className="primary" onClick={() => decideApproval(item.id, 'approve')}>Approve</button><button className="quiet-button" onClick={() => decideApproval(item.id, 'reject')}>Reject</button></div>}</article>)}
            </section>
            <p className="tiny">Provider keys stay on Alpha’s backend and are never sent to the browser. Provider secrets, if added later, will be stored as Cloudflare Worker secrets.</p>
          </div>
        )}
        {tab === 'access' && (
          <div className="content-page">
            <p className="eyebrow">CONNECTED ENVIRONMENT</p>
            <h1>Your devices. Your rules.</h1>
            <p className="muted">
              Alpha is optimized for Android phones and iPhones. Device access is requested only after you press a control. The browser and operating system decide which capabilities are available; unsupported permissions cannot be bypassed.
            </p>
            <div className="access-card">
              <div className="access-icon">▣</div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <strong>Live screen sharing · click to grant</strong>
                <p>Press Share screen and choose a screen, window or tab in the browser permission prompt. The preview stays in this browser session. Inspecting sends one captured frame to Cloudflare AI; it is not a hidden continuous recording. Phone support varies.</p>
                {!screenSharing ? <button className="primary" onClick={startScreenShare}>Share screen ↗</button> : <><video ref={screenVideoRef} autoPlay muted playsInline style={{ display: 'block', width: '100%', maxHeight: 240, margin: '10px 0', borderRadius: 10, background: '#02070b', objectFit: 'contain' }} /><button className="primary" onClick={inspectSharedScreen}>Inspect current frame</button> <button className="quiet-button" onClick={stopScreenShare}>Stop sharing</button></>}
              </div>
            </div>
            <div className="access-card">
              <div className="access-icon">♫</div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <strong>What you are listening to</strong>
                <p>Phones do not let an ordinary web app read another app’s private media session or take over Spotify/YouTube controls. You can explicitly select an audio clip under 2 MB or record a short voice note; Cloudflare Whisper transcribes it. Alpha does not save the raw audio file.</p>
                <input ref={audioFileInputRef} type="file" accept="audio/webm,audio/ogg,audio/wav,audio/mpeg,audio/mp4,audio/aac,.mp3,.m4a,.wav,.webm,.ogg" onChange={event => transcribeSelectedAudio(event.target.files?.[0])} style={{ display: 'none' }} />
                <button className="quiet-button" onClick={() => audioFileInputRef.current?.click()} disabled={audioFileBusy}>{audioFileBusy ? 'Transcribing…' : 'Choose audio clip to transcribe'}</button>
                <span className="integration-state">CLOUDFLARE WHISPER · USER-SELECTED AUDIO</span>
              </div>
            </div>
            <div className="access-card">
              <div className="access-icon">⌘</div>
              <div>
                <strong>Images and visual understanding</strong>
                <p>Alpha can answer questions about selected images and screenshots using Cloudflare Moondream. Raw image files are not stored in Alpha’s D1 database.</p>
                <span className="integration-state">CLOUDFLARE MOONDREAM · IMAGE Q&A</span>
              </div>
            </div>
            <div className="access-card">
              <div className="access-icon">◉</div>
              <div>
                <strong>Microphone and voice</strong>
                <p>Voice recording and transcription use Cloudflare Whisper after you press Record. Browser speech recognition may also support the optional foreground wake phrase; it is not an always-on background listener.</p>
                <span className="integration-state">VOICE INPUT + SPEECH PLAYBACK · USER INITIATED</span>
              </div>
            </div>
            <div className="access-card">
              <div className="access-icon">↗</div>
              <div>
                <strong>Apps and online services</strong>
                <p>
                  Connect services through their official APIs and OAuth
                  permissions. Alpha should only receive the scopes you approve.
                </p>
                <span className="integration-state pending">
                  CONNECTORS — CONFIGURATION REQUIRED
                </span>
              </div>
            </div>
            <div className="access-card">
              <div className="access-icon">⌁</div>
              <div>
                <strong>Optional model providers</strong>
                <p>
                  Alpha currently uses Cloudflare Workers AI. Other providers can be added later through server-side secrets if they fit the free-tier requirement.
                </p>
                <span className="integration-state pending">
                  OPTIONAL PROVIDERS NOT CONFIGURED
                </span>
              </div>
            </div>
          </div>
        )}
        {screenSharing && <button className="quiet-button" onClick={stopScreenShare} style={{ position: 'fixed', zIndex: 60, top: 64, right: 12 }}>Stop screen share ×</button>}
      {notice && <div className="toast">{notice}</div>}
      </section>
    </main>
  );
}
