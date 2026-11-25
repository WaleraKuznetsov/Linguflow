import { useEffect, useState } from 'react';
import {
  BookOpen,
  Brain,
  Database,
  Gamepad2,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';

const GAME_INFO = {
  ru: [
    { title: 'Падежный коммит', text: 'Окончания и падежи в IT-предложениях' },
    { title: 'Тон vs Ударение', text: 'Подвижное русское ударение' },
    { title: 'Иероглиф-ассоциация', text: 'Мост между 汉字 и русским термином' },
    { title: 'Вид глагола', text: 'Результат (了) или процесс (着)' },
    { title: 'Орфо-ловушка', text: '[р]/[л], [ы]/[и], мягкий знак' },
    { title: 'Сборщик предложений', text: 'Порядок слов и синтаксис' },
    { title: 'Счётный код', text: '1 баг / 2 бага / 5 багов' },
    { title: 'Слушай и выбери', text: 'Аудирование: звук → слово' },
    { title: 'Минимальные пары', text: 'Баг/бак, мыл/мил — слуховое различение' },
    { title: 'Найди ошибку', text: 'Редактирование IT-предложения' },
  ],
  zh: [
    { title: '格位提交', text: '在 IT 句子中练习词尾和格变化' },
    { title: '声调 vs 重音', text: '俄语移动重音' },
    { title: '汉字联想', text: '在汉字和俄语术语之间建立联系' },
    { title: '动词体', text: '结果（了）还是过程（着）' },
    { title: '拼写陷阱', text: '[р]/[л]、[ы]/[и]、软音符号' },
    { title: '句子拼装', text: '语序和句法' },
    { title: '数字代码', text: '1 баг / 2 бага / 5 багов' },
    { title: '听音选择', text: '听力：声音 → 单词' },
    { title: '最小对立对', text: 'баг/бак、мыл/мил——听辨训练' },
    { title: '找错误', text: '校对 IT 句子' },
  ],
};

const COPY = {
  ru: {
    subtitle:
      'Веб-приложение для игровой адаптации китайских студентов IT-направления к русской профессиональной терминологии на основе словарей преподавателя.',
    ideaTitle: 'Идея проекта',
    idea: [
      'Китайские студенты IT-направлений хорошо знают английскую терминологию, но сталкиваются с русскими падежами, видом глагола, подвижным ударением и непривычной фонетикой. Простое заучивание карточек не решает эту проблему.',
      'LinguFlow превращает словарь преподавателя в набор коротких игровых тренажёров. Каждая игра изолирует одну трудность русской системы и показывает её через призму китайского языка: падежи, тоны и ударение, иероглифы, частицы 了/着, порядок SVO, счётные формы, аудирование и редактирование текста.',
      'Диагностика определяет слабые темы, а адаптивный движок чаще показывает слова и категории, в которых студент ошибается. Преподаватель видит тепловую карту ошибок и назначает задания группам.',
    ],
    gamesTitle: 'Десять мини-игр',
    teacherTitle: 'Сценарий преподавателя',
    teacher: [
      'Создаёт словарь в приложении или загружает CSV/Excel.',
      'Обязательна только колонка «Русский термин». Иероглиф, пиньинь, род, ударение, падежи и вид подставляются автоматически и проверяются в превью.',
      'Публикует словарь и назначает конкретные игры группе. Студенты проходят задания, а преподаватель видит результаты.',
    ],
    glossaryTitle: 'Что такое IT-глоссарий?',
    glossary:
      'Это локальный учебный словарь проекта, а не внешний переводчик. В нём {terms} терминов по темам «Основы IT», «Разработка и DevOps» и «Процессы и безопасность». Для каждого термина собраны иероглиф, часть речи, род, ударение и видовые пары глаголов. English-переводы хранятся отдельно — {english} пар. Если слова нет в глоссарии, автозаполнение использует морфологию, пиньинь и эвристику ударения, а термин получает статус «требует проверки». Это не официальный стандарт: преподаватель проверяет спорные термины.',
    glossarySource: 'Источник',
    techTitle: 'Техническая архитектура',
    tech: [
      'Локальный PostgreSQL вместо облачного Supabase: данные не покидают компьютер, приложение работает автономно.',
      'Автозаполнение: русско-китайский IT-глоссарий, pinyin-pro для пиньиня, russian-nouns-js для падежей и рода, встроенный словарь ударений.',
      'Карточки с интервальным повторением (SRS) сохранены как дополнительный режим, но основной акцент — на мини-играх.',
      'Интерфейс переключается между русским и китайским, а английский термин используется как дополнительный мост к русской лексике.',
    ],
    rolesTitle: 'Роли',
    student: 'Студент',
    studentDesc: 'Играет в мини-игры, повторяет карточки, следит за статистикой и достижениями.',
    teacherRole: 'Преподаватель',
    teacherDesc: 'Создаёт и публикует словари, импортирует CSV/Excel, назначает игры и смотрит результаты студентов.',
    whyTitle: 'Почему это работает',
    why:
      'Игры используют интерференцию родного языка: там, где китайский помогает (иероглифы, тоны), он становится мостиком; там, где мешает (отсутствие падежей и вида), — наглядно показывает разницу. Короткие раунды по 10 вопросов снижают тревожность и дают быструю обратную связь.',
  },
  zh: {
    subtitle:
      '帮助中国 IT 专业学生通过游戏和教师词典适应俄语专业术语的 Web 应用。',
    ideaTitle: '项目理念',
    idea: [
      '中国 IT 专业学生熟悉英语术语，但常被俄语的格变化、动词体、移动重音和陌生语音难住。单纯背卡片并不能解决这些问题。',
      'LinguFlow 把教师词典变成一组短小的游戏训练。每个游戏聚焦一个俄语难点，并通过汉语视角呈现：格、声调与重音、汉字、了/着、SVO 语序、数字形式、听力和文本校对。',
      '诊断测试找出薄弱主题，自适应引擎会更频繁地呈现学生容易出错的词和类别。教师可以看到错误热力图，并给班级布置作业。',
    ],
    gamesTitle: '十个迷你游戏',
    teacherTitle: '教师使用流程',
    teacher: [
      '在应用中创建词典，或上传 CSV/Excel。',
      '只有「俄语术语」列是必填的。汉字、拼音、性别、重音、格变化和动词体会自动填充，并在预览中检查。',
      '发布词典，为班级选择具体游戏。学生完成作业，教师查看结果。',
    ],
    glossaryTitle: '什么是 IT 词汇表？',
    glossary:
      '这是项目内置的教学词汇表，不是外部翻译器。包含 {terms} 个术语，主题为「IT 基础」「开发与 DevOps」「流程与安全」。每个术语包含汉字、词性、性别、重音和动词体对。英语释义单独保存，共 {english} 对。如果词表中没有该词，自动填充会使用词形变化、拼音和重音规则，并标记为「待检查」。这不是官方标准，争议术语需教师确认。',
    glossarySource: '来源',
    techTitle: '技术架构',
    tech: [
      '使用本地 PostgreSQL，而不是云端 Supabase：数据不离开电脑，应用可离线运行。',
      '自动填充：俄汉 IT 词汇表、pinyin-pro 生成拼音、russian-nouns-js 生成格变化和性别、内置重音词典。',
      '间隔重复卡片（SRS）作为额外模式保留，但重点是迷你游戏。',
      '界面可在俄语和中文之间切换，英语术语作为通往俄语词汇的额外桥梁。',
    ],
    rolesTitle: '角色',
    student: '学生',
    studentDesc: '玩迷你游戏、复习卡片、查看统计和成就。',
    teacherRole: '教师',
    teacherDesc: '创建和发布词典、导入 CSV/Excel、布置游戏并查看学生结果。',
    whyTitle: '为什么有效',
    why:
      '游戏利用母语的正迁移和负迁移：汉字和声调可以成为桥梁，而汉语没有的格和体则被直观对比。每轮 10 道题降低焦虑，并提供快速反馈。',
  },
};

export default function AboutView() {
  const { lang } = useLanguage();
  const copy = COPY[lang] || COPY.ru;
  const games = GAME_INFO[lang] || GAME_INFO.ru;
  const [glossary, setGlossary] = useState({ terms: 186, englishTerms: 186, source: 'server/data/it-glossary.json' });

  useEffect(() => {
    let mounted = true;
    api
      .get('/glossary/meta')
      .then((data) => {
        if (mounted && data) setGlossary(data);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-3xl mx-auto py-4">
      <div className="text-center mb-10">
        <div className="w-24 h-24 bg-primary rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-xl">
          <BookOpen className="text-primary-foreground w-12 h-12" strokeWidth={2} />
        </div>
        <h1 className="text-4xl font-black text-foreground mb-3 tracking-tight">LinguFlow</h1>
        <p className="text-muted-foreground leading-relaxed font-medium text-lg">
          {copy.subtitle}
        </p>
        <div className="flex flex-wrap justify-center gap-2 mt-5">
          <Badge variant="secondary" className="font-bold">React + Vite</Badge>
          <Badge variant="secondary" className="font-bold">Node.js + Express</Badge>
          <Badge variant="secondary" className="font-bold">PostgreSQL</Badge>
          <Badge variant="secondary" className="font-bold">
            {lang === 'zh' ? '10 个迷你游戏' : '10 мини-игр'}
          </Badge>
        </div>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary/10 text-primary rounded-xl flex items-center justify-center shrink-0">
                <Sparkles size={22} />
              </div>
              <CardTitle className="text-xl font-black">{copy.ideaTitle}</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 text-muted-foreground leading-relaxed">
            {copy.idea.map((text) => <p key={text}>{text}</p>)}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary/10 text-primary rounded-xl flex items-center justify-center shrink-0">
                <Gamepad2 size={22} />
              </div>
              <CardTitle className="text-xl font-black">{copy.gamesTitle}</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {games.map((game, index) => (
              <div key={game.title} className="rounded-xl border border-border bg-card p-3">
                <p className="text-sm font-black text-foreground">
                  {index + 1}. {game.title}
                </p>
                <p className="text-xs text-muted-foreground font-medium mt-0.5">
                  {game.text}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary/10 text-primary rounded-xl flex items-center justify-center shrink-0">
                <GraduationCap size={22} />
              </div>
              <CardTitle className="text-xl font-black">{copy.teacherTitle}</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-muted-foreground leading-relaxed">
            {copy.teacher.map((text, index) => (
              <div key={text} className="flex gap-3">
                <div className="w-7 h-7 bg-primary text-primary-foreground rounded-lg flex items-center justify-center shrink-0 text-sm font-black">
                  {index + 1}
                </div>
                <p>{text}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="border-primary/30 bg-primary/5">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary/10 text-primary rounded-xl flex items-center justify-center shrink-0">
                <BookOpen size={22} />
              </div>
              <CardTitle className="text-xl font-black">{copy.glossaryTitle}</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-muted-foreground leading-relaxed">
            <p>
              {copy.glossary
                .replace('{terms}', glossary.terms)
                .replace('{english}', glossary.englishTerms)}
            </p>
            <p className="text-xs font-bold text-primary">
              {copy.glossarySource}: <code>{glossary.source}</code>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary/10 text-primary rounded-xl flex items-center justify-center shrink-0">
                <Database size={22} />
              </div>
              <CardTitle className="text-xl font-black">{copy.techTitle}</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-muted-foreground leading-relaxed">
            {copy.tech.map((text) => (
              <p key={text} className="flex items-start gap-2">
                <ShieldCheck size={18} className="text-primary shrink-0 mt-0.5" />
                {text}
              </p>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary/10 text-primary rounded-xl flex items-center justify-center shrink-0">
                <Users size={22} />
              </div>
              <CardTitle className="text-xl font-black">{copy.rolesTitle}</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="rounded-xl border border-border p-4">
              <p className="font-black text-foreground mb-1">{copy.student}</p>
              <p className="text-muted-foreground font-medium">{copy.studentDesc}</p>
            </div>
            <div className="rounded-xl border border-border p-4">
              <p className="font-black text-foreground mb-1">{copy.teacherRole}</p>
              <p className="text-muted-foreground font-medium">{copy.teacherDesc}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary/10 text-primary rounded-xl flex items-center justify-center shrink-0">
                <Brain size={22} />
              </div>
              <CardTitle className="text-xl font-black">{copy.whyTitle}</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="text-muted-foreground leading-relaxed">
            <p>{copy.why}</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
