import type { Messages } from "./en"

/** Japanese. Japanese has no plural forms: `one` and `other` read the same. */
export const ja: Messages = {
  common: {
    cancel: "キャンセル",
    close: "閉じる",
    delete: "削除",
    on: "オン",
    off: "オフ",
    unknown: "不明",
    checkAgain: "再確認",
    save: "保存",
  },

  nav: {
    dashboard: "ダッシュボード",
    jobApplications: "応募",
    overview: "概要",
    wip: "進行中",
    pending: "返答待ち",
    rejected: "不採用",
    archived: "アーカイブ",
    forge: "工房",
    resume: "履歴書",
    skills: "スキル",
    experience: "職歴",
    projects: "プロジェクト",
    education: "学歴",
    addSection: "セクションを追加",
    showSections: "「{title}」のセクションを表示",
  },

  shell: {
    github: "GitHub の Anvil",
    darkMode: "ダークモード",
    chat: "Claude とチャット",
    chatShort: "チャット",
    chatWorking: "Claude が回答中です",
    chatFinished: "Claude の回答が完了しました",
  },

  menu: {
    settings: "設定",
    runningLocally: "ローカルで実行中",
    setupRequired: "設定が必要",
    allSettings: "すべての設定",
    language: "言語",
    languageHint: "画面と AI エージェント",
    giveFeedback: "フィードバックを送る",
  },

  profiles: {
    title: "プロフィール",
    main: "メインプロフィール",
    new: "新しいプロフィール",
    name: "名前",
    namePlaceholder: "例：フロントエンド求人、Alex",
    label: "サブラベル",
    labelPlaceholder: "任意。例：シニアフロントエンド職",
    create: "プロフィールを作成",
    newHint: "新しいプロフィールは空の状態で始まります（履歴書、応募、スキルはそれぞれ別）。設定は引き継がれます。",
    busy: "プロフィールを切り替える前に、Claude の処理が終わるまでお待ちください。",
    role: "希望する職種",
    fullName: "氏名",
    fullNamePlaceholder: "例：山田 太郎",
    roleOrNameHint: "職種がプロフィール名になり、その下に氏名が表示されます。少なくとも一方を入力してください。",
    rename: "プロフィール名を変更",
    switch: "プロフィールを切り替え",
  },

  claudeSetup: {
    title: "Claude Code を設定",
    notLocal:
      "AI エージェントは、Anvil が動作しているコンピューター（localhost）で Anvil を開いているときだけ動作します。そのコンピューターで Anvil を開いて Claude Code を設定してください。",
    install:
      "このコンピューターに Claude Code をインストールし、ターミナルで <code>claude</code> を一度実行してサインインしてください。Claude のアカウントを使います。",
    then: "完了したら再確認してください。Anvil の再起動は不要です。Claude のアカウントがない場合は、OpenAI、Gemini、Grok、DeepSeek、Ollama などのサービスを使えます。<link>設定ページ</link>で追加してください。",
    notFound: "このコンピューターで Claude Code がまだ見つかりません。",
    unreachable: "Anvil のサーバーに接続できませんでした。まだ動作していますか？",
    goTo: "Claude Code へ",
  },

  settings: {
    title: "設定",
    intro:
      "タイムゾーンの設定、準備ができている AI エージェントの確認、API キーによる AI サービスの接続、そして Anvil がこのマシンに保存しているデータの管理ができます。",
    sections: "設定のセクション",
    onlyLocal: "Anvil が動作しているコンピューターでのみ",
  },

  settingsNav: {
    general: "一般",
    timezone: "タイムゾーン",
    estimates: "数値の推定",
    chatButtons: "チャットボタン",
    statusLayout: "ステータスページの表示",
    agents: "AI エージェント",
    providers: "API プロバイダー",
    apiKeys: "API キー",
    storage: "ストレージ",
    database: "データベース",
    cleanup: "クリーンアップ",
    browser: "このブラウザー",
    deleteAll: "すべてのデータを削除",
  },

  general: {
    title: "一般",
    description:
      "Anvil の日付の表示方法と、AI エージェントが数値を推定してよいかどうかです。画面の言語は、サイドバー下部の「設定」メニューにあります。",
  },

  timezone: {
    title: "タイムゾーン",
    description: "応募の日付、アクティビティカレンダー、履歴書の編集が記録される日付は、すべてこのタイムゾーンを使います。",
    auto: "自動（{zone}）",
    autoPlain: "自動",
    hint: "「自動」はこのブラウザーのタイムゾーンに従い、旅行先でもそれに合わせて変わります。",
  },

  chatButtons: {
    title: "Claude とのチャットボタン",
    description: "Claude とのチャットを開くボタンの表示場所。",
    both: "両方のボタン",
    header: "上のボタンのみ",
    corner: "下のボタンのみ",
    bubble: {
      title: "下のボタンを表示するタイミング",
      always: "常に表示",
      chat: "会話があるとき",
      activity: "Claude の作業中または新しい返信があるときのみ",
      alwaysHint: "チャットを閉じているときは常に表示します。",
      chatHint: "一度チャットすると表示され、会話に戻れます。",
      activityHint: "Claude の回答中と、その返信を読むまで表示し、その後は非表示になります。",
    },
  },

  statusLayout: {
    title: "ステータスページの表示",
    description: "「進行中」「返答待ち」「不採用」「アーカイブ」の各ページを開いたときの応募の表示方法です。各ページの「リスト」「グリッド」ボタンで、その場だけ切り替えることもできます。",
    list: "リスト",
    grid: "グリッド",
    listHint: "リスト：応募ごとに 1 行。キーワード一致の内訳も表示できます。",
    gridHint: "グリッド：応募ごとにカードを並べて表示します。一致度はスコアで表示されます。",
  },

  estimates: {
    title: "数値の推定",
    description: "履歴書の箇条書きに、あなたが伝えていない数値（チームの人数、ユーザー数、割合など）が必要なとき、AI エージェントが推定してもよいですか？",
    onHint: "オン：エージェントはあなた自身の情報をもとに控えめに推定し、概数（\"~30%\"、\"10+\"）で書きます。推定した数値はすべて一覧にするので、履歴書を送る前に確認できます。 ターミナルで起動した Claude Code のセッションには、再起動すると変更が反映されます。",
    offHint: "オフ：エージェントは数値をあなたに尋ねるか、規模を正直に表す言葉を使うか、省きます。数値を作り上げることはありません。 ターミナルで起動した Claude Code のセッションには、再起動すると変更が反映されます。",
  },

  agents: {
    title: "AI エージェント",
    description:
      "Anvil は Claude Code、または他の AI サービスのモデルを使って、履歴書の入力・改善・求人に合わせた調整ができます。どれも任意です。お持ちのものを設定してください。",
    notLocal:
      "AI エージェントは、Anvil が動作しているコンピューター（localhost）で Anvil を開いているときだけ使用・設定できます。変更するには、そのコンピューターで Anvil を開いてください。",
    active: "有効：<b>{names}</b>。",
    noneActive: "有効なエージェントはまだありません。",
    turnedOff: "オフ：{names}。",
    needsSetup: "設定が必要：{names}。",
    use: "{name} を使う",
  },

  status: {
    active: "有効",
    off: "オフ",
    setup: "設定が必要",
  },

  claude: {
    description:
      "Claude Code を通じてご自身の Claude アカウントを使うため、Anvil に Anthropic の API キーは不要です。チャットパネルと「Claude に聞く」ボタンで使われます。",
    install:
      "このコンピューターに Claude Code をインストールし、ターミナルで <code>claude</code> を一度実行してサインインしてください。Anvil の再起動は不要です。",
    get: "Claude Code を入手",
    version: "バージョン",
    account: "アカウント",
    accountValue: "ご自身の Claude サインイン",
    billing: "課金",
    billingValue: "Claude のアカウント経由",
  },

  providers: {
    title: "API プロバイダー",
    description: "他の AI サービスのモデルでタスクを実行します。ご自身の API キー、またはこのコンピューターの Ollama を使います。",
    none: "まだ追加されていません。OpenAI、Gemini、Grok、DeepSeek、OpenRouter、ローカルの Ollama を追加すると、Claude Code と併用したり、代わりに使ったりできます。",
    addKey: "API キーを追加",
    connect: "接続",
    add: "プロバイダーを追加",
    menuLabel: "タスクの実行に使う",
  },

  provider: {
    openrouter: {
      description: "1 つのキーで主要な研究機関の数百のモデルを利用できます。",
      billing: "実行ごとに OpenRouter のアカウントに課金",
    },
    openai: {
      description: "GPT モデル。OpenAI の API キーを使います。",
      billing: "実行ごとに OpenAI API のアカウントに課金",
    },
    anthropic: {
      description: "API キーで使う Claude モデル。Claude Code を使わない方向けです。",
      billing: "実行ごとに Anthropic API のアカウントに課金",
    },
    gemini: {
      description: "Gemini モデル。Google AI Studio のキーを使います。",
      billing: "実行ごとに Google AI のアカウントに課金（無料枠あり）",
    },
    xai: {
      description: "Grok モデル。xAI の API キーを使います。",
      billing: "実行ごとに xAI のアカウントに課金",
    },
    deepseek: {
      description: "DeepSeek モデル。DeepSeek の API キーを使います。",
      billing: "実行ごとに DeepSeek のアカウントに課金",
    },
    mistral: {
      description: "Mistral モデル。Mistral の API キーを使います。",
      billing: "実行ごとに Mistral のアカウントに課金",
    },
    ollama: {
      description: "ご自身のコンピューターで動くモデル。無料・プライベート・キー不要です。ツール呼び出しに対応したモデルを選んでください。",
      billing: "無料：ご自身のハードウェアで動作",
    },
  },

  apiKeys: {
    title: "API キー",
    description:
      "追加した AI サービスのキーです。このコンピューターの .env ファイル（git の管理対象外）に保存され、二度と表示されません。",
    notLocal: "API キーは、Anvil が動作しているコンピューター（localhost）で Anvil を開いているときだけ表示・変更できます。",
    noneTitle: "API キーはまだありません",
    noneDescription: "Claude Code にキーは不要です。他の AI サービスを使うには、追加してここにキーを貼り付けてください。",
    keyFromEnv: "環境変数で設定されたキー",
    keySaved: "キー保存済み",
    noKey: "API キーなし",
    keyLabel: "API キー",
    replacePlaceholder: "•••••••• 新しいキーを貼り付けて置き換え",
    replace: "キーを置き換え",
    save: "キーを保存",
    fromEnv:
      "キーは環境変数 {env} から読み込まれており、設定より優先されます。変更や削除は Anvil を起動している場所で行ってください。",
    savedAs:
      "{file} に {env} として保存されました。{name} に送られる以外、このコンピューターの外に出ることはありません。<link>{name} でキーを作成</link>。",
    test: "キーをテスト",
    remove: "キーを削除",
    defaultModel: "既定のモデル",
    saveModel: "モデルを保存",
    modelFromEnv: "環境変数 {env} で設定されています。",
    modelHint:
      "タスクの実行時に別のモデルを選ばない限り、このモデルが使われます。空欄の場合は {model} を使います。モデルはツール呼び出しに対応している必要があります。",
    removeTitle: "{name} の API キーを削除しますか？",
    removeDescription:
      "Anvil は .env ファイルからキーを削除し、新しいキーを追加するまで {name} を表示しなくなります。キー自体は {name} で引き続き有効です。不要な場合は {name} で無効化してください。",
  },

  keyInfo: {
    models: { one: "{count} 個のモデルが利用可能", other: "{count} 個のモデルが利用可能" },
    used: "{amount} 使用済み",
    limit: "上限 {amount}",
    noLimit: "利用上限なし",
    freeTier: "無料枠",
  },

  selfHosted: {
    connected: "接続済み",
    notConnected: "未接続",
    serverAddress: "サーバーのアドレス",
    model: "モデル",
    installed: {
      one: "{count} 個のモデルがインストールされています。llama3.1、qwen3、mistral-nemo など、ツール呼び出しに対応したモデルを選んでください。",
      other:
        "{count} 個のモデルがインストールされています。llama3.1、qwen3、mistral-nemo など、ツール呼び出しに対応したモデルを選んでください。",
    },
    noModels: "モデルがまだありません。Ollama をインストールし、ターミナルで <code>ollama pull llama3.1</code> を実行してください。",
    connect: "接続",
    test: "接続をテスト",
    disconnect: "切断",
    get: "{name} を入手",
  },

  models: {
    ollamaUnreachable: "モデル一覧を取得するために Ollama に接続できませんでした。動作していますか？モデル名は直接入力できます。",
    listFailed: "{name} のモデル一覧を読み込めませんでした。モデル ID は直接入力できます。",
  },

  check: {
    invalid: "{name} はこの API キーを受け付けませんでした。",
    ollamaUnreachable: "{url} の Ollama に接続できませんでした。動作していますか？「ollama serve」で起動してください。",
    unreachable: "キーを確認するために {name} に接続できませんでした。",
    status: "確認中に {name} が {status} を返しました。",
  },

  messages: {
    keyFromEnvChange: "キーは環境変数 {env} から読み込まれています。そちらで変更してください。",
    keyFromEnvRemove: "キーは環境変数 {env} から読み込まれています。そちらで削除してください。",
    pasteKey: "まず {name} の API キーを貼り付けてください。",
    badKey: "API キーではないようです。{name} からもう一度コピーしてください。",
    notSaved: "{message} 何も保存されていません。",
    keySavedAccepted: "キーを保存しました。{name} に受け付けられました。",
    keySavedUnchecked: "キーを保存しましたが、確認できませんでした：{message}",
    keyRemoved: ".env ファイルからキーを削除しました。",
    modelFromEnvChange: "モデルは環境変数 {env} から読み込まれています。そちらで変更してください。",
    modelFromEnvRemove: "モデルは環境変数 {env} から読み込まれています。そちらで削除してください。",
    badModel: "モデル ID ではありません。モデル一覧からコピーしてください。",
    modelSet: "既定のモデルを {model} にしました。",
    modelReset: "既定のモデルを {model} に戻しました。",
    notSetUp: "{name} はまだ設定されていません。",
    keyAccepted: "{name} はキーを受け付けました。",
    answered: "{name} が応答しました。",
    badAddress: "アドレスは http://localhost:11434/v1 のような形式にしてください。",
    pickModel: "使用する {name} のモデルを選んでください。",
    badModelName: "モデル名ではありません。一覧から選んでください。",
    connected: "接続しました。{name} は {model} を使います。",
    savedButUnreachable: "保存しましたが、{message}",
    disconnected: "{name} を切断しました。モデルは {name} にインストールされたままです。",
    compacted: "データベースを最適化しました：{size} を解放しました。",
    alreadyCompact: "データベースを最適化しました。すでに最適な状態でした。",
    chatsDeleted: { one: "{count} 件のチャットを削除しました。", other: "{count} 件のチャットを削除しました。" },
    archivedDeleted: {
      one: "アーカイブ済みの応募を {count} 件削除しました。",
      other: "アーカイブ済みの応募を {count} 件削除しました。",
    },
    importDiscarded: "保留中のインポートを破棄しました。",
    noImport: "保留中のインポートはありませんでした。",
    typeDelete: "確認のため DELETE と入力してください。",
    busyDelete: "すべて削除する前に、Claude の作業が終わるまでお待ちください。",
  },

  storage: {
    title: "ストレージ",
    description:
      "Anvil が把握しているすべての情報は、このマシン上の 1 つの SQLite ファイルにあります。バックアップや整理、不要なデータの削除ができます。",
  },

  database: {
    title: "データベース",
    storedRemotely: "Anvil が動作しているコンピューターに保存されています。",
    profile: "プロフィール",
    profileSet: "設定済み",
    profileNotYet: "未設定",
    applications: "応募",
    archivedApplications: "アーカイブ済みの応募",
    tailoredResumes: "求人別の履歴書",
    skillNotes: "スキルのメモ",
    chats: "チャット",
    chatsValue: { one: "{chats}（{count} 件のメッセージ）", other: "{chats}（{count} 件のメッセージ）" },
    download: "バックアップをダウンロード",
    compact: "データベースを最適化",
    note: "バックアップは 1 つの <code>.sqlite</code> ファイルです。復元するには、Anvil を停止して <path>data/anvil.sqlite</path> と置き換えてください。最適化すると、保留中の変更{wal}がファイルにまとめられ、削除したデータが残した領域が解放されます。",
  },

  cleanup: {
    title: "クリーンアップ",
    description: "データをまとめて削除します。元に戻せないため、迷う場合は先にバックアップをダウンロードしてください。",
    chatsTitle: "チャット履歴",
    chatCount: { one: "Claude Code とのチャット {count} 件", other: "Claude Code とのチャット {count} 件" },
    messageCount: { one: "メッセージ {count} 件", other: "メッセージ {count} 件" },
    chatsDescription: "{chats}、{messages}。",
    chatsButton: "チャットを削除",
    chatsConfirmTitle: "すべてのチャットを削除しますか？",
    chatsConfirm:
      "Anvil 内の Claude Code とのすべての会話（履歴書について、各応募についての会話）が削除されます。履歴書と応募は変わりません。",
    archivedTitle: "アーカイブ済みの応募",
    archivedDescription: "アーカイブ済み {count} 件（求人の詳細、求人別の履歴書、チャットを含む）。",
    archivedButton: "アーカイブ済みを削除",
    archivedConfirmTitle: {
      one: "アーカイブ済みの応募 {count} 件を削除しますか？",
      other: "アーカイブ済みの応募 {count} 件を削除しますか？",
    },
    archivedConfirm:
      "求人別の履歴書やチャットとともに完全に削除され、ダッシュボードのカレンダーからも消えます。進行中の応募は残ります。",
    importTitle: "保留中の履歴書インポート",
    importPending: "アップロードされた履歴書のうち、まだプロフィールに変換されていないテキストです。",
    importNone: "保留中のものはありません。",
    importButton: "インポートを破棄",
    importConfirmTitle: "保留中のインポートを破棄しますか？",
    importConfirm: "アップロードした履歴書から読み取ったテキストが削除されます。プロフィールは変わりません。",
  },

  browser: {
    title: "このブラウザー",
    unavailable: "このブラウザーでは Anvil が設定を保存できないため、既定値を使います。",
    remembers: "記憶している内容：{list}。",
    nothing: "既定値以外に保存されている設定はありません。",
    themeLight: "ライトテーマ",
    themeDark: "ダークテーマ",
    agent: "エージェントに {name}",
    model: "{name} のモデル {model}",
    hiddenConfirmations: { one: "非表示の確認 {count} 件", other: "非表示の確認 {count} 件" },
    skippedInstall: "Claude Code のインストールをスキップ",
    reset: "設定をリセット",
    note: "テーマ、エージェントとモデルの選択、「今後表示しない」にしたダイアログ、エージェントのオン／オフは、データベースではなくこのブラウザーに保存されます。リセットしてもデータには影響しません。",
    done: "このブラウザーの設定をリセットしました。",
  },

  deleteAll: {
    title: "すべてのデータを削除",
    description: "すべてのプロフィールと、それぞれの履歴書、スキル、応募、求人別の履歴書、チャット。Anvil はインストール直後の状態に戻ります。",
    button: "すべて削除",
    confirmTitle: "すべてのデータを削除しますか？",
    confirm:
      "最初のプロフィール以外はすべて削除され、最初のプロフィールも空になります（履歴書、スキルのメモ、すべての応募とその求人別の履歴書、すべてのチャット）。元に戻せません。必要になる可能性がある場合は、先に各プロフィールのバックアップをダウンロードしてください。API キーとブラウザーの設定は残ります。",
    typeToConfirm: "確認のため <b>DELETE</b> と入力してください",
  },
}
