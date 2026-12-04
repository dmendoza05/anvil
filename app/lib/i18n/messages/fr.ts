import type { Messages } from "./en"

/** French. */
export const fr: Messages = {
  common: {
    cancel: "Annuler",
    close: "Fermer",
    delete: "Supprimer",
    on: "Activé",
    off: "Désactivé",
    unknown: "Inconnue",
    checkAgain: "Vérifier à nouveau",
    save: "Enregistrer",
  },

  nav: {
    dashboard: "Tableau de bord",
    jobApplications: "Candidatures",
    overview: "Vue d'ensemble",
    wip: "En cours",
    pending: "En attente",
    rejected: "Refusées",
    archived: "Archivées",
    forge: "La Forge",
    resume: "CV",
    skills: "Compétences",
    experience: "Parcours professionnel",
    projects: "Projets",
    education: "Formation",
    languages: "Langues",
    showSections: "Afficher les sections de {title}",
  },

  shell: {
    github: "Anvil sur GitHub",
    darkMode: "Mode sombre",
    chat: "Discuter avec Claude",
    chatShort: "Discussion",
    chatWorking: "Claude est en train de répondre",
    chatFinished: "Claude a fini de répondre",
  },

  menu: {
    settings: "Paramètres",
    runningLocally: "Exécution en local",
    setupRequired: "Configuration requise",
    allSettings: "Tous les paramètres",
    language: "Langue",
    languageHint: "Interface et agents IA",
    giveFeedback: "Donner votre avis",
  },

  profiles: {
    title: "Profils",
    main: "Profil principal",
    new: "Nouveau profil",
    name: "Nom",
    namePlaceholder: "Par exemple, Postes frontend ou Alex",
    label: "Libellé secondaire",
    labelPlaceholder: "Facultatif, par exemple Postes frontend senior",
    create: "Créer le profil",
    newHint: "Un nouveau profil démarre vide : son propre CV, ses candidatures et ses compétences. Vos réglages sont conservés.",
    busy: "Attendez que Claude ait terminé avant de changer de profil.",
    rename: "Renommer le profil",
    switch: "Changer de profil",
  },

  claudeSetup: {
    title: "Configurer Claude Code",
    notLocal:
      "Les agents IA ne fonctionnent que lorsqu'Anvil est ouvert sur l'ordinateur où il s'exécute (localhost). Ouvrez Anvil sur cet ordinateur pour configurer Claude Code.",
    install:
      "Installez Claude Code sur cet ordinateur, puis lancez <code>claude</code> une fois dans un terminal pour vous connecter. Il utilise votre compte Claude.",
    then: "Ensuite, vérifiez à nouveau. Inutile de redémarrer Anvil. Pas de compte Claude ? Utilisez OpenAI, Gemini, Grok, DeepSeek, Ollama ou un autre service : ajoutez-le sur la <link>page Paramètres</link>.",
    notFound: "Claude Code est toujours introuvable sur cet ordinateur.",
    unreachable: "Impossible de joindre le serveur d'Anvil. Est-il toujours en marche ?",
    goTo: "Aller sur Claude Code",
  },

  settings: {
    title: "Paramètres",
    intro:
      "Choisissez votre fuseau horaire, voyez quels agents IA sont prêts, connectez des services d'IA avec leurs clés d'API et gérez les données qu'Anvil conserve sur cette machine.",
    sections: "Sections des paramètres",
    onlyLocal: "Uniquement sur l'ordinateur où Anvil s'exécute",
  },

  settingsNav: {
    general: "Général",
    timezone: "Fuseau horaire",
    estimates: "Chiffres estimés",
    chatButtons: "Boutons de discussion",
    statusLayout: "Disposition des pages de statut",
    agents: "Agents IA",
    providers: "Fournisseurs d'API",
    apiKeys: "Clés d'API",
    storage: "Stockage",
    database: "Base de données",
    cleanup: "Nettoyage",
    browser: "Ce navigateur",
    deleteAll: "Supprimer toutes les données",
  },

  general: {
    title: "Général",
    description:
      "La façon dont Anvil affiche les dates, et si les agents IA peuvent estimer des chiffres. La langue de l'interface se trouve dans le menu Paramètres, en bas de la barre latérale.",
  },

  timezone: {
    title: "Fuseau horaire",
    description:
      "Les dates des candidatures, le calendrier d'activité et les jours où sont comptées les modifications du CV utilisent ce fuseau horaire.",
    auto: "Automatique ({zone})",
    autoPlain: "Automatique",
    hint: "Le mode automatique suit le fuseau horaire de ce navigateur et change avec lui lorsque vous voyagez.",
  },

  chatButtons: {
    title: "Boutons de discussion avec Claude",
    description: "Où s'affichent les boutons qui ouvrent la discussion avec Claude.",
    both: "Les deux boutons",
    header: "Seulement le bouton du haut",
    corner: "Seulement le bouton du bas",
    bubble: {
      title: "Quand le bouton du bas s'affiche",
      always: "Toujours",
      chat: "Quand il y a une discussion",
      activity: "Seulement quand Claude travaille ou a une nouvelle réponse",
      alwaysHint: "Affiché dès que la discussion est fermée.",
      chatHint: "Affiché une fois que vous avez discuté, pour revenir à la conversation.",
      activityHint: "Affiché pendant que Claude répond, et jusqu'à ce que vous ayez lu sa réponse. Ensuite il se masque.",
    },
  },

  statusLayout: {
    title: "Disposition des pages de statut",
    description: "La façon dont les pages En cours, En attente, Refusées et Archivées affichent les candidatures à l'ouverture. Les boutons Liste et Grille de ces pages la changent toujours le temps d'une visite.",
    list: "Liste",
    grid: "Grille",
    listHint: "Liste : une ligne par candidature, avec la place pour le détail de la correspondance des mots-clés.",
    gridHint: "Grille : une carte par candidature, plusieurs côte à côte. La correspondance s'affiche sous forme de score.",
  },

  estimates: {
    title: "Chiffres estimés",
    description: "Quand une puce du CV a besoin d'un chiffre que vous n'avez pas donné (taille d'équipe, utilisateurs, pourcentage), les agents IA peuvent-ils l'estimer ?",
    onHint: "Activé : les agents estiment prudemment à partir de vos propres faits, en chiffres approximatifs (\"~30%\", \"10+\"), et listent chaque chiffre estimé pour que vous le vérifiiez avant d'envoyer le CV. Une session Claude Code lancée dans un terminal prend en compte le changement quand vous la redémarrez.",
    offHint: "Désactivé : les agents vous demandent le chiffre, ou emploient des termes d'échelle honnêtes, ou l'omettent. Ils n'en inventent jamais. Une session Claude Code lancée dans un terminal prend en compte le changement quand vous la redémarrez.",
  },

  agents: {
    title: "Agents IA",
    description:
      "Anvil peut utiliser Claude Code, ou un modèle d'un autre service d'IA, pour remplir, améliorer et adapter votre CV. Tous sont facultatifs : configurez ceux que vous avez.",
    notLocal:
      "Les agents IA ne peuvent être utilisés et configurés que lorsqu'Anvil est ouvert sur l'ordinateur où il s'exécute (localhost). Ouvrez Anvil sur cet ordinateur pour les modifier.",
    active: "Actifs : <b>{names}</b>.",
    noneActive: "Aucun agent n'est encore actif.",
    turnedOff: "Désactivés : {names}.",
    needsSetup: "À configurer : {names}.",
    use: "Utiliser {name}",
  },

  status: {
    active: "Actif",
    off: "Désactivé",
    setup: "À configurer",
  },

  claude: {
    description:
      "Utilise votre propre compte Claude via Claude Code : Anvil n'a donc pas besoin de clé d'API Anthropic. Alimente le panneau de discussion et les boutons Demander à Claude.",
    install:
      "Installez Claude Code sur cet ordinateur, puis lancez <code>claude</code> une fois dans un terminal pour vous connecter. Inutile de redémarrer Anvil.",
    get: "Obtenir Claude Code",
    version: "Version",
    account: "Compte",
    accountValue: "Votre connexion Claude",
    billing: "Facturation",
    billingValue: "Via votre compte Claude",
  },

  providers: {
    title: "Fournisseurs d'API",
    description:
      "Exécutez des tâches avec un modèle d'un autre service d'IA, avec votre propre clé d'API, ou avec Ollama sur cet ordinateur.",
    none: "Aucun pour l'instant. Ajoutez OpenAI, Gemini, Grok, DeepSeek, OpenRouter ou un Ollama local pour l'utiliser en plus de Claude Code, ou à sa place.",
    addKey: "Ajouter une clé d'API",
    connect: "Connecter",
    add: "Ajouter un fournisseur",
    menuLabel: "Exécuter les tâches avec",
  },

  provider: {
    openrouter: {
      description: "Une seule clé pour des centaines de modèles de tous les grands laboratoires.",
      billing: "Facturé sur votre compte OpenRouter à chaque exécution",
    },
    openai: {
      description: "Modèles GPT, avec une clé d'API OpenAI.",
      billing: "Facturé sur votre compte d'API OpenAI à chaque exécution",
    },
    anthropic: {
      description: "Modèles Claude avec une clé d'API, pour ceux qui n'utilisent pas Claude Code.",
      billing: "Facturé sur votre compte d'API Anthropic à chaque exécution",
    },
    gemini: {
      description: "Modèles Gemini, avec une clé Google AI Studio.",
      billing: "Facturé sur votre compte Google AI à chaque exécution (offre gratuite disponible)",
    },
    xai: {
      description: "Modèles Grok, avec une clé d'API xAI.",
      billing: "Facturé sur votre compte xAI à chaque exécution",
    },
    deepseek: {
      description: "Modèles DeepSeek, avec une clé d'API DeepSeek.",
      billing: "Facturé sur votre compte DeepSeek à chaque exécution",
    },
    mistral: {
      description: "Modèles Mistral, avec une clé d'API Mistral.",
      billing: "Facturé sur votre compte Mistral à chaque exécution",
    },
    ollama: {
      description:
        "Des modèles qui tournent sur votre propre ordinateur. Gratuit, privé, sans clé : choisissez un modèle qui prend en charge les outils.",
      billing: "Gratuit : tourne sur votre propre matériel",
    },
  },

  apiKeys: {
    title: "Clés d'API",
    description:
      "Les clés des services d'IA que vous avez ajoutés. Elles sont enregistrées dans le fichier .env de cet ordinateur, ignoré par git, et ne sont plus jamais affichées.",
    notLocal:
      "Les clés d'API ne peuvent être consultées et modifiées que lorsqu'Anvil est ouvert sur l'ordinateur où il s'exécute (localhost).",
    noneTitle: "Aucune clé d'API pour l'instant",
    noneDescription:
      "Claude Code n'en a pas besoin. Pour utiliser un autre service d'IA, ajoutez-le et collez sa clé ici.",
    keyFromEnv: "Clé définie par une variable d'environnement",
    keySaved: "Clé enregistrée",
    noKey: "Pas de clé d'API",
    keyLabel: "Clé d'API",
    replacePlaceholder: "•••••••• Collez une nouvelle clé pour la remplacer",
    replace: "Remplacer la clé",
    save: "Enregistrer la clé",
    fromEnv:
      "La clé provient de la variable d'environnement {env}, qui l'emporte sur les Paramètres. Modifiez-la ou supprimez-la là où Anvil est lancé.",
    savedAs:
      "Enregistrée sous {env} dans {file}. Elle ne quitte jamais cet ordinateur, sauf vers {name}. <link>Créer une clé sur {name}</link>.",
    test: "Tester la clé",
    remove: "Supprimer la clé",
    defaultModel: "Modèle par défaut",
    saveModel: "Enregistrer le modèle",
    modelFromEnv: "Défini par la variable d'environnement {env}.",
    modelHint:
      "Utilisé sauf si vous choisissez un autre modèle en lançant une tâche. Laissez vide pour {model}. Le modèle doit prendre en charge l'appel d'outils.",
    removeTitle: "Supprimer la clé d'API {name} ?",
    removeDescription:
      "Anvil la supprime du fichier .env et ne propose plus {name} tant que vous n'avez pas ajouté de nouvelle clé. La clé reste valable chez {name} : révoquez-la là-bas si vous n'en avez plus besoin.",
  },

  keyInfo: {
    models: { one: "{count} modèle disponible", other: "{count} modèles disponibles" },
    used: "{amount} utilisés",
    limit: "limite de {amount}",
    noLimit: "aucune limite de dépenses",
    freeTier: "offre gratuite",
  },

  selfHosted: {
    connected: "Connecté",
    notConnected: "Non connecté",
    serverAddress: "Adresse du serveur",
    model: "Modèle",
    installed: {
      one: "{count} modèle installé. Choisissez-en un qui prend en charge l'appel d'outils, comme llama3.1, qwen3 ou mistral-nemo.",
      other:
        "{count} modèles installés. Choisissez-en un qui prend en charge l'appel d'outils, comme llama3.1, qwen3 ou mistral-nemo.",
    },
    noModels: "Aucun modèle pour l'instant. Installez Ollama, puis lancez <code>ollama pull llama3.1</code> dans un terminal.",
    connect: "Connecter",
    test: "Tester la connexion",
    disconnect: "Déconnecter",
    get: "Obtenir {name}",
  },

  models: {
    ollamaUnreachable:
      "Impossible de joindre Ollama pour lister ses modèles. Est-il en marche ? Vous pouvez quand même saisir un nom de modèle.",
    listFailed: "Impossible de charger la liste des modèles de {name}. Vous pouvez quand même saisir un identifiant de modèle.",
  },

  check: {
    invalid: "{name} n'a pas accepté cette clé d'API.",
    ollamaUnreachable: "Impossible de joindre Ollama à {url}. Est-il en marche ? Lancez-le avec « ollama serve ».",
    unreachable: "Impossible de joindre {name} pour vérifier la clé.",
    status: "{name} a répondu {status} lors de la vérification.",
  },

  messages: {
    keyFromEnvChange: "La clé provient de la variable d'environnement {env}. Modifiez-la là-bas.",
    keyFromEnvRemove: "La clé provient de la variable d'environnement {env}. Supprimez-la là-bas.",
    pasteKey: "Collez d'abord votre clé d'API {name}.",
    badKey: "Cela ne ressemble pas à une clé d'API. Copiez-la à nouveau depuis {name}.",
    notSaved: "{message} Rien n'a été enregistré.",
    keySavedAccepted: "Clé enregistrée. {name} l'a acceptée.",
    keySavedUnchecked: "Clé enregistrée, mais elle n'a pas pu être vérifiée : {message}",
    keyRemoved: "Clé supprimée du fichier .env.",
    modelFromEnvChange: "Le modèle provient de la variable d'environnement {env}. Modifiez-le là-bas.",
    modelFromEnvRemove: "Le modèle provient de la variable d'environnement {env}. Supprimez-le là-bas.",
    badModel: "Ce n'est pas un identifiant de modèle. Copiez-le depuis la liste des modèles.",
    modelSet: "Modèle par défaut : {model}.",
    modelReset: "Modèle par défaut rétabli sur {model}.",
    notSetUp: "{name} n'est pas encore configuré.",
    keyAccepted: "{name} a accepté la clé.",
    answered: "{name} a répondu.",
    badAddress: "L'adresse doit ressembler à http://localhost:11434/v1.",
    pickModel: "Choisissez le modèle {name} à utiliser.",
    badModelName: "Ce n'est pas un nom de modèle. Choisissez-en un dans la liste.",
    connected: "Connecté. {name} utilisera {model}.",
    savedButUnreachable: "Enregistré, mais {message}",
    disconnected: "{name} est déconnecté. Vos modèles restent installés dans {name}.",
    compacted: "Base de données compactée : {size} libérés.",
    alreadyCompact: "Base de données compactée. Elle était déjà optimisée.",
    chatsDeleted: { one: "{count} discussion supprimée.", other: "{count} discussions supprimées." },
    archivedDeleted: {
      one: "{count} candidature archivée supprimée.",
      other: "{count} candidatures archivées supprimées.",
    },
    importDiscarded: "Import en attente abandonné.",
    noImport: "Il n'y avait aucun import en attente.",
    typeDelete: "Tapez DELETE pour confirmer.",
    busyDelete: "Attendez que Claude ait terminé avant de tout supprimer.",
  },

  storage: {
    title: "Stockage",
    description:
      "Tout ce que sait Anvil tient dans un seul fichier SQLite sur cette machine. Sauvegardez-le, faites-y le ménage ou supprimez ce dont vous n'avez plus besoin.",
  },

  database: {
    title: "Base de données",
    storedRemotely: "Stockée sur l'ordinateur où Anvil s'exécute.",
    profile: "Profil",
    profileSet: "Configuré",
    profileNotYet: "Pas encore",
    applications: "Candidatures",
    archivedApplications: "Candidatures archivées",
    tailoredResumes: "CV adaptés",
    coverLetters: "Lettres de motivation",
    skillNotes: "Notes de compétences",
    chats: "Discussions",
    chatsValue: { one: "{chats} ({count} message)", other: "{chats} ({count} messages)" },
    download: "Télécharger une sauvegarde",
    compact: "Compacter la base de données",
    note: "Une sauvegarde est un seul fichier <code>.sqlite</code>. Pour la restaurer, arrêtez Anvil et mettez-la à la place de <path>data/anvil.sqlite</path>. Le compactage intègre au fichier les modifications en attente{wal} et libère l'espace laissé par les données supprimées.",
  },

  cleanup: {
    title: "Nettoyage",
    description:
      "Supprimez des données en masse. C'est irréversible : téléchargez d'abord une sauvegarde en cas de doute.",
    chatsTitle: "Historique des discussions",
    chatCount: { one: "{count} discussion avec Claude Code", other: "{count} discussions avec Claude Code" },
    messageCount: { one: "{count} message", other: "{count} messages" },
    chatsDescription: "{chats}, {messages}.",
    chatsButton: "Supprimer les discussions",
    chatsConfirmTitle: "Supprimer toutes les discussions ?",
    chatsConfirm:
      "Toutes les conversations avec Claude Code dans Anvil sont supprimées, sur votre CV comme sur chaque candidature. Votre CV et vos candidatures ne changent pas.",
    archivedTitle: "Candidatures archivées",
    archivedDescription: "{count} archivées, avec les détails du poste, les CV adaptés, les lettres de motivation et les discussions.",
    archivedButton: "Supprimer les archivées",
    archivedConfirmTitle: {
      one: "Supprimer {count} candidature archivée ?",
      other: "Supprimer {count} candidatures archivées ?",
    },
    archivedConfirm:
      "Elles sont supprimées définitivement, avec leurs CV adaptés, leurs lettres de motivation et leurs discussions, et disparaissent du calendrier du tableau de bord. Les candidatures actives restent.",
    importTitle: "Import de CV en attente",
    importPending: "Le texte d'un CV importé qui n'a pas encore été transformé en profil.",
    importNone: "Aucun en attente.",
    importButton: "Abandonner l'import",
    importConfirmTitle: "Abandonner l'import en attente ?",
    importConfirm: "Le texte lu dans votre CV importé est supprimé. Votre profil ne change pas.",
  },

  browser: {
    title: "Ce navigateur",
    unavailable:
      "Ce navigateur ne permet pas à Anvil d'enregistrer des préférences : les valeurs par défaut sont donc utilisées.",
    remembers: "Retient : {list}.",
    nothing: "Aucune préférence enregistrée en dehors des valeurs par défaut.",
    themeLight: "thème clair",
    themeDark: "thème sombre",
    agent: "{name} comme agent",
    model: "modèle {model} pour {name}",
    hiddenConfirmations: { one: "{count} confirmation masquée", other: "{count} confirmations masquées" },
    skippedInstall: "installation de Claude Code ignorée",
    reset: "Réinitialiser les préférences",
    note: "Le thème, les choix d'agent et de modèle, les boîtes de dialogue « ne plus afficher » et les interrupteurs des agents sont conservés dans ce navigateur, pas dans la base de données. La réinitialisation ne touche pas à vos données.",
    done: "Préférences réinitialisées sur ce navigateur.",
  },

  deleteAll: {
    title: "Supprimer toutes les données",
    description:
      "Tous les profils, avec leur CV, compétences, candidatures, CV adaptés et discussions. Anvil repart de zéro, comme s'il venait d'être installé.",
    button: "Tout supprimer",
    confirmTitle: "Supprimer toutes vos données ?",
    confirm:
      "Cela supprime tous les profils sauf le premier, et vide celui-ci : CV, notes de compétences, réponses « À propos de vous », chaque candidature avec son CV adapté et sa lettre de motivation, et toutes les discussions. C'est irréversible : téléchargez d'abord une sauvegarde de chaque profil si vous pourriez en avoir besoin. Les clés d'API et les préférences du navigateur sont conservées.",
    typeToConfirm: "Tapez <b>DELETE</b> pour confirmer",
  },

  coverLetter: {
    stepsLabel: "Étapes de la lettre de motivation",
    intro: "Des réponses courtes et brutes suffisent. Vos propres mots valent mieux que des phrases léchées. Vos réponses sont enregistrées au fur et à mesure.",
    stepOf: "Étape {n} sur {total}",
    required: "Obligatoire",
    optional: "Facultatif",
    back: "Retour",
    backToLetter: "Revenir à votre lettre",
    next: "Suivant : {step}",
    skipForNow: "Passer pour l'instant",
    saveError: "Impossible d'enregistrer vos réponses : {error}",
    leadsNote: "La lettre commence par vos 2 premiers choix. Les autres peuvent être brièvement mentionnés.",
    steps: {
      aboutYou: "À propos de vous",
      why: "Pourquoi ce poste",
      proof: "Vos preuves",
      bring: "Ce que vous apportez",
      gaps: "Lacunes et adéquation",
      words: "Avec vos mots",
    },
    why: {
      found: "Comment avez-vous découvert {company} ?",
      foundVia: {
        "used-product": "J'ai utilisé leurs produits",
        "school-or-lab": "Par mes études ou un labo",
        someone: "Par quelqu'un que je connais",
        posting: "J'ai trouvé l'offre",
      },
      foundStory: "Que s'est-il passé, et pourquoi est-ce important pour vous ?",
      roleParts: "Quelles parties du poste vous intéressent le plus ? 2, c'est l'idéal.",
      roleWhy: "Pourquoi celles-ci ?",
      roleWhyAlone: "Quelles parties du poste vous intéressent le plus, et pourquoi ?",
    },
    proof: {
      lead: "Par quelle réalisation commencer ? 2, c'est l'idéal.",
      notOnResume: "Quelque chose qui n'est pas dans mon CV",
      noBullets: "Votre CV n'a pas encore de réalisations à choisir. Racontez-en une ci-dessous.",
      story: "L'histoire derrière votre premier choix",
      storyPlaceholder: "Ce qui s'est passé et ce que vous avez fait",
      detail: "Un détail que vous seul connaissez",
      detailPlaceholder: "Un nom, un chiffre, une phrase qu'on vous a dite",
    },
    bring: {
      question: "Qu'apportez-vous que d'autres avec votre CV n'apporteraient pas ? 2, c'est l'idéal.",
      kinds: {
        "past-field": "Un ancien emploi ou domaine",
        "side-project": "Un projet perso ou un loisir",
        people: "Ma façon de travailler avec les autres",
        "hard-lesson": "Une leçon apprise à mes dépens",
      },
      more: "Dites-en plus",
      placeholder: "Ce que c'est, et comment ça se voit dans votre travail",
    },
    gaps: {
      question: "L'offre demande ceci. Voulez-vous en aborder ? 2, c'est l'idéal.",
      note: "La lettre traite vos 2 premiers choix. Davantage peut sembler défensif.",
      preferred: "Souhaité",
      how: "Comment l'avez-vous utilisé ou commencé à l'apprendre ?",
      none: "Votre CV montre ce que demande l'offre. Rien à aborder ici.",
      onsite: "Le poste est sur site. Le mentionner ?",
      onsiteChoices: {
        local: "Oui, j'habite à proximité",
        relocate: "Oui, je déménagerais",
        omit: "Ne pas le mentionner",
      },
    },
    words: {
      voice: "Pourquoi devraient-ils vous rencontrer ? Écrivez-le comme un message à un ami.",
      who: "À qui s'adresse-t-elle ?",
      referral: "Recommandé par",
      referralPlaceholder: "Nom, et comment vous le connaissez",
      recipient: "Adressée à",
      recipientPlaceholder: "Laissez vide pour « Madame, Monsieur »",
    },
    hints: {
      running: "{agent} suggère des réponses à partir de l'offre et de votre CV. Les choix se mettent à jour une fois terminé.",
      failed: "Impossible d'obtenir des suggestions de {agent} : ces choix viennent directement de l'offre.",
      retry: "Réessayer",
      suggest: "Obtenir de meilleures suggestions de {agent}",
    },
    outline: {
      title: "Votre lettre prend forme",
      hint: "Les parties sans réponse sonneront génériques",
      dear: "Bonjour {name},",
      dearHiringManager: "Madame, Monsieur,",
      fromThisStep: "{part} · de cette étape",
      empty: "Pas encore de réponse",
      fromAboutYou: "D'après À propos de vous : {voice}",
      referredBy: "Recommandé par {name}",
      signOff: "Cordialement,\n{name}",
      parts: {
        voice: "Votre voix",
        opening: "Ouverture",
        match: "Meilleur atout",
        apart: "Ce qui vous distingue",
        value: "Lacunes et adéquation",
        closing: "Conclusion",
      },
      voice: {
        formal: "formel",
        conversational: "détendu",
        reserved: "réservé",
        enthusiastic: "enthousiaste",
        concise: "concis",
        storytelling: "narratif",
      },
    },
    write: {
      title: "Rédiger la lettre",
      titleAgain: "La rédiger à nouveau",
      needs: "Répondez d'abord à Pourquoi ce poste et Vos preuves. La lettre en a besoin.",
      agentIntro: "La rédaction s'appuie uniquement sur vos réponses et votre CV, et propose deux autres ouvertures au choix.",
      with: "Rédiger avec {name}",
      rewriteWith: "Réécrire avec {name}",
      withoutAi: "Ou l'ébaucher à partir de mes réponses, sans IA",
      drafting: "Rédaction…",
      templateIntro: "Anvil place vos réponses et votre CV dans la structure de la compétence lettre de motivation. Ce que vous seul pouvez écrire reste entre [crochets], à compléter à l'étape suivante.",
      draft: "Ébaucher ma lettre",
      draftAgain: "L'ébaucher à nouveau",
      draftError: "Impossible d'ébaucher la lettre : {error}",
      replaceConfirm: "Remplacer votre lettre actuelle par une nouvelle ébauche tirée de vos réponses ?",
      replaces: "Elle remplace votre lettre actuelle.",
      claudeTitle: "Lancer Claude Code sur cet ordinateur ?",
      claudeBody: "Anvil lance Claude Code en arrière-plan. Il lit vos réponses, votre CV et cette offre, rédige la lettre selon la compétence lettre de motivation et l'enregistre dans cette candidature.",
      claudeUsage: "Cela utilise le quota de votre compte Claude et prend une minute ou deux.",
      ollamaTitle: "Rédiger avec Ollama sur cet ordinateur ?",
      ollamaBody: "Anvil transmet vos réponses (À propos de vous compris), votre CV et cette offre au modèle choisi dans Ollama. Rien ne quitte cet ordinateur.",
      providerTitle: "Envoyer vos réponses à {name} ?",
      providerBody: "Anvil envoie vos réponses (À propos de vous compris), votre CV et cette offre au modèle choisi, via {name}.",
      saves: "La lettre rédigée est enregistrée dans cette candidature.",
      billing: "{billing}. Cela prend une minute ou deux.",
      claudeCommand: "Vous avez Claude Code ? Lancez ceci depuis le dossier Anvil pour que Claude la rédige, puis actualisez cette page :",
      copyCommand: "Copier la commande",
      copied: "Copié",
    },
  },
}
