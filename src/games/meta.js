export const ARCADE_GAMES = [
  {
    id: 'matchMadness',
    title: 'Безумная пара',
    titleZh: '疯狂配对',
    subtitle: '60 секунд',
    subtitleZh: '60 秒',
    icon: 'Sparkles',
    accent: 'from-fuchsia-500 via-purple-500 to-violet-600',
    description:
      'Найди все пары за 60 секунд: иероглиф и перевод. Ошибка отнимает 2 секунды, серия верных пар даёт множитель очков.',
    descriptionZh: '60 秒内找出所有配对：汉字与翻译。答错扣 2 秒，连对提升倍率。',
    chineseNote: 'Гонка на время: тренирует мгновенное узнавание 词↔术语, как в Duolingo.',
    noteZh: '限时竞速，训练单词与术语的瞬间识别，类似 Duolingo。',
    skills: ['скорость', 'пары', 'комбо'],
    skillsZh: ['速度', '配对', '连击'],
    kind: 'arcade',
  },
  {
    id: 'catcher',
    title: 'Перехватчик',
    titleZh: '接词器',
    subtitle: 'Лови перевод',
    subtitleZh: '接住翻译',
    icon: 'Gamepad2',
    accent: 'from-cyan-500 via-sky-500 to-blue-700',
    description:
      'Сверху падают русские переводы. Двигай платформу и поймай правильный перевод иероглифа.',
    descriptionZh: '俄语翻译从上掉落。移动平台接住正确译文。',
    chineseNote: 'Моторная реакция + лексика: движение платформы удерживает внимание.',
    noteZh: '动作反应加词汇，平台移动保持专注。',
    skills: ['реакция', 'лексика', '3 жизни'],
    skillsZh: ['反应', '词汇', '三条命'],
    kind: 'arcade',
  },
  {
    id: 'asteroid',
    title: 'Космический перехватчик',
    titleZh: '太空拦截',
    subtitle: 'Сбей астероид',
    subtitleZh: '击落陨石',
    icon: 'Orbit',
    accent: 'from-violet-600 via-indigo-700 to-slate-900',
    description:
      'Астероид с иероглифом падает на базу. Нажми правильный перевод — лазер уничтожит цель. Кнопки всё время меняются местами!',
    descriptionZh: '带汉字的陨石落下。按下正确译文发射激光。按钮不断换位！',
    chineseNote: 'Эффект напёрстков: нужно и знать перевод, и уследить за кнопкой.',
    noteZh: '按钮换位：既要懂翻译，又要盯住按钮。',
    skills: ['тапы', 'внимание', '3 жизни'],
    skillsZh: ['点击', '注意力', '三条命'],
    kind: 'arcade',
  },
  {
    id: 'runner',
    title: 'Бегущий студент',
    titleZh: '奔跑学生',
    subtitle: 'Прыгай и собирай',
    subtitleZh: '跳跃收集',
    icon: 'Footprints',
    accent: 'from-emerald-500 via-teal-500 to-cyan-700',
    description:
      'Бесконечный забег: прыгай через барьеры с иероглифами и собирай те, что совпадают с заданием.',
    descriptionZh: '无尽奔跑：跳过障碍，收集与任务相符的汉字。',
    chineseNote: 'Один тап — одно решение: тренирует быструю проверку перевода.',
    noteZh: '一次点击一个判断，训练快速核对翻译。',
    skills: ['прыжок', 'скорость', '3 жизни'],
    skillsZh: ['跳跃', '速度', '三条命'],
    kind: 'arcade',
  },
  {
    id: 'ninja',
    title: 'Слово-ниндзя',
    titleZh: '词语忍者',
    subtitle: 'Режь перевод',
    subtitleZh: '切中译文',
    icon: 'Sword',
    accent: 'from-indigo-500 via-violet-600 to-purple-700',
    description:
      'Сферы с переводами летят вверх. Разрубай свайпом ту, что совпадает с русским словом. В конце каждого уровня — босс-баг!',
    descriptionZh: '译球不断飞起，滑动切开与俄语单词相符的球。每关末尾还有病毒 Boss！',
    chineseNote: 'Жест + лексика: быстрые срезы тренируют мгновенное узнавание перевода.',
    noteZh: '手势加词汇：快速切词训练瞬间识别译文。',
    skills: ['свайпы', 'лексика', 'босс'],
    skillsZh: ['滑动', '词汇', 'Boss'],
    kind: 'arcade',
  },
  {
    id: 'race',
    title: 'Нитро-рейс',
    titleZh: '氮气竞速',
    subtitle: 'Гонка до финиша',
    subtitleZh: '竞速到终点',
    icon: 'Rocket',
    accent: 'from-sky-500 via-blue-600 to-indigo-700',
    description:
      'Космическая гонка по трём полосам: въезжай в ворота с верным переводом, жми нитро и обгоняй ботов до финиша.',
    descriptionZh: '三车道太空竞速：驶入正确译文的闸门，开启氮气，在终点前超越对手。',
    chineseNote: 'Скорость + лексика: узнавание перевода происходит под давлением времени.',
    noteZh: '速度加词汇：在时间压力下识别译文。',
    skills: ['полосы', 'реакция', 'обгоны'],
    skillsZh: ['车道', '反应', '超车'],
    kind: 'arcade',
  },
  {
    id: 'surfer',
    title: 'Слово-экспресс',
    titleZh: '词语快车',
    subtitle: 'Беги по рельсам',
    subtitleZh: '沿轨道奔跑',
    icon: 'TrainFront',
    accent: 'from-amber-500 via-rose-600 to-indigo-700',
    description:
      'Псевдо-3D забег по рельсам: собирай плитки с верным переводом, перепрыгивай барьеры и объезжай составы. Направление выбираешь ты.',
    descriptionZh:
      '伪3D铁路跑酷：收集正确译文方块，跳过高台并绕开列车。翻译方向由你选择。',
    chineseNote:
      'Скорость + лексика: решение о переводе принимаете на бегу, под давлением времени.',
    noteZh: '速度加词汇：在奔跑中快速判断译文，在时间压力下训练识别。',
    skills: ['полосы', 'прыжки', 'лексика'],
    skillsZh: ['车道', '跳跃', '词汇'],
    kind: 'arcade',
  },
];

