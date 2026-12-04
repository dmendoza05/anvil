/**
 * English: the source text. Every other language has exactly these keys.
 * {name} is filled in; <tag>text</tag> is markup (t.rich); { one, other } is a
 * plural picked by `count`. Keep brand names (Claude Code, OpenAI…) as they are.
 */
export const en = {
  common: {
    cancel: "Cancel",
    close: "Close",
    delete: "Delete",
    on: "On",
    off: "Off",
    unknown: "Unknown",
    checkAgain: "Check again",
    save: "Save",
  },

  nav: {
    dashboard: "Dashboard",
    jobApplications: "Job Applications",
    overview: "Overview",
    wip: "Work In Progress",
    pending: "Pending",
    rejected: "Rejected",
    archived: "Archived",
    forge: "The Forge",
    resume: "Resume",
    skills: "Skills",
    experience: "Work History",
    projects: "Projects",
    education: "Education",
    languages: "Languages",
    showSections: "Show {title} sections",
  },

  shell: {
    github: "Anvil on GitHub",
    darkMode: "Dark mode",
    chat: "Chat with Claude",
    chatShort: "Chat",
    chatWorking: "Claude is answering",
    chatFinished: "Claude finished answering",
  },

  menu: {
    settings: "Settings",
    runningLocally: "Running Locally",
    setupRequired: "Setup Required",
    allSettings: "All settings",
    language: "Language",
    languageHint: "Interface and AI agents",
    giveFeedback: "Give feedback",
  },

  profiles: {
    title: "Profiles",
    main: "Main profile",
    new: "New profile",
    name: "Name",
    namePlaceholder: "For example, Frontend jobs or Alex",
    label: "Secondary label",
    labelPlaceholder: "Optional, for example Senior frontend roles",
    create: "Create profile",
    newHint: "A new profile starts empty: its own resume, applications and skills. Your settings carry over.",
    busy: "Wait until Claude finishes before switching profiles.",
    rename: "Rename profile",
    switch: "Switch profile",
  },

  claudeSetup: {
    title: "Set up Claude Code",
    notLocal:
      "AI agents only run when Anvil is open on the computer it runs on (localhost). Open Anvil there to set up Claude Code.",
    install:
      "Install Claude Code on this computer, then run <code>claude</code> once in a terminal to sign in. It uses your Claude account.",
    then: "When that's done, check again. You don't need to restart Anvil. No Claude account? Use OpenAI, Gemini, Grok, DeepSeek, Ollama or another service: add it on the <link>Settings page</link>.",
    notFound: "Claude Code still isn't found on this computer.",
    unreachable: "Couldn't reach Anvil's server. Is it still running?",
    goTo: "Go to Claude Code",
  },

  settings: {
    title: "Settings",
    intro:
      "Set your timezone, see which AI agents are ready, connect AI services with their API keys, and manage the data Anvil keeps on this machine.",
    sections: "Settings sections",
    onlyLocal: "Only on the computer Anvil runs on",
  },

  settingsNav: {
    general: "General",
    timezone: "Timezone",
    estimates: "Estimated numbers",
    chatButtons: "Chat buttons",
    statusLayout: "Status pages layout",
    agents: "AI agents",
    providers: "API providers",
    apiKeys: "API keys",
    storage: "Storage",
    database: "Database",
    cleanup: "Clean up",
    browser: "This browser",
    deleteAll: "Delete all data",
  },

  general: {
    title: "General",
    description:
      "How Anvil shows dates, and whether AI agents may estimate numbers. The interface language is in the Settings menu at the bottom of the sidebar.",
  },

  timezone: {
    title: "Timezone",
    description: "Application dates, the activity calendar and the days resume edits count under all use this timezone.",
    auto: "Auto ({zone})",
    autoPlain: "Auto",
    hint: "Auto follows this browser's timezone, and changes with it when you travel.",
  },

  chatButtons: {
    title: "Chat with Claude buttons",
    description: "Where the buttons that open the chat with Claude show.",
    both: "Both buttons",
    header: "Only the top button",
    corner: "Only the bottom button",
    bubble: {
      title: "When the bottom button shows",
      always: "Always",
      chat: "When there's a conversation",
      activity: "Only while Claude works or has a new reply",
      alwaysHint: "Shown whenever the chat is closed.",
      chatHint: "Shown once you've chatted, so you can get back to the conversation.",
      activityHint: "Shown while Claude answers, and until you've read its reply. Then it hides.",
    },
  },

  statusLayout: {
    title: "Status pages layout",
    description: "How the Work In Progress, Pending, Rejected and Archived pages show applications when you open them. The List and Grid buttons on those pages still switch it for a visit.",
    list: "List",
    grid: "Grid",
    listHint: "List: one row per application, with room for its keyword match breakdown.",
    gridHint: "Grid: a card per application, several side by side. The match shows as a score.",
  },

  estimates: {
    title: "Estimated numbers",
    description: "When a resume bullet needs a number you haven't given (team size, users, a percentage), may AI agents estimate one?",
    onHint: "On: agents estimate conservatively from your own facts, as approximate figures (\"~30%\", \"10+\"), and list every number they estimated so you can check it before you send the resume. A Claude Code session started in a terminal picks up a change when you restart it.",
    offHint: "Off: agents ask you for the number, or use honest scale words or leave it out. They never make one up. A Claude Code session started in a terminal picks up a change when you restart it.",
  },

  agents: {
    title: "AI agents",
    description:
      "Anvil can use Claude Code, or a model from another AI service, to fill in, improve and tailor your resume. All are optional: set up the ones you have.",
    notLocal:
      "AI agents can only be used and set up when Anvil is open on the computer it runs on (localhost). Open Anvil there to change them.",
    active: "Active: <b>{names}</b>.",
    noneActive: "No agent is active yet.",
    turnedOff: "Turned off: {names}.",
    needsSetup: "Needs setting up: {names}.",
    use: "Use {name}",
  },

  status: {
    active: "Active",
    off: "Turned off",
    setup: "Needs setup",
  },

  claude: {
    description:
      "Uses your own Claude account through Claude Code, so Anvil needs no Anthropic API key. Powers the chat panel and the Ask Claude buttons.",
    install:
      "Install Claude Code on this computer, then run <code>claude</code> once in a terminal to sign in. You don't need to restart Anvil.",
    get: "Get Claude Code",
    version: "Version",
    account: "Account",
    accountValue: "Your Claude sign-in",
    billing: "Billing",
    billingValue: "Through your Claude account",
  },

  providers: {
    title: "API providers",
    description: "Run tasks with a model from another AI service, with your own API key, or with Ollama on this computer.",
    none: "None added yet. Add OpenAI, Gemini, Grok, DeepSeek, OpenRouter or a local Ollama to use it alongside, or instead of, Claude Code.",
    addKey: "Add API key",
    connect: "Connect",
    add: "Add provider",
    menuLabel: "Run tasks with",
  },

  provider: {
    openrouter: {
      description: "One key for hundreds of models from every major lab.",
      billing: "Charged to your OpenRouter account per run",
    },
    openai: {
      description: "GPT models, with an OpenAI API key.",
      billing: "Charged to your OpenAI API account per run",
    },
    anthropic: {
      description: "Claude models with an API key, for anyone not using Claude Code.",
      billing: "Charged to your Anthropic API account per run",
    },
    gemini: {
      description: "Gemini models, with a Google AI Studio key.",
      billing: "Charged to your Google AI account per run (free tier available)",
    },
    xai: {
      description: "Grok models, with an xAI API key.",
      billing: "Charged to your xAI account per run",
    },
    deepseek: {
      description: "DeepSeek models, with a DeepSeek API key.",
      billing: "Charged to your DeepSeek account per run",
    },
    mistral: {
      description: "Mistral models, with a Mistral API key.",
      billing: "Charged to your Mistral account per run",
    },
    ollama: {
      description: "Models running on your own computer. Free, private, no key: pick a model that supports tools.",
      billing: "Free: runs on your own hardware",
    },
  },

  apiKeys: {
    title: "API keys",
    description:
      "Keys for the AI services you've added. They're saved in this computer's .env file, which git ignores, and never shown again.",
    notLocal: "API keys can only be seen and changed when Anvil is open on the computer it runs on (localhost).",
    noneTitle: "No API keys yet",
    noneDescription: "Claude Code needs none. To use another AI service, add it and paste its key here.",
    keyFromEnv: "Key set by environment variable",
    keySaved: "Key saved",
    noKey: "No API key",
    keyLabel: "API key",
    replacePlaceholder: "•••••••• Paste a new key to replace it",
    replace: "Replace key",
    save: "Save key",
    fromEnv:
      "The key comes from the {env} environment variable, which wins over Settings. Change or remove it where Anvil is started.",
    savedAs: "Saved as {env} in {file}. It never leaves this computer except to {name}. <link>Create a key on {name}</link>.",
    test: "Test key",
    remove: "Remove key",
    defaultModel: "Default model",
    saveModel: "Save model",
    modelFromEnv: "Set by the {env} environment variable.",
    modelHint:
      "Used unless you pick another model when you run a task. Leave empty for {model}. The model must support tool calling.",
    removeTitle: "Remove the {name} API key?",
    removeDescription:
      "Anvil deletes it from the .env file and stops offering {name} until you add a key again. The key itself still works on {name}: revoke it there if you no longer need it.",
  },

  keyInfo: {
    models: { one: "{count} model available", other: "{count} models available" },
    used: "{amount} used",
    limit: "limit {amount}",
    noLimit: "no spending limit",
    freeTier: "free tier",
  },

  selfHosted: {
    connected: "Connected",
    notConnected: "Not connected",
    serverAddress: "Server address",
    model: "Model",
    installed: {
      one: "{count} model installed. Pick one that supports tool calling, such as llama3.1, qwen3 or mistral-nemo.",
      other: "{count} models installed. Pick one that supports tool calling, such as llama3.1, qwen3 or mistral-nemo.",
    },
    noModels: "No models yet. Install Ollama, then run <code>ollama pull llama3.1</code> in a terminal.",
    connect: "Connect",
    test: "Test connection",
    disconnect: "Disconnect",
    get: "Get {name}",
  },

  models: {
    ollamaUnreachable: "Couldn't reach Ollama to list its models. Is it running? You can still type a model name.",
    listFailed: "Couldn't load {name}'s model list. You can still type a model id.",
  },

  check: {
    invalid: "{name} didn't accept this API key.",
    ollamaUnreachable: 'Couldn\'t reach Ollama at {url}. Is it running? Start it with "ollama serve".',
    unreachable: "Couldn't reach {name} to check the key.",
    status: "{name} answered {status} when checking.",
  },

  messages: {
    keyFromEnvChange: "The key comes from the {env} environment variable. Change it there.",
    keyFromEnvRemove: "The key comes from the {env} environment variable. Remove it there.",
    pasteKey: "Paste your {name} API key first.",
    badKey: "That doesn't look like an API key. Copy it again from {name}.",
    notSaved: "{message} Nothing was saved.",
    keySavedAccepted: "Key saved. {name} accepted it.",
    keySavedUnchecked: "Key saved, but it wasn't checked: {message}",
    keyRemoved: "Key removed from the .env file.",
    modelFromEnvChange: "The model comes from the {env} environment variable. Change it there.",
    modelFromEnvRemove: "The model comes from the {env} environment variable. Remove it there.",
    badModel: "That isn't a model id. Copy it from the list of models.",
    modelSet: "Default model set to {model}.",
    modelReset: "Default model reset to {model}.",
    notSetUp: "{name} isn't set up yet.",
    keyAccepted: "{name} accepted the key.",
    answered: "{name} answered.",
    badAddress: "The address should look like http://localhost:11434/v1.",
    pickModel: "Pick the {name} model to use.",
    badModelName: "That isn't a model name. Pick one from the list.",
    connected: "Connected. {name} will use {model}.",
    savedButUnreachable: "Saved, but {message}",
    disconnected: "{name} disconnected. Your models stay installed in {name}.",
    compacted: "Database compacted: {size} freed.",
    alreadyCompact: "Database compacted. It was already tight.",
    chatsDeleted: { one: "Deleted {count} chat.", other: "Deleted {count} chats." },
    archivedDeleted: { one: "Deleted {count} archived application.", other: "Deleted {count} archived applications." },
    importDiscarded: "Pending import discarded.",
    noImport: "There was no pending import.",
    typeDelete: "Type DELETE to confirm.",
    busyDelete: "Wait until Claude finishes before deleting everything.",
  },

  storage: {
    title: "Storage",
    description:
      "Everything Anvil knows is in one SQLite file on this machine. Back it up, tidy it, or clear out what you no longer need.",
  },

  database: {
    title: "Database",
    storedRemotely: "Stored on the computer Anvil runs on.",
    profile: "Profile",
    profileSet: "Set up",
    profileNotYet: "Not yet",
    applications: "Applications",
    archivedApplications: "Archived applications",
    tailoredResumes: "Tailored resumes",
    coverLetters: "Cover letters",
    skillNotes: "Skill notes",
    chats: "Chats",
    chatsValue: { one: "{chats} ({count} message)", other: "{chats} ({count} messages)" },
    download: "Download backup",
    compact: "Compact database",
    note: "A backup is one <code>.sqlite</code> file. To restore it, stop Anvil and put it in place of <path>data/anvil.sqlite</path>. Compacting merges pending changes{wal} into the file and frees space deleted data left behind.",
  },

  cleanup: {
    title: "Clean up",
    description: "Delete data in bulk. These can't be undone, so download a backup first if unsure.",
    chatsTitle: "Chat history",
    chatCount: { one: "{count} chat with Claude Code", other: "{count} chats with Claude Code" },
    messageCount: { one: "{count} message", other: "{count} messages" },
    chatsDescription: "{chats}, {messages}.",
    chatsButton: "Delete chats",
    chatsConfirmTitle: "Delete all chats?",
    chatsConfirm:
      "Every conversation with Claude Code in Anvil is deleted, about your resume and about each application. Your resume and applications don't change.",
    archivedTitle: "Archived applications",
    archivedDescription: "{count} archived, with their job details, tailored resumes, cover letters and chats.",
    archivedButton: "Delete archived",
    archivedConfirmTitle: {
      one: "Delete {count} archived application?",
      other: "Delete {count} archived applications?",
    },
    archivedConfirm:
      "They're deleted for good, with their tailored resumes, cover letters and chats, and leave the dashboard calendar. Active applications stay.",
    importTitle: "Pending resume import",
    importPending: "Text from an uploaded resume that hasn't been turned into your profile yet.",
    importNone: "None waiting.",
    importButton: "Discard import",
    importConfirmTitle: "Discard the pending import?",
    importConfirm: "The text read from your uploaded resume is deleted. Your profile doesn't change.",
  },

  browser: {
    title: "This browser",
    unavailable: "This browser doesn't let Anvil save preferences, so it uses the defaults.",
    remembers: "Remembers: {list}.",
    nothing: "No preferences saved beyond the defaults.",
    themeLight: "light theme",
    themeDark: "dark theme",
    agent: "{name} as the agent",
    model: "{name} model {model}",
    hiddenConfirmations: { one: "{count} hidden confirmation", other: "{count} hidden confirmations" },
    skippedInstall: "skipped Claude Code install",
    reset: "Reset preferences",
    note: 'Theme, agent and model choices, "don\'t show again" dialogs and agent on/off switches are kept in this browser, not in the database. Resetting doesn\'t touch your data.',
    done: "Preferences reset on this browser.",
  },

  deleteAll: {
    title: "Delete all data",
    description:
      "Every profile, with its resume, skills, applications, tailored resumes and chats. Anvil starts over as if it were just installed.",
    button: "Delete everything",
    confirmTitle: "Delete all your data?",
    confirm:
      "This deletes every profile but the first, and empties that one: resume, skill notes, About you answers, every application with its tailored resume and cover letter, and all chats. It can't be undone: download a backup of each profile first if you might want it back. API keys and browser preferences stay.",
    typeToConfirm: "Type <b>DELETE</b> to confirm",
  },

  coverLetter: {
    stepsLabel: "Cover letter steps",
    intro: "Short, rough answers are fine. Your own words work better than polished ones. Your answers save as you go.",
    stepOf: "Step {n} of {total}",
    required: "Required",
    optional: "Optional",
    back: "Back",
    backToLetter: "Back to your letter",
    next: "Next: {step}",
    skipForNow: "Skip for now",
    saveError: "Couldn't save your answers: {error}",
    leadsNote: "The letter leads with your first 2. Others may get a brief mention.",
    steps: {
      aboutYou: "About you",
      why: "Why this job",
      proof: "Your proof",
      bring: "What you bring",
      gaps: "Gaps and fit",
      words: "In your words",
    },
    why: {
      found: "How did you first come across {company}?",
      foundVia: {
        "used-product": "I’ve used their products",
        "school-or-lab": "Through school or a lab",
        someone: "Someone I know",
        posting: "I found the posting",
      },
      foundStory: "What happened, and why does it matter to you?",
      roleParts: "Which parts of the job interest you most? 2 works best.",
      roleWhy: "Why those?",
      roleWhyAlone: "Which parts of the job interest you most, and why?",
    },
    proof: {
      lead: "Which accomplishment should lead? 2 works best.",
      notOnResume: "Something not on my resume",
      noBullets: "Your resume has no accomplishments to pick from yet. Tell the story of one below.",
      story: "The story behind your first pick",
      storyPlaceholder: "What happened and what you did",
      detail: "A detail only you’d know",
      detailPlaceholder: "A name, a number, something someone said",
    },
    bring: {
      question: "What do you bring that others with your resume wouldn’t? 2 works best.",
      kinds: {
        "past-field": "A past job or field",
        "side-project": "A side project or hobby",
        people: "How I work with people",
        "hard-lesson": "Something I learned the hard way",
      },
      more: "Tell us more",
      placeholder: "What it is, and how it shows up in your work",
    },
    gaps: {
      question: "The posting asks for these. Address any? 2 works best.",
      note: "The letter covers your first 2. More can sound defensive.",
      preferred: "Nice to have",
      how: "How have you used it or started learning it?",
      none: "Your resume shows what the posting asks for. Nothing to address here.",
      onsite: "The job is on site. Mention it?",
      onsiteChoices: {
        local: "Yes, I’m local",
        relocate: "Yes, I’d relocate",
        omit: "Don’t mention it",
      },
    },
    words: {
      voice: "Why should they talk to you? Write it like a text to a friend.",
      who: "Who’s it for?",
      referral: "Referred by",
      referralPlaceholder: "Name, and how you know them",
      recipient: "Addressed to",
      recipientPlaceholder: "Leave blank for “Dear Hiring Manager”",
    },
    hints: {
      running: "{agent} is suggesting answers from the posting and your resume. The chips update when it's done.",
      failed: "Couldn't get suggestions from {agent}, so these chips come straight from the posting.",
      retry: "Try again",
      suggest: "Get better suggestions from {agent}",
    },
    outline: {
      title: "Your letter, taking shape",
      hint: "Unanswered parts will sound generic",
      dear: "Dear {name},",
      dearHiringManager: "Dear Hiring Manager,",
      fromThisStep: "{part} · from this step",
      empty: "Not answered yet",
      fromAboutYou: "From About you: {voice}",
      referredBy: "Referred by {name}",
      signOff: "Best regards,\n{name}",
      parts: {
        voice: "Your voice",
        opening: "Opening",
        match: "Strongest match",
        apart: "What sets you apart",
        value: "Gaps and fit",
        closing: "Closing",
      },
      voice: {
        formal: "formal",
        conversational: "conversational",
        reserved: "reserved",
        enthusiastic: "enthusiastic",
        concise: "concise",
        storytelling: "storytelling",
      },
    },
    write: {
      title: "Write the letter",
      titleAgain: "Write it again",
      needs: "Answer Why this job and Your proof first. The letter needs them.",
      agentIntro: "The writer uses only your answers and your resume, and suggests two other openings to choose from.",
      with: "Write with {name}",
      rewriteWith: "Rewrite with {name}",
      withoutAi: "Or draft it from my answers, without AI",
      drafting: "Drafting…",
      templateIntro: "Anvil fills your answers and resume into the cover-letter skill's structure. Parts only you can write are left in [brackets] for you to finish in the next step.",
      draft: "Draft my letter",
      draftAgain: "Draft it again",
      draftError: "Couldn't draft the letter: {error}",
      replaceConfirm: "Replace your current cover letter with a new draft from your answers?",
      replaces: "It replaces your current letter.",
      claudeTitle: "Run Claude Code on this computer?",
      claudeBody: "Anvil starts Claude Code in the background. It reads your answers, your resume and this job description, writes the letter by the cover-letter skill and saves it to this application.",
      claudeUsage: "It uses your Claude account's usage and takes a minute or two.",
      ollamaTitle: "Write with Ollama on this computer?",
      ollamaBody: "Anvil gives your answers (About you included), your resume and this job description to the model you picked in Ollama. Nothing leaves this computer.",
      providerTitle: "Send your answers to {name}?",
      providerBody: "Anvil sends your answers (About you included), your resume and this job description to the model you picked, through {name}.",
      saves: "It saves the letter it writes to this application.",
      billing: "{billing}. It takes a minute or two.",
      claudeCommand: "Have Claude Code? Run this from the Anvil folder to have Claude write it, then refresh this page:",
      copyCommand: "Copy command",
      copied: "Copied",
    },
  },
}

export type Messages = typeof en
