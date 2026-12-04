import type { Messages } from "./en"

/** Spanish. */
export const es: Messages = {
  common: {
    cancel: "Cancelar",
    close: "Cerrar",
    delete: "Eliminar",
    on: "Activado",
    off: "Desactivado",
    unknown: "Desconocida",
    checkAgain: "Volver a comprobar",
    save: "Guardar",
  },

  nav: {
    dashboard: "Panel",
    jobApplications: "Candidaturas",
    overview: "Resumen",
    wip: "En curso",
    pending: "Pendientes",
    rejected: "Rechazadas",
    archived: "Archivadas",
    forge: "La Forja",
    resume: "Currículum",
    skills: "Habilidades",
    experience: "Historial laboral",
    projects: "Proyectos",
    education: "Formación",
    languages: "Idiomas",
    showSections: "Mostrar secciones de {title}",
  },

  shell: {
    github: "Anvil en GitHub",
    darkMode: "Modo oscuro",
    chat: "Chatear con Claude",
    chatShort: "Chat",
    chatWorking: "Claude está respondiendo",
    chatFinished: "Claude terminó de responder",
  },

  menu: {
    settings: "Ajustes",
    runningLocally: "Ejecutándose en local",
    setupRequired: "Requiere configuración",
    allSettings: "Todos los ajustes",
    language: "Idioma",
    languageHint: "Interfaz y agentes de IA",
    giveFeedback: "Enviar comentarios",
  },

  profiles: {
    title: "Perfiles",
    main: "Perfil principal",
    new: "Nuevo perfil",
    name: "Nombre",
    namePlaceholder: "Por ejemplo, Empleos de frontend o Alex",
    label: "Etiqueta secundaria",
    labelPlaceholder: "Opcional, por ejemplo Puestos senior de frontend",
    create: "Crear perfil",
    newHint: "Un perfil nuevo empieza vacío: su propio currículum, postulaciones y habilidades. Tu configuración se conserva.",
    busy: "Espera a que Claude termine antes de cambiar de perfil.",
    rename: "Cambiar nombre del perfil",
    switch: "Cambiar de perfil",
  },

  claudeSetup: {
    title: "Configurar Claude Code",
    notLocal:
      "Los agentes de IA solo funcionan cuando Anvil está abierto en el ordenador donde se ejecuta (localhost). Abre Anvil allí para configurar Claude Code.",
    install:
      "Instala Claude Code en este ordenador y ejecuta <code>claude</code> una vez en una terminal para iniciar sesión. Usa tu cuenta de Claude.",
    then: "Cuando termines, vuelve a comprobarlo. No hace falta reiniciar Anvil. ¿No tienes cuenta de Claude? Usa OpenAI, Gemini, Grok, DeepSeek, Ollama u otro servicio: añádelo en la <link>página de Ajustes</link>.",
    notFound: "Claude Code sigue sin encontrarse en este ordenador.",
    unreachable: "No se pudo contactar con el servidor de Anvil. ¿Sigue en marcha?",
    goTo: "Ir a Claude Code",
  },

  settings: {
    title: "Ajustes",
    intro:
      "Elige tu zona horaria, consulta qué agentes de IA están listos, conecta servicios de IA con sus claves de API y gestiona los datos que Anvil guarda en este equipo.",
    sections: "Secciones de ajustes",
    onlyLocal: "Solo en el ordenador donde se ejecuta Anvil",
  },

  settingsNav: {
    general: "General",
    timezone: "Zona horaria",
    estimates: "Cifras estimadas",
    chatButtons: "Botones del chat",
    statusLayout: "Diseño de las páginas de estado",
    agents: "Agentes de IA",
    providers: "Proveedores de API",
    apiKeys: "Claves de API",
    storage: "Almacenamiento",
    database: "Base de datos",
    cleanup: "Limpieza",
    browser: "Este navegador",
    deleteAll: "Eliminar todos los datos",
  },

  general: {
    title: "General",
    description:
      "Cómo muestra Anvil las fechas y si los agentes de IA pueden estimar cifras. El idioma de la interfaz está en el menú Ajustes, al final de la barra lateral.",
  },

  timezone: {
    title: "Zona horaria",
    description:
      "Las fechas de las candidaturas, el calendario de actividad y los días en que se cuentan las ediciones del currículum usan esta zona horaria.",
    auto: "Automática ({zone})",
    autoPlain: "Automática",
    hint: "La opción automática sigue la zona horaria de este navegador y cambia con ella cuando viajas.",
  },

  chatButtons: {
    title: "Botones de chat con Claude",
    description: "Dónde se muestran los botones que abren el chat con Claude.",
    both: "Ambos botones",
    header: "Solo el botón de arriba",
    corner: "Solo el botón de abajo",
    bubble: {
      title: "Cuándo se muestra el botón de abajo",
      always: "Siempre",
      chat: "Cuando hay una conversación",
      activity: "Solo mientras Claude trabaja o tiene una respuesta nueva",
      alwaysHint: "Se muestra siempre que el chat está cerrado.",
      chatHint: "Se muestra cuando ya has chateado, para volver a la conversación.",
      activityHint: "Se muestra mientras Claude responde y hasta que leas su respuesta. Después se oculta.",
    },
  },

  statusLayout: {
    title: "Diseño de las páginas de estado",
    description: "Cómo muestran las candidaturas las páginas En curso, Pendientes, Rechazadas y Archivadas al abrirlas. Los botones Lista y Cuadrícula de esas páginas siguen cambiándolo para esa visita.",
    list: "Lista",
    grid: "Cuadrícula",
    listHint: "Lista: una fila por candidatura, con espacio para el desglose de coincidencia de palabras clave.",
    gridHint: "Cuadrícula: una tarjeta por candidatura, varias en paralelo. La coincidencia se muestra como una puntuación.",
  },

  estimates: {
    title: "Cifras estimadas",
    description: "Cuando un punto del currículum necesita una cifra que no has dado (tamaño del equipo, usuarios, un porcentaje), ¿pueden los agentes de IA estimarla?",
    onHint: "Activado: los agentes estiman con prudencia a partir de tus propios datos, con cifras aproximadas (\"~30%\", \"10+\"), y enumeran cada cifra estimada para que la revises antes de enviar el currículum. Una sesión de Claude Code abierta en un terminal aplica el cambio cuando la reinicias.",
    offHint: "Desactivado: los agentes te piden la cifra, o usan palabras de escala honestas, o la omiten. Nunca se inventan una. Una sesión de Claude Code abierta en un terminal aplica el cambio cuando la reinicias.",
  },

  agents: {
    title: "Agentes de IA",
    description:
      "Anvil puede usar Claude Code, o un modelo de otro servicio de IA, para completar, mejorar y adaptar tu currículum. Todos son opcionales: configura los que tengas.",
    notLocal:
      "Los agentes de IA solo se pueden usar y configurar cuando Anvil está abierto en el ordenador donde se ejecuta (localhost). Abre Anvil allí para cambiarlos.",
    active: "Activos: <b>{names}</b>.",
    noneActive: "Todavía no hay ningún agente activo.",
    turnedOff: "Desactivados: {names}.",
    needsSetup: "Por configurar: {names}.",
    use: "Usar {name}",
  },

  status: {
    active: "Activo",
    off: "Desactivado",
    setup: "Por configurar",
  },

  claude: {
    description:
      "Usa tu propia cuenta de Claude a través de Claude Code, así que Anvil no necesita una clave de API de Anthropic. Hace funcionar el panel de chat y los botones de Preguntar a Claude.",
    install:
      "Instala Claude Code en este ordenador y ejecuta <code>claude</code> una vez en una terminal para iniciar sesión. No hace falta reiniciar Anvil.",
    get: "Obtener Claude Code",
    version: "Versión",
    account: "Cuenta",
    accountValue: "Tu sesión de Claude",
    billing: "Facturación",
    billingValue: "A través de tu cuenta de Claude",
  },

  providers: {
    title: "Proveedores de API",
    description:
      "Ejecuta tareas con un modelo de otro servicio de IA, con tu propia clave de API, o con Ollama en este ordenador.",
    none: "Todavía no has añadido ninguno. Añade OpenAI, Gemini, Grok, DeepSeek, OpenRouter o un Ollama local para usarlo junto a Claude Code o en su lugar.",
    addKey: "Añadir clave de API",
    connect: "Conectar",
    add: "Añadir proveedor",
    menuLabel: "Ejecutar tareas con",
  },

  provider: {
    openrouter: {
      description: "Una sola clave para cientos de modelos de todos los grandes laboratorios.",
      billing: "Se cobra en tu cuenta de OpenRouter por cada ejecución",
    },
    openai: {
      description: "Modelos GPT, con una clave de API de OpenAI.",
      billing: "Se cobra en tu cuenta de API de OpenAI por cada ejecución",
    },
    anthropic: {
      description: "Modelos Claude con una clave de API, para quien no usa Claude Code.",
      billing: "Se cobra en tu cuenta de API de Anthropic por cada ejecución",
    },
    gemini: {
      description: "Modelos Gemini, con una clave de Google AI Studio.",
      billing: "Se cobra en tu cuenta de Google AI por cada ejecución (hay nivel gratuito)",
    },
    xai: {
      description: "Modelos Grok, con una clave de API de xAI.",
      billing: "Se cobra en tu cuenta de xAI por cada ejecución",
    },
    deepseek: {
      description: "Modelos DeepSeek, con una clave de API de DeepSeek.",
      billing: "Se cobra en tu cuenta de DeepSeek por cada ejecución",
    },
    mistral: {
      description: "Modelos Mistral, con una clave de API de Mistral.",
      billing: "Se cobra en tu cuenta de Mistral por cada ejecución",
    },
    ollama: {
      description:
        "Modelos que se ejecutan en tu propio ordenador. Gratis, privado y sin clave: elige un modelo que admita herramientas.",
      billing: "Gratis: se ejecuta en tu propio equipo",
    },
  },

  apiKeys: {
    title: "Claves de API",
    description:
      "Claves de los servicios de IA que has añadido. Se guardan en el archivo .env de este ordenador, que git ignora, y no se vuelven a mostrar.",
    notLocal:
      "Las claves de API solo se pueden ver y cambiar cuando Anvil está abierto en el ordenador donde se ejecuta (localhost).",
    noneTitle: "Todavía no hay claves de API",
    noneDescription: "Claude Code no necesita ninguna. Para usar otro servicio de IA, añádelo y pega aquí su clave.",
    keyFromEnv: "Clave definida por variable de entorno",
    keySaved: "Clave guardada",
    noKey: "Sin clave de API",
    keyLabel: "Clave de API",
    replacePlaceholder: "•••••••• Pega una clave nueva para reemplazarla",
    replace: "Reemplazar clave",
    save: "Guardar clave",
    fromEnv:
      "La clave viene de la variable de entorno {env}, que tiene prioridad sobre Ajustes. Cámbiala o elimínala donde se inicia Anvil.",
    savedAs:
      "Guardada como {env} en {file}. Nunca sale de este ordenador salvo hacia {name}. <link>Crea una clave en {name}</link>.",
    test: "Probar clave",
    remove: "Eliminar clave",
    defaultModel: "Modelo predeterminado",
    saveModel: "Guardar modelo",
    modelFromEnv: "Definido por la variable de entorno {env}.",
    modelHint:
      "Se usa salvo que elijas otro modelo al ejecutar una tarea. Déjalo vacío para usar {model}. El modelo debe admitir llamadas a herramientas.",
    removeTitle: "¿Eliminar la clave de API de {name}?",
    removeDescription:
      "Anvil la borra del archivo .env y deja de ofrecer {name} hasta que añadas una clave de nuevo. La clave sigue funcionando en {name}: revócala allí si ya no la necesitas.",
  },

  keyInfo: {
    models: { one: "{count} modelo disponible", other: "{count} modelos disponibles" },
    used: "{amount} usados",
    limit: "límite de {amount}",
    noLimit: "sin límite de gasto",
    freeTier: "nivel gratuito",
  },

  selfHosted: {
    connected: "Conectado",
    notConnected: "Sin conectar",
    serverAddress: "Dirección del servidor",
    model: "Modelo",
    installed: {
      one: "{count} modelo instalado. Elige uno que admita llamadas a herramientas, como llama3.1, qwen3 o mistral-nemo.",
      other:
        "{count} modelos instalados. Elige uno que admita llamadas a herramientas, como llama3.1, qwen3 o mistral-nemo.",
    },
    noModels: "Todavía no hay modelos. Instala Ollama y ejecuta <code>ollama pull llama3.1</code> en una terminal.",
    connect: "Conectar",
    test: "Probar conexión",
    disconnect: "Desconectar",
    get: "Obtener {name}",
  },

  models: {
    ollamaUnreachable:
      "No se pudo contactar con Ollama para listar sus modelos. ¿Está en marcha? Aun así puedes escribir el nombre de un modelo.",
    listFailed: "No se pudo cargar la lista de modelos de {name}. Aun así puedes escribir el id de un modelo.",
  },

  check: {
    invalid: "{name} no ha aceptado esta clave de API.",
    ollamaUnreachable: 'No se pudo contactar con Ollama en {url}. ¿Está en marcha? Inícialo con "ollama serve".',
    unreachable: "No se pudo contactar con {name} para comprobar la clave.",
    status: "{name} respondió {status} al comprobarla.",
  },

  messages: {
    keyFromEnvChange: "La clave viene de la variable de entorno {env}. Cámbiala allí.",
    keyFromEnvRemove: "La clave viene de la variable de entorno {env}. Elimínala allí.",
    pasteKey: "Primero pega tu clave de API de {name}.",
    badKey: "Eso no parece una clave de API. Vuelve a copiarla desde {name}.",
    notSaved: "{message} No se ha guardado nada.",
    keySavedAccepted: "Clave guardada. {name} la ha aceptado.",
    keySavedUnchecked: "Clave guardada, pero no se ha podido comprobar: {message}",
    keyRemoved: "Clave eliminada del archivo .env.",
    modelFromEnvChange: "El modelo viene de la variable de entorno {env}. Cámbialo allí.",
    modelFromEnvRemove: "El modelo viene de la variable de entorno {env}. Elimínalo allí.",
    badModel: "Eso no es un id de modelo. Cópialo de la lista de modelos.",
    modelSet: "Modelo predeterminado: {model}.",
    modelReset: "Modelo predeterminado restablecido a {model}.",
    notSetUp: "{name} todavía no está configurado.",
    keyAccepted: "{name} ha aceptado la clave.",
    answered: "{name} ha respondido.",
    badAddress: "La dirección debe tener este aspecto: http://localhost:11434/v1.",
    pickModel: "Elige el modelo de {name} que quieres usar.",
    badModelName: "Eso no es un nombre de modelo. Elige uno de la lista.",
    connected: "Conectado. {name} usará {model}.",
    savedButUnreachable: "Guardado, pero {message}",
    disconnected: "{name} desconectado. Tus modelos siguen instalados en {name}.",
    compacted: "Base de datos compactada: se han liberado {size}.",
    alreadyCompact: "Base de datos compactada. Ya estaba optimizada.",
    chatsDeleted: { one: "Se ha eliminado {count} chat.", other: "Se han eliminado {count} chats." },
    archivedDeleted: {
      one: "Se ha eliminado {count} candidatura archivada.",
      other: "Se han eliminado {count} candidaturas archivadas.",
    },
    importDiscarded: "Importación pendiente descartada.",
    noImport: "No había ninguna importación pendiente.",
    typeDelete: "Escribe DELETE para confirmar.",
    busyDelete: "Espera a que Claude termine antes de eliminarlo todo.",
  },

  storage: {
    title: "Almacenamiento",
    description:
      "Todo lo que sabe Anvil está en un único archivo SQLite en este equipo. Haz una copia de seguridad, ordénalo o borra lo que ya no necesites.",
  },

  database: {
    title: "Base de datos",
    storedRemotely: "Se guarda en el ordenador donde se ejecuta Anvil.",
    profile: "Perfil",
    profileSet: "Configurado",
    profileNotYet: "Todavía no",
    applications: "Candidaturas",
    archivedApplications: "Candidaturas archivadas",
    tailoredResumes: "Currículums adaptados",
    coverLetters: "Cartas de presentación",
    skillNotes: "Notas de habilidades",
    chats: "Chats",
    chatsValue: { one: "{chats} ({count} mensaje)", other: "{chats} ({count} mensajes)" },
    download: "Descargar copia de seguridad",
    compact: "Compactar base de datos",
    note: "Una copia de seguridad es un único archivo <code>.sqlite</code>. Para restaurarla, detén Anvil y ponla en lugar de <path>data/anvil.sqlite</path>. Compactar incorpora al archivo los cambios pendientes{wal} y libera el espacio que dejaron los datos borrados.",
  },

  cleanup: {
    title: "Limpieza",
    description:
      "Borra datos en bloque. No se puede deshacer, así que descarga antes una copia de seguridad si tienes dudas.",
    chatsTitle: "Historial de chats",
    chatCount: { one: "{count} chat con Claude Code", other: "{count} chats con Claude Code" },
    messageCount: { one: "{count} mensaje", other: "{count} mensajes" },
    chatsDescription: "{chats}, {messages}.",
    chatsButton: "Eliminar chats",
    chatsConfirmTitle: "¿Eliminar todos los chats?",
    chatsConfirm:
      "Se eliminan todas las conversaciones con Claude Code en Anvil, tanto sobre tu currículum como sobre cada candidatura. Tu currículum y tus candidaturas no cambian.",
    archivedTitle: "Candidaturas archivadas",
    archivedDescription: "{count} archivadas, con sus datos del puesto, currículums adaptados, cartas de presentación y chats.",
    archivedButton: "Eliminar archivadas",
    archivedConfirmTitle: {
      one: "¿Eliminar {count} candidatura archivada?",
      other: "¿Eliminar {count} candidaturas archivadas?",
    },
    archivedConfirm:
      "Se eliminan definitivamente, con sus currículums adaptados, cartas de presentación y chats, y desaparecen del calendario del panel. Las candidaturas activas se mantienen.",
    importTitle: "Importación de currículum pendiente",
    importPending: "Texto de un currículum subido que todavía no se ha convertido en tu perfil.",
    importNone: "No hay ninguna en espera.",
    importButton: "Descartar importación",
    importConfirmTitle: "¿Descartar la importación pendiente?",
    importConfirm: "Se elimina el texto leído de tu currículum subido. Tu perfil no cambia.",
  },

  browser: {
    title: "Este navegador",
    unavailable: "Este navegador no permite que Anvil guarde preferencias, así que usa los valores predeterminados.",
    remembers: "Recuerda: {list}.",
    nothing: "No hay preferencias guardadas aparte de las predeterminadas.",
    themeLight: "tema claro",
    themeDark: "tema oscuro",
    agent: "{name} como agente",
    model: "modelo {model} de {name}",
    hiddenConfirmations: { one: "{count} confirmación oculta", other: "{count} confirmaciones ocultas" },
    skippedInstall: "instalación de Claude Code omitida",
    reset: "Restablecer preferencias",
    note: "El tema, las elecciones de agente y modelo, los diálogos de «no volver a mostrar» y los interruptores de los agentes se guardan en este navegador, no en la base de datos. Restablecerlos no afecta a tus datos.",
    done: "Preferencias restablecidas en este navegador.",
  },

  deleteAll: {
    title: "Eliminar todos los datos",
    description:
      "Todos los perfiles, con su currículum, habilidades, candidaturas, currículums adaptados y chats. Anvil vuelve a empezar como si se acabara de instalar.",
    button: "Eliminar todo",
    confirmTitle: "¿Eliminar todos tus datos?",
    confirm:
      "Se eliminan todos los perfiles salvo el primero, y este se vacía: currículum, notas de habilidades, tus respuestas de Sobre ti, todas las candidaturas con sus currículums adaptados y cartas de presentación, y todos los chats. No se puede deshacer: descarga antes una copia de seguridad de cada perfil si podrías necesitarla. Las claves de API y las preferencias del navegador se mantienen.",
    typeToConfirm: "Escribe <b>DELETE</b> para confirmar",
  },

  coverLetter: {
    stepsLabel: "Pasos de la carta de presentación",
    intro: "Bastan respuestas cortas y sin pulir. Tus propias palabras funcionan mejor que las pulidas. Tus respuestas se guardan sobre la marcha.",
    stepOf: "Paso {n} de {total}",
    required: "Obligatorio",
    optional: "Opcional",
    back: "Atrás",
    backToLetter: "Volver a tu carta",
    next: "Siguiente: {step}",
    skipForNow: "Omitir por ahora",
    saveError: "No se pudieron guardar tus respuestas: {error}",
    leadsNote: "La carta empieza por las 2 primeras. Las demás pueden mencionarse brevemente.",
    steps: {
      aboutYou: "Sobre ti",
      why: "Por qué este puesto",
      proof: "Tus pruebas",
      bring: "Lo que aportas",
      gaps: "Carencias y encaje",
      words: "Con tus palabras",
    },
    why: {
      found: "¿Cómo conociste {company}?",
      foundVia: {
        "used-product": "He usado sus productos",
        "school-or-lab": "En los estudios o en un laboratorio",
        someone: "Por alguien que conozco",
        posting: "Encontré la oferta",
      },
      foundStory: "¿Qué pasó y por qué te importa?",
      roleParts: "¿Qué partes del puesto te interesan más? Lo ideal son 2.",
      roleWhy: "¿Por qué esas?",
      roleWhyAlone: "¿Qué partes del puesto te interesan más y por qué?",
    },
    proof: {
      lead: "¿Con qué logro empezar? Lo ideal son 2.",
      notOnResume: "Algo que no está en mi currículum",
      noBullets: "Tu currículum aún no tiene logros para elegir. Cuenta uno abajo.",
      story: "La historia detrás de tu primera elección",
      storyPlaceholder: "Qué pasó y qué hiciste",
      detail: "Un detalle que solo tú sabrías",
      detailPlaceholder: "Un nombre, una cifra, algo que alguien dijo",
    },
    bring: {
      question: "¿Qué aportas que otros con tu currículum no aportarían? Lo ideal son 2.",
      kinds: {
        "past-field": "Un trabajo o campo anterior",
        "side-project": "Un proyecto personal o afición",
        people: "Cómo trabajo con la gente",
        "hard-lesson": "Algo que aprendí por las malas",
      },
      more: "Cuéntanos más",
      placeholder: "Qué es y cómo se nota en tu trabajo",
    },
    gaps: {
      question: "La oferta pide esto. ¿Quieres abordar algo? Lo ideal son 2.",
      note: "La carta trata las 2 primeras. Más puede sonar a la defensiva.",
      preferred: "Deseable",
      how: "¿Cómo lo has usado o empezado a aprender?",
      none: "Tu currículum muestra lo que pide la oferta. No hay nada que abordar.",
      onsite: "El puesto es presencial. ¿Lo mencionas?",
      onsiteChoices: {
        local: "Sí, vivo cerca",
        relocate: "Sí, me mudaría",
        omit: "No mencionarlo",
      },
    },
    words: {
      voice: "¿Por qué deberían hablar contigo? Escríbelo como un mensaje a un amigo.",
      who: "¿Para quién es?",
      referral: "Recomendado por",
      referralPlaceholder: "Nombre y de qué lo conoces",
      recipient: "Dirigida a",
      recipientPlaceholder: "Déjalo en blanco para «Estimado/a responsable de selección»",
    },
    hints: {
      running: "{agent} está sugiriendo respuestas a partir de la oferta y tu currículum. Las opciones se actualizan cuando termine.",
      failed: "No se pudieron obtener sugerencias de {agent}, así que estas opciones salen directamente de la oferta.",
      retry: "Reintentar",
      suggest: "Obtener mejores sugerencias de {agent}",
    },
    outline: {
      title: "Tu carta, tomando forma",
      hint: "Las partes sin responder sonarán genéricas",
      dear: "Estimado/a {name}:",
      dearHiringManager: "Estimado/a responsable de selección:",
      fromThisStep: "{part} · de este paso",
      empty: "Sin responder",
      fromAboutYou: "De Sobre ti: {voice}",
      referredBy: "Recomendado por {name}",
      signOff: "Saludos cordiales,\n{name}",
      parts: {
        voice: "Tu voz",
        opening: "Apertura",
        match: "Mejor coincidencia",
        apart: "Lo que te distingue",
        value: "Carencias y encaje",
        closing: "Cierre",
      },
      voice: {
        formal: "formal",
        conversational: "cercana",
        reserved: "reservada",
        enthusiastic: "entusiasta",
        concise: "concisa",
        storytelling: "narrativa",
      },
    },
    write: {
      title: "Escribir la carta",
      titleAgain: "Volver a escribirla",
      needs: "Responde primero Por qué este puesto y Tus pruebas. La carta los necesita.",
      agentIntro: "Se escribe solo con tus respuestas y tu currículum, y sugiere otras dos aperturas para elegir.",
      with: "Escribir con {name}",
      rewriteWith: "Reescribir con {name}",
      withoutAi: "O redactarla a partir de mis respuestas, sin IA",
      drafting: "Redactando…",
      templateIntro: "Anvil coloca tus respuestas y tu currículum en la estructura de la habilidad de cartas de presentación. Lo que solo tú puedes escribir queda entre [corchetes] para que lo completes en el siguiente paso.",
      draft: "Redactar mi carta",
      draftAgain: "Redactarla de nuevo",
      draftError: "No se pudo redactar la carta: {error}",
      replaceConfirm: "¿Reemplazar tu carta actual por un nuevo borrador a partir de tus respuestas?",
      replaces: "Reemplaza tu carta actual.",
      claudeTitle: "¿Ejecutar Claude Code en este equipo?",
      claudeBody: "Anvil inicia Claude Code en segundo plano. Lee tus respuestas, tu currículum y esta oferta, escribe la carta según la habilidad de cartas de presentación y la guarda en esta candidatura.",
      claudeUsage: "Usa el consumo de tu cuenta de Claude y tarda uno o dos minutos.",
      ollamaTitle: "¿Escribir con Ollama en este equipo?",
      ollamaBody: "Anvil da tus respuestas (Sobre ti incluido), tu currículum y esta oferta al modelo que elegiste en Ollama. Nada sale de este equipo.",
      providerTitle: "¿Enviar tus respuestas a {name}?",
      providerBody: "Anvil envía tus respuestas (Sobre ti incluido), tu currículum y esta oferta al modelo que elegiste, a través de {name}.",
      saves: "Guarda la carta que escribe en esta candidatura.",
      billing: "{billing}. Tarda uno o dos minutos.",
      claudeCommand: "¿Tienes Claude Code? Ejecuta esto desde la carpeta de Anvil para que Claude la escriba y luego recarga esta página:",
      copyCommand: "Copiar comando",
      copied: "Copiado",
    },
  },
}