export const GAMES = [
  {
    id: 'case',
    title: 'Падежный коммит',
    titleZh: '格位提交',
    subtitle: 'Вставь окончание',
    subtitleZh: '选择词尾',
    icon: 'GitCommit',
    accent: 'from-indigo-500 to-blue-600',
    description:
      'Собери правильную падежную форму в IT-предложении: «Разработчик закрыл баг_».',
    descriptionZh: '在 IT 句子中选择正确的格位形式：「Разработчик закрыл баг_」。',
    chineseNote:
      'В китайском нет падежей — слово не меняется. Игра тренирует русские окончания.',
    noteZh: '汉语没有格变化，词语形式不变。本游戏训练俄语词尾。',
    skills: ['6 падежей', 'окончания', 'предлоги'],
    skillsZh: ['6 个格', '词尾', '前置词'],
  },
  {
    id: 'stress',
    title: 'Тон vs Ударение',
    titleZh: '声调 vs 重音',
    subtitle: 'Найди ударный слог',
    subtitleZh: '找重读音节',
    icon: 'AudioLines',
    accent: 'from-rose-500 to-orange-500',
    description:
      'Выберите правильное ударение: де́плой, депло́й или деплой. Можно послушать слово.',
    descriptionZh: '选择正确重音：де́плой、депло́й 或 деплой。可以听发音。',
    chineseNote:
      'Тоны в китайском — аналог русского ударения, но русское ударение подвижное.',
    noteZh: '汉语声调类似俄语重音，但俄语重音会移动。',
    skills: ['ударение', 'аудирование', 'слоги'],
    skillsZh: ['重音', '听力', '音节'],
  },
  {
    id: 'hanzi',
    title: 'Иероглиф-ассоциация',
    titleZh: '汉字联想',
    subtitle: 'Соедини слово и 汉字',
    subtitleZh: '连接词语和汉字',
    icon: 'Languages',
    accent: 'from-emerald-500 to-teal-600',
    description:
      'Соедините русский IT-термин с китайским иероглифом и наоборот.',
    descriptionZh: '把俄语 IT 术语和汉字对应起来，双向练习。',
    chineseNote:
      'Родная письменность работает как мостик к русской профессиональной лексике.',
    noteZh: '用母语文字作为通往俄语专业词汇的桥梁。',
    skills: ['лексика', '汉字', 'пиньинь'],
    skillsZh: ['词汇', '汉字', '拼音'],
  },
  {
    id: 'aspect',
    title: 'Вид глагола: результат или процесс',
    titleZh: '动词体：结果还是过程',
    subtitle: 'Совершенный или несовершенный вид',
    subtitleZh: '完成体还是未完成体',
    icon: 'Timer',
    accent: 'from-violet-500 to-purple-600',
    description:
      'Определите, что перед вами: результат действия (совершенный вид) или процесс (несовершенный вид).',
    descriptionZh: '判断是动作结果（完成体）还是过程（未完成体）。',
    chineseNote:
      'В китайском вид передаётся частицами 了 и 着, а не формой глагола.',
    noteZh: '汉语用“了”和“着”表示体，而不是动词形式。',
    skills: ['совершенный вид', 'несовершенный вид', 'результат / процесс'],
    skillsZh: ['完成体', '未完成体', '结果 / 过程'],
  },
  {
    id: 'ortho',
    title: 'Орфо-ловушка',
    titleZh: '拼写陷阱',
    subtitle: 'Выбери правильное написание',
    subtitleZh: '选择正确拼写',
    icon: 'SpellCheck',
    accent: 'from-amber-500 to-yellow-500',
    description:
      'Найдите правильное написание среди ловушек: репозиторий / лепозиторий / репозыторий.',
    descriptionZh: '在陷阱中选出正确拼写：репозиторий / лепозиторий / репозыторий。',
    chineseNote:
      'В китайской фонетике нет различия [р]/[л], [ы]/[и] и мягких согласных.',
    noteZh: '汉语语音不区分 [р]/[л]、[ы]/[и] 和软辅音。',
    skills: ['орфография', 'р / л', 'ы / и'],
    skillsZh: ['拼写', 'р / л', 'ы / и'],
  },
  {
    id: 'sentence',
    title: 'Сборщик предложений',
    titleZh: '句子拼装',
    subtitle: 'Расставь слова по порядку',
    subtitleZh: '排列词序',
    icon: 'ListOrdered',
    accent: 'from-sky-500 to-cyan-600',
    description: 'Соберите русское IT-предложение из перемешанных слов.',
    descriptionZh: '用打乱的词组成俄语 IT 句子。',
    chineseNote:
      'В китайском строгий порядок SVO, в русском — свободный, но с оттенками смысла.',
    noteZh: '汉语语序严格（SVO），俄语语序较自由，但会影响语义重点。',
    skills: ['порядок слов', 'синтаксис', 'SVO'],
    skillsZh: ['词序', '句法', 'SVO'],
  },
  {
    id: 'numeral',
    title: 'Счётный код',
    titleZh: '数字代码',
    subtitle: 'Выбери форму числительного',
    subtitleZh: '选择数词形式',
    icon: 'Hash',
    accent: 'from-lime-500 to-green-600',
    description:
      '«3 (баг) ___» → бага, багов или багу? Выберите правильную форму после числа.',
    descriptionZh: '「3 (баг) ___」→ бага、багов 还是 багу？选择数字后的正确形式。',
    chineseNote:
      'В китайском после числа слово не меняется: 1 баг, 2 бага, 5 багов — это только по-русски.',
    noteZh: '汉语中数字后名词不变；1 баг、2 бага、5 багов 是俄语特有的变化。',
    skills: ['числительные', '1 / 2–4 / 5+', 'родительный падеж'],
    skillsZh: ['数词', '1 / 2–4 / 5+', '属格'],
  },
  {
    id: 'listening',
    title: 'Слушай и выбери',
    titleZh: '听音选择',
    subtitle: 'Аудирование',
    subtitleZh: '听力训练',
    icon: 'Headphones',
    accent: 'from-fuchsia-500 to-pink-600',
    description:
      'Прослушайте термин и выберите, как он пишется. Аудио преподавателя или синтез речи.',
    descriptionZh: '听术语发音，选择正确写法。可使用教师录音或语音合成。',
    chineseNote:
      'Сначала звук, потом слово: тренирует узнавание русской речи на слух.',
    noteZh: '先听声音再看词，训练俄语听辨能力。',
    skills: ['аудирование', 'лексика', 'ударение'],
    skillsZh: ['听力', '词汇', '重音'],
  },
  {
    id: 'pairs',
    title: 'Минимальные пары',
    titleZh: '最小对立对',
    subtitle: 'Что вы услышали?',
    subtitleZh: '你听到了哪个？',
    icon: 'ArrowLeftRight',
    accent: 'from-orange-500 to-red-500',
    description:
      'Послушайте слово и выберите правильный вариант: баг или бак, мыл или мил.',
    descriptionZh: '听发音并选择正确单词：баг 或 бак、мыл 或 мил。',
    chineseNote:
      'Тренирует звуки, которых нет в китайском: [р]/[л], [ы]/[и], твёрдые/мягкие.',
    noteZh: '训练汉语中没有的音：[р]/[л]、[ы]/[и]、硬辅音/软辅音。',
    skills: ['фонетика', 'р / л', 'ы / и'],
    skillsZh: ['语音', 'р / л', 'ы / и'],
  },
  {
    id: 'errorfind',
    title: 'Найди ошибку',
    titleZh: '找错误',
    subtitle: 'Выбери правильное предложение',
    subtitleZh: '选择正确句子',
    icon: 'FileWarning',
    accent: 'from-slate-500 to-gray-700',
    description:
      'Среди вариантов IT-предложения найдите грамматически правильный.',
    descriptionZh: '在几个 IT 句子中找出语法正确的一项。',
    chineseNote:
      'Редактирование текста — навык, который сразу нужен на работе и в переписке.',
    noteZh: '文本校对是工作和沟通中立刻会用到的技能。',
    skills: ['грамматика', 'падежи', 'порядок слов'],
    skillsZh: ['语法', '格', '词序'],
  },
  {
    id: 'sorting',
    title: 'Сортировка терминов',
    titleZh: '术语分类',
    subtitle: 'Drag & drop',
    subtitleZh: '拖拽分类',
    icon: 'Kanban',
    accent: 'from-blue-500 to-indigo-600',
    description:
      'Разложи термины по IT-сферам: базы данных, сети, код, безопасность. Перетаскивай карточки или выбирай тапом.',
    descriptionZh: '把术语分到正确的 IT 领域：数据库、网络、编程、安全。',
    chineseNote:
      'Категория = контекст: показывает, понимает ли студент смысл термина, а не только перевод.',
    noteZh: '分类体现语境理解，而不仅是翻译记忆。',
    skills: ['контекст', 'категории', 'drag & drop'],
    skillsZh: ['语境', '分类', '拖拽'],
  },
];


export const DIAGNOSTIC_META = {
  id: 'diagnostic',
  title: 'Диагностика',
  titleZh: '诊断测试',
  subtitle: '12 вопросов',
  subtitleZh: '12 道题',
  accent: 'from-cyan-500 to-blue-600',
  description:
    'Быстрый срез по всем темам: падежи, ударение, иероглифы, вид, орфография, числительные.',
  descriptionZh: '快速检测所有主题：格、重音、汉字、体、拼写、数词。',
  chineseNote: 'Результат настроит подбор вопросов в играх.',
  noteZh: '结果会自动调整游戏中的题目选择。',
};

export const ARCADE_BY_ID = Object.fromEntries(
  ARCADE_GAMES.map((game) => [game.id, game]),
);

export const GAME_BY_ID = Object.fromEntries(
  [...GAMES, ...ARCADE_GAMES].map((game) => [game.id, game]),
);

// Названия игр, удалённых из приложения. Нужны, чтобы старые результаты
// в отчётах преподавателя отображались читаемо, а не сырым id.
export const LEGACY_GAME_TITLES = {
  battle: 'Битва с багом',
  sprint: 'Спринт кометы',
  memory: 'Найди пару',
  falling: 'Падающие слова',
};

export function gameTitle(id) {
  return GAME_BY_ID[id]?.title || LEGACY_GAME_TITLES[id] || id;
}
