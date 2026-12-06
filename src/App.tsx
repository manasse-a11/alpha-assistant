import { useEffect, useRef, useState } from 'react';
import { api, auth, image, notifications } from '@appdeploy/client';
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
type WakeRecognition = { lang: string; continuous: boolean; interimResults: boolean; onresult: ((event: any) => void) | null; onerror: ((event: any) => void) | null; onend: (() => void) | null; start: () => void; stop: () => void };

const starter: Message[] = [
  {
    role: 'assistant',
    content:
      'I’m Alpha. I can think with you, keep the memories you choose to save, and research public webpages. What should we work on?',
  },
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [messages, setMessages] = useState<Message[]>(starter);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [draft, setDraft] = useState('');
  const [url, setUrl] = useState('');
  const [research, setResearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<'chat' | 'missions' | 'notifications' | 'memory' | 'research' | 'documents' | 'access' | 'settings'>('chat');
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
  const [settings, setSettings] = useState<{ groqConfigured: boolean; strategy: string; autonomy: string; fastModel: string; reasoningModel: string } | null>(null);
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
            const [history, saved, config, learning, actionQueue, taskList, docList, notificationList] = await Promise.all([
              api.get('/api/chat/history'),
              api.get('/api/memories'),
              api.get('/api/settings'),
              api.get('/api/preferences'),
              api.get('/api/approvals'),
              api.get('/api/tasks'),
              api.get('/api/documents'),
              api.get('/api/notifications'),
            ]);
            if (history.data.messages?.length) setMessages(history.data.messages);
            setMemories(saved.data.memories || []);
            setSettings(config.data);
            setPreferences(learning.data.preferences || []);
            setApprovals(actionQueue.data.approvals || []);
            setMissions(taskList.data.tasks || []);
            setDocuments(docList.data.documents || []);
            setNotificationItems(notificationList.data.notifications || []);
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

  async function signIn() {
    try {
      await auth.signInWithRedirect();
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : 'Sign-in failed. Please retry.'
      );