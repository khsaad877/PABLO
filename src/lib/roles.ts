import type { GameMode, RoleType, TeamType } from '../types/game.ts';

export interface RoleDefinition {
  id: RoleType;
  nameAr: string;
  nameEn: string;
  team: TeamType;
  teamLabelAr: string;
  /** Short, clear description always shown under the revealed role name during the round */
  shortInRoundDescription: string;
  /** Detailed explanation for the Home Page "دليل الأدوار والتعليمات" */
  fullGuideDescription: string;
  /** Bullet highlights shown in the rules guide */
  rulesBullets: string[];
  hasNightAction: boolean;
  accent: 'crimson' | 'burgundy' | 'emerald' | 'teal' | 'gold' | 'slate';
}

export interface ModeCopy {
  mode: GameMode;
  brandNameAr: string;
  brandSubEn: string;
  taglineAr: string;
  modeLabelAr: string;
  gangTeamNameAr: string;
  townTeamNameAr: string;
  neutralTeamNameAr: string;
  playerNounSingular: string;
  playerNounPlural: string;
  livingNounPlural: string;
  lobbyPlayersTitle: string;
  minPlayersSuffix: string;
  startGamePrefix: string;
  doubleBossToggleTitle: string;
  doubleBossToggleSubtitle: string;
  doctorToggleTitle: string;
  doctorToggleSubtitle: string;
  detectiveToggleTitle: string;
  detectiveToggleSubtitle: string;
  conArtistToggleTitle: string;
  conArtistToggleSubtitle: string;
  revealRoleToggleTitle: string;
  revealRoleToggleSubtitle: string;
  gangQuickSignals: string[];
  townWinTitle: string;
  townWinReason: string;
  gangWinTitle: string;
  gangWinReason: string;
  detectiveGangLabel: string;
  detectiveInnocentLabel: string;
  doctorSavedHeadline: string;
  doctorSavedAnnouncement: string;
  silencedByLabel: string;
  promotedBannerText: string;
  nightDecoyTitle: string;
  nightDecoyCitizenHint: string;
}

export const ROLE_ORDER: RoleType[] = [
  'pablo',
  'right_hand',
  'doctor',
  'detective',
  'con_artist',
  'citizen',
];

export const CLASSIC_ROLE_DEFINITIONS: Record<RoleType, RoleDefinition> = {
  pablo: {
    id: 'pablo',
    nameAr: 'بابلو',
    nameEn: 'PABLO',
    team: 'gang',
    teamLabelAr: 'عصابة بابلو',
    shortInRoundDescription:
      'زعيم العصابة: تستيقظ ليلاً لاختيار لاعب لتصفيته. في وضع "اثنين بابلو" تتعاون مع شريكك عبر قناة العصابة للاتفاق على الهدف.',
    fullGuideDescription:
      'زعيم العصابة والعقل المدبر. يستيقظ كل ليلة ليختار ضحية من أهل المدينة لتصفيتها. عند تفعيل وضع «اثنين بابلو»، يحصل لاعبان على دور بابلو ويتشاركان قناة العصابة للتنسيق الليلي، وإذا أُقصي أحدهما يواصل الآخر قيادة العصابة.',
    rulesBullets: [
      'يختار ضحية واحدة كل ليلة لتصفيتها.',
      'يعرف هوية أعضاء العصابة (بابلو الآخر والذراع اليمين).',
      'في وضع «اثنين بابلو»: يتعاون الزعيمان على هدف واحد كل ليلة.',
    ],
    hasNightAction: true,
    accent: 'crimson',
  },
  right_hand: {
    id: 'right_hand',
    nameAr: 'الذراع اليمين',
    nameEn: 'RIGHT HAND',
    team: 'gang',
    teamLabelAr: 'عصابة بابلو',
    shortInRoundDescription:
      'ذراع بابلو اليمنى: تختار ليلاً لاعباً لإسكاته (إغلاق المايك والشات) طوال النقاش الصباحي. لا يمكنك إسكات نفس اللاعب ليلتين متتاليتين، وإذا أُقصي كل بابلو تترقى أنت لتصبح بابلو!',
    fullGuideDescription:
      'المساعد الأيمن لبابلو. يستيقظ ليلاً لفرض «الإسكات» على أحد اللاعبين بحيث يُغلق عليه المايك والشات طوال وقت الحوار في النهار (مع بقاء حقه في التصويت). وإذا تم إقصاء جميع من يحملون دور بابلو، يترقى الذراع اليمين تلقائياً إلى بابلو ويرث قدرة التصفية.',
    rulesBullets: [
      'يُسكت لاعباً واحداً في الحوار الصباحي (يُمنع من الكلام والكتابة).',
      'ممنوع إسكات نفس اللاعب ليلتين متتاليتين.',
      'إذا اختار بابلو نفس هدف الإسكات وتُوفي الهدف، يضيع الإسكات (إلا إن أنقذته الطبيبة).',
      'يترقى تلقائياً لدور «بابلو» إذا خرج جميع البابلوز من اللعبة.',
    ],
    hasNightAction: true,
    accent: 'burgundy',
  },
  doctor: {
    id: 'doctor',
    nameAr: 'الطبيبة',
    nameEn: 'THE DOCTOR',
    team: 'town',
    teamLabelAr: 'أهل المدينة',
    shortInRoundDescription:
      'حامية المدينة: تختارين ليلاً لاعباً لحمايته من تصفية عصابة بابلو. يمكنكِ حماية نفسكِ مرة واحدة فقط طوال اللعبة.',
    fullGuideDescription:
      'الطبيبة هي خط الدفاع الأول لأهل المدينة. تستيقظ كل ليلة لتختار لاعباً وتمنحه حماية من محاولة التصفية في تلك الليلة. إذا استهدف بابلو نفس اللاعب، ينجو الضحية وتعلن المدينة أن الطبيبة أنقذته.',
    rulesBullets: [
      'تحمي لاعباً واحداً كل ليلة من تصفية بابلو.',
      'تستطيع حماية نفسها مرة واحدة فقط طوال المباراة.',
      'دور اختياري يمكن للمضيف تفعيله أو تعطيله قبل البدء.',
    ],
    hasNightAction: true,
    accent: 'emerald',
  },
  detective: {
    id: 'detective',
    nameAr: 'المحقق',
    nameEn: 'THE DETECTIVE',
    team: 'town',
    teamLabelAr: 'أهل المدينة',
    shortInRoundDescription:
      'عين العدالة: تختار ليلاً لاعباً للتحقيق فيه وتعرف فوراً هل هو من «عصابة بابلو» أم «بريء».',
    fullGuideDescription:
      'المحقق يكشف الحقائق في الظلام. يستيقظ كل ليلة ليختار لاعباً واحداً ويفحص انتماءه، وتظهر له النتيجة فوراً: إما «من عصابة بابلو» (بابلو أو الذراع اليمين) أو «بريء».',
    rulesBullets: [
      'يحقق مع لاعب واحد كل ليلة ويحصل على النتيجة فوراً.',
      'يكشف ما إذا كان اللاعب من «عصابة بابلو» أم «بريء».',
      'دور اختياري يمكن للمضيف تفعيله أو تعطيله قبل البدء.',
    ],
    hasNightAction: true,
    accent: 'teal',
  },
  con_artist: {
    id: 'con_artist',
    nameAr: 'المحتال',
    nameEn: 'THE CON ARTIST',
    team: 'neutral',
    teamLabelAr: 'مستقل / متقلب',
    shortInRoundDescription:
      'صانع الفوضى: تستيقظ ليلاً وتختار إما تبديل دورك مع لاعب آخر، أو تبديل الأدوار سراً بين لاعبين آخرين دون إعلامهما.',
    fullGuideDescription:
      'ورقة الفوضى في المدينة! يستيقظ المحتال ليلاً ويختار أحد خيارين: (أ) تبديل دوره مع لاعب آخر فيأخذ المحتال دور الضحية وتتحول الضحية سراً إلى محتال، أو (ب) تبديل الأدوار بين لاعبين آخرين سراً دون إشعارهما. تُطبّق التبديلات مع نهاية الليل بصمت تام.',
    rulesBullets: [
      'خيار (أ): يبدّل دوره مع لاعب آخر (ينتقل للعب بدور الضحية فوراً في الجولة التالية).',
      'خيار (ب): يبدّل الأدوار بين لاعبين آخرين سراً دون إعلامهما.',
      'لا يُعلن أبداً عن حدوث تبديل في الصباح؛ يكتشف اللاعبون التغيير من بطاقتهم السرية.',
    ],
    hasNightAction: true,
    accent: 'gold',
  },
  citizen: {
    id: 'citizen',
    nameAr: 'المواطن',
    nameEn: 'CITIZEN',
    team: 'town',
    teamLabelAr: 'أهل المدينة',
    shortInRoundDescription:
      'ابن المدينة: لا تملك قدرة ليلية، قوتك في الملاحظة وكشف التناقضات خلال الحوار الصباحي والتصويت لإقصاء عصابة بابلو.',
    fullGuideDescription:
      'المواطن هو قلب المدينة وصوتها الحاسم. ينام بسلام ليلاً، لكن دوره حاسم في الصباح عبر تحليل كلام اللاعبين، ربط أدلة المحقق والطبيبة، والتصويت بذكاء لإخراج أفراد العصابة.',
    rulesBullets: [
      'لا يملك قدرة ليلية (يرى شاشة انتظار الليل كغيره).',
      'يشارك في الحوار الصباحي والتصويت لإقصاء المشتبه بهم.',
      'يفوز مع أهل المدينة عند إقصاء جميع أفراد عصابة بابلو.',
    ],
    hasNightAction: false,
    accent: 'slate',
  },
};

export const GIRLS_ROLE_DEFINITIONS: Record<RoleType, RoleDefinition> = {
  pablo: {
    id: 'pablo',
    nameAr: 'هالكوتي',
    nameEn: 'HALKOTI',
    team: 'gang',
    teamLabelAr: 'عصابة هالكوتي',
    shortInRoundDescription:
      'الزعيمة: تختارين لاعبة واحدة لتصفيتها في الليل. في وضع «اثنين هالكوتي» تتعاونين مع شريكتك عبر قناة العصابة للاتفاق على الهدف.',
    fullGuideDescription:
      'زعيمة العصابة والعقل المدبر في قسم البنات! تستيقظ كل ليلة لتختار لاعبة واحدة لتصفيتها. ومع تفعيل خيار «اثنين هالكوتي»، تحصل لاعبتان على دور هالكوتي وتتعاونان عبر قناة العصابة السرية، وإذا خرجت إحداهما تكمل الأخرى المهمة.',
    rulesBullets: [
      'تختار لاعبة واحدة كل ليلة لتصفيتها.',
      'تعرف هوية زميلاتها في عصابة هالكوتي (هالكوتي الأخرى وغندورة).',
      'يدعم خيار «اثنين هالكوتي» للتنسيق والتعاون الليلي.',
    ],
    hasNightAction: true,
    accent: 'crimson',
  },
  right_hand: {
    id: 'right_hand',
    nameAr: 'غندورة',
    nameEn: 'GHANDOURA',
    team: 'gang',
    teamLabelAr: 'عصابة هالكوتي',
    shortInRoundDescription:
      'تختارين لاعبة واحدة لإسكاتها طول النهار القادم (إغلاق المايك والشات). ممنوع تسكتين نفس اللاعبة مرتين ورا بعض، وتترقين وتصيرين هالكوتي لو طلعت الزعيمة!',
    fullGuideDescription:
      'مساعدة هالكوتي المقرّبة! تستيقظ كل ليلة لتختار لاعبة واحدة لإسكاتها طوال الحوار النهاري (يُغلق عليها المايك والشات مع بقاء حقها في التصويت). ممنوع إسكات نفس اللاعبة ليلتين متتاليتين، ولو خرجت كل «هالكوتي» تترقى غندورة وتصير هالكوتي الجديدة.',
    rulesBullets: [
      'تُسكت لاعبة واحدة طول النهار القادم (ممنوع تتكلم أو تكتب).',
      'ممنوع تسكت نفس اللاعبة مرتين ورا بعض.',
      'لو استهدفت هالكوتي نفس اللاعبة وتمت تصفيتها، يضيع الإسكات (إلا لو أنقذتها المداوية).',
      'تترقى وتصير «هالكوتي» لو طلعت الزعيمة من اللعبة.',
    ],
    hasNightAction: true,
    accent: 'burgundy',
  },
  doctor: {
    id: 'doctor',
    nameAr: 'المداوية',
    nameEn: 'THE HEALER',
    team: 'town',
    teamLabelAr: 'المواطنات',
    shortInRoundDescription:
      'تحمين لاعبة واحدة في الليل من التصفية. تقدرين تحمين نفسك مرة واحدة فقط طوال اللعبة.',
    fullGuideDescription:
      'حامية المواطنات! تستيقظ المداوية كل ليلة لتختار لاعبة واحدة وتحميها من تصفية عصابة هالكوتي. لو استهدفت هالكوتي نفس اللاعبة، تنجو الضحية ويُعلن في الصباح أن المداوية أنقذتها.',
    rulesBullets: [
      'تحمي لاعبة واحدة كل ليلة من تصفية عصابة هالكوتي.',
      'تقدر تحمي نفسها مرة واحدة فقط طوال الجولة كاملة.',
      'دور اختياري يمكن تفعيله أو تعطيله في إعدادات اللوبي.',
    ],
    hasNightAction: true,
    accent: 'emerald',
  },
  detective: {
    id: 'detective',
    nameAr: 'الكشّافة',
    nameEn: 'THE SCOUT',
    team: 'town',
    teamLabelAr: 'المواطنات',
    shortInRoundDescription:
      'تفحصين لاعبة واحدة في الليل وتكتشفين فوراً هل هي من «عصابة هالكوتي» أم «بريئة».',
    fullGuideDescription:
      'عين الحقيقة في المدينة! تستيقظ الكشّافة كل ليلة لتفحص لاعبة واحدة وتظهر لها النتيجة فوراً: هل هي من «عصابة هالكوتي» (هالكوتي أو غندورة) أم «بريئة».',
    rulesBullets: [
      'تفحص لاعبة واحدة كل ليلة وتحصل على النتيجة فوراً.',
      'تكشف إن كانت اللاعبة من «عصابة هالكوتي» أم «بريئة».',
      'دور اختياري يمكن تفعيله أو تعطيله قبل البدء.',
    ],
    hasNightAction: true,
    accent: 'teal',
  },
  con_artist: {
    id: 'con_artist',
    nameAr: 'الكيّادة',
    nameEn: 'THE SCHEMER',
    team: 'neutral',
    teamLabelAr: 'مستقلة / متقلبة',
    shortInRoundDescription:
      'تبدلين ورقتك مع أي لاعبة أخرى، أو تبدلين الأوراق بين لاعبتين بالخفاء دون إعلامهما.',
    fullGuideDescription:
      'صانعة المفاجآت والخطط! تستيقظ الكيّادة ليلاً وتختار أحد خيارين: (أ) تبديل ورقتها مع أي لاعبة أخرى فتأخذ دورها وتصير الضحية سراً هي الكيّادة، أو (ب) تبديل الأوراق بين لاعبتين بالخفاء دون إشعارهما. يُطبّق التبديل بنهاية الليل بصمت تام.',
    rulesBullets: [
      'خيار (أ): تبدّل ورقتها بأي لاعبة أخرى وتأخذ دورها فوراً.',
      'خيار (ب): تبدّل الأوراق بين لاعبتين بالخفاء دون علمهما.',
      'لا يُعلن أبداً عن التبديل في الصباح؛ تُكتشف الورقة الجديدة من البطاقة السرية.',
    ],
    hasNightAction: true,
    accent: 'gold',
  },
  citizen: {
    id: 'citizen',
    nameAr: 'مواطنة',
    nameEn: 'CITIZEN',
    team: 'town',
    teamLabelAr: 'المواطنات',
    shortInRoundDescription:
      'تشاركين في الحوار والتصويت بالنهار لكشف عصابة هالكوتي وإقصائهن بذكاء.',
    fullGuideDescription:
      'قوة المواطنات في الذكاء والانتباه! تنام المواطنة بهدوء في الليل، وتشارك بقوة في الحوار الصباحي والتصويت لربط الأدلة وكشف هالكوتي وغندورة.',
    rulesBullets: [
      'لا تملك قدرة ليلية (ترى شاشة انتظار الليل مثل البقية).',
      'تشارك في الحوار الصباحي والتصويت لكشف عصابة هالكوتي.',
      'تفوز مع المواطنات عند إقصاء جميع أفراد عصابة هالكوتي.',
    ],
    hasNightAction: false,
    accent: 'slate',
  },
};

export const MODE_COPY: Record<GameMode, ModeCopy> = {
  classic: {
    mode: 'classic',
    brandNameAr: 'بابلو',
    brandSubEn: 'PABLO',
    taglineAr: 'الليل للعصابة… والصباح للدهاء. لعبة استنتاج اجتماعي مباشرة بالصوت والفيديو.',
    modeLabelAr: 'الوضع الكلاسيكي',
    gangTeamNameAr: 'عصابة بابلو',
    townTeamNameAr: 'أهل المدينة',
    neutralTeamNameAr: 'مستقل / متقلب',
    playerNounSingular: 'لاعب',
    playerNounPlural: 'لاعبين',
    livingNounPlural: 'أحياء',
    lobbyPlayersTitle: 'اللاعبون في اللوبي',
    minPlayersSuffix: 'لاعبين',
    startGamePrefix: 'بدء لعبة بابلو',
    doubleBossToggleTitle: 'اثنين بابلو (Double Pablo)',
    doubleBossToggleSubtitle: 'زعيمان للعصابة (موصى به لـ 7+ لاعبين)',
    doctorToggleTitle: 'الطبيبة (Doctor)',
    doctorToggleSubtitle: 'تحمي لاعباً ليلاً (ونفسها مرة واحدة)',
    detectiveToggleTitle: 'المحقق (Detective)',
    detectiveToggleSubtitle: 'يكشف إن كان اللاعب من العصابة أو بريء',
    conArtistToggleTitle: 'المحتال (Con Artist)',
    conArtistToggleSubtitle: 'يبدّل دوره أو أدوار لاعبين سراً ليلاً',
    revealRoleToggleTitle: 'كشف دور اللاعب المُقصى',
    revealRoleToggleSubtitle: 'إظهار دور اللاعب المقصي بعد التصويت أو التصفية الليلية',
    gangQuickSignals: [
      'نستهدف هذا اللاعب الليلة',
      'موافق على اختيارك ✓',
      'خلّنا نغير الهدف!',
      'الذراع اليمين يسكت غيره',
    ],
    townWinTitle: 'فوز أهل المدينة!',
    townWinReason: 'تم إقصاء جميع أفراد عصابة بابلو! المدينة عادت آمنة لأهلها.',
    gangWinTitle: 'فوز عصابة بابلو!',
    gangWinReason: 'سيطرت عصابة بابلو على المدينة بالتفوق العددي!',
    detectiveGangLabel: 'من عصابة بابلو!',
    detectiveInnocentLabel: 'بريء',
    doctorSavedHeadline: 'الطبيبة أنقذت الضحية الليلة! لم يُقتل أحد.',
    doctorSavedAnnouncement: '🩺 أشرق الصباح: الطبيبة أنقذت الضحية الليلة! لم يُقتل أحد.',
    silencedByLabel: 'الذراع اليمين',
    promotedBannerText: 'تمت ترقيتك من الذراع اليمين إلى بابلو الجديد! ورثت قدرة التصفية الليلية.',
    nightDecoyTitle: 'المدينة نائمة... انتظر حتى الصباح',
    nightDecoyCitizenHint: 'أبقِ عينيك على الشاشة بهدوء حتى لا يشك أحد بدورك. ستشرق الشمس قريباً.',
  },
  girls: {
    mode: 'girls',
    brandNameAr: 'هالكوتي',
    brandSubEn: 'GIRLS MODE • PABLO',
    taglineAr: 'قسم البنات — الليل لعصابة هالكوتي… والصباح لذكاء المواطنات بالصوت والفيديو!',
    modeLabelAr: 'قسم البنات',
    gangTeamNameAr: 'عصابة هالكوتي',
    townTeamNameAr: 'المواطنات',
    neutralTeamNameAr: 'مستقلة / متقلبة',
    playerNounSingular: 'لاعبة',
    playerNounPlural: 'لاعبات',
    livingNounPlural: 'أحياء',
    lobbyPlayersTitle: 'اللاعبات في اللوبي',
    minPlayersSuffix: 'لاعبات',
    startGamePrefix: 'بدء جولة هالكوتي',
    doubleBossToggleTitle: 'تفعيل اثنين هالكوتي',
    doubleBossToggleSubtitle: 'زعيمتان للعصابة (موصى به لـ 7+ لاعبات)',
    doctorToggleTitle: 'تفعيل المداوية',
    doctorToggleSubtitle: 'تحمي لاعبة واحدة ليلاً (ونفسها مرة واحدة)',
    detectiveToggleTitle: 'تفعيل الكشّافة',
    detectiveToggleSubtitle: 'تفحص لاعبة وتكشف إن كانت من عصابة هالكوتي أم بريئة',
    conArtistToggleTitle: 'تفعيل الكيّادة',
    conArtistToggleSubtitle: 'تبدّل ورقتها أو أوراق لاعبتين بالخفاء ليلاً',
    revealRoleToggleTitle: 'كشف دور اللاعبة المُقصاة',
    revealRoleToggleSubtitle: 'إظهار دور اللاعبة المُقصاة بعد التصويت أو التصفية الليلية',
    gangQuickSignals: [
      'نستهدف هذه اللاعبة الليلة',
      'موافقة على اختيارك ✓',
      'خلّينا نغير الهدف!',
      'غندورة تسكت غيرها',
    ],
    townWinTitle: 'فازت المواطنات!',
    townWinReason: 'تم إقصاء جميع أفراد عصابة هالكوتي! المدينة آمنة للمواطنات.',
    gangWinTitle: 'فازت عصابة هالكوتي!',
    gangWinReason: 'سيطرت عصابة هالكوتي على المدينة بالتفوق العددي!',
    detectiveGangLabel: 'من عصابة هالكوتي!',
    detectiveInnocentLabel: 'بريئة',
    doctorSavedHeadline: 'المداوية أنقذت الضحية الليلة! لم تُصفَّ أي لاعبة.',
    doctorSavedAnnouncement: '🩺 أشرق الصباح: المداوية أنقذت الضحية الليلة! لم تُصفَّ أي لاعبة.',
    silencedByLabel: 'غندورة',
    promotedBannerText: 'تمت ترقيتك من غندورة إلى هالكوتي الجديدة! ورثتِ قدرة التصفية الليلية.',
    nightDecoyTitle: 'المدينة نائمة... انتظري حتى الصباح',
    nightDecoyCitizenHint: 'أبقي عينيك على الشاشة بهدوء حتى لا تشك أي لاعبة بدورك. سيشرق الصباح قريباً.',
  },
};

// Backward-compatible default export for classic mode
export const ROLE_DEFINITIONS = CLASSIC_ROLE_DEFINITIONS;

export function normalizeGameMode(mode?: GameMode | null): GameMode {
  return mode === 'girls' ? 'girls' : 'classic';
}

export function getRoleDefinitions(mode?: GameMode | null): Record<RoleType, RoleDefinition> {
  return normalizeGameMode(mode) === 'girls' ? GIRLS_ROLE_DEFINITIONS : CLASSIC_ROLE_DEFINITIONS;
}

export function getRoleDefinition(role: RoleType, mode?: GameMode | null): RoleDefinition {
  return getRoleDefinitions(mode)[role];
}

export function getModeCopy(mode?: GameMode | null): ModeCopy {
  return MODE_COPY[normalizeGameMode(mode)];
}

export function getRoleTeam(role: RoleType): TeamType {
  return CLASSIC_ROLE_DEFINITIONS[role].team;
}

export function isGangRole(role: RoleType | null | undefined): boolean {
  return role === 'pablo' || role === 'right_hand';
}

export function getTeamLabelAr(team: TeamType | null, mode?: GameMode | null): string {
  const copy = getModeCopy(mode);
  if (team === 'gang') return copy.gangTeamNameAr;
  if (team === 'town') return copy.townTeamNameAr;
  if (team === 'neutral') return copy.neutralTeamNameAr;
  return 'غير محدد';
}
