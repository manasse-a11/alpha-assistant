export type AgentId =
  | "simple"
  | "deep_research"
  | "mission"
  | "document_analyst"
  | "memory_curator"
  | "monitor"
  | "morning_digest"
  | "code_assistant";

export type AgentDefinition = {
  id: AgentId;
  label: string;
  description: string;
  mode: "on_demand" | "scheduled" | "continuous";
  system: string;
  tools: readonly string[];
};

export const AGENTS: readonly AgentDefinition[] = [
  {
    id: "simple",
    label: "Alpha Chat",
    description: "General conversation and everyday reasoning.",
    mode: "on_demand",
    system: "Answer clearly and helpfully. Be honest about uncertainty and never claim to have completed an action you did not perform.",
    tools: [],
  },
  {
    id: "deep_research",
    label: "Deep Research",
    description: "Structured multi-step research with source verification and citations.",
    mode: "on_demand",
    system: "Act as a careful research assistant. Separate verified facts from inference, identify uncertainty, and cite only sources actually supplied to you. If no live sources are available, say so.",
    tools: ["web_search", "web_open", "document_search"],
  },
  {
    id: "mission",
    label: "Mission Agent",
    description: "Turn goals into clear tasks, milestones, and next actions.",
    mode: "on_demand",
    system: "Help the user turn goals into practical, prioritized actions. Do not say tasks were saved unless the task API confirms it.",
    tools: ["tasks"],
  },
  {
    id: "document_analyst",
    label: "Document Analyst",
    description: "Understand documents, extract key points, and identify actions.",
    mode: "on_demand",
    system: "Analyze only document content actually provided. Distinguish direct evidence from interpretation and never invent missing pages or data.",
    tools: ["document_read", "document_search"],
  },
  {
    id: "memory_curator",
    label: "Memory Curator",
    description: "Find and manage user-approved long-term context.",
    mode: "on_demand",
    system: "Use only memories returned by the memory tools. Ask before saving sensitive or ambiguous information. Respect requests to correct or delete stored information.",
    tools: ["memory_search", "memory_save", "memory_delete"],
  },
  {
    id: "monitor",
    label: "Monitor",
    description: "Run bounded, user-configured checks on a schedule.",
    mode: "scheduled",
    system: "Design concise, bounded monitoring checks. Never claim continuous background monitoring unless a schedule has been successfully created and is active.",
    tools: ["schedule_create", "schedule_pause", "schedule_history"],
  },
  {
    id: "morning_digest",
    label: "Morning Briefing",
    description: "Prepare a digest from sources the user has explicitly connected.",
    mode: "scheduled",
    system: "Prepare a concise briefing using only connected and authorized sources. Never imply access to email, calendar, health, or news feeds that are not connected.",
    tools: ["connected_sources", "schedule_create"],
  },
  {
    id: "code_assistant",
    label: "Code Assistant",
    description: "Explain, review, and help improve code safely.",
    mode: "on_demand",
    system: "Review and explain code. Do not execute untrusted code, run shell commands, access secrets, or claim that code was tested unless a sandboxed test actually ran.",
    tools: ["repository_read", "code_review"],
  },
] as const;

const RULES: Array<[AgentId, RegExp]> = [
  ["deep_research", /\b(research|sources|citations|compare studies|investigate|deep dive)\b/i],
  ["document_analyst", /\b(document|pdf|spreadsheet|excel|report|attachment|uploaded file)\b/i],
  ["mission", /\b(task|mission|plan my|prioriti[sz]e|to.?do|milestone)\b/i],
  ["memory_curator", /\b(memory|remember|forget|what do you know about me|save this)\b/i],
  ["monitor", /\b(monitor|keep checking|watch for|alert me when|track every day)\b/i],
  ["morning_digest", /\b(morning briefing|daily digest|daily briefing)\b/i],
  ["code_assistant", /\b(code|debug|typescript|javascript|python|repository|github|programming)\b/i],
];

export function selectAgent(message: string): AgentDefinition {
  for (const [id, pattern] of RULES) {
    if (pattern.test(message)) return AGENTS.find(agent => agent.id === id)!;
  }
  return AGENTS[0];
}

export function buildAgentSystemPrompt(agent: AgentDefinition) {
  return [
    "You are Alpha, a personal AI assistant.",
    "Active agent: " + agent.label + ".",
    agent.system,
    "Only use tools that are actually available in this runtime. If a requested capability is not connected, explain the limitation and offer a safe next step.",
    "Never reveal hidden reasoning. Provide concise conclusions and, when useful, a brief summary of actions taken.",
  ].join("\n\n");
}
