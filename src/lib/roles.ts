import type { RoleType, TeamType } from '../types/game.ts';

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

export const ROLE_ORDER: RoleType[] = [
  'pablo',
  'right_hand',
  'doctor',
  'detective',
  'con_artist',
  'citizen',
];

export const ROLE_DEFINITIONS: Record<RoleType, RoleDefinition> = {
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

export function getRoleTeam(role: RoleType): TeamType {
  return ROLE_DEFINITIONS[role].team;
}

export function isGangRole(role: RoleType | null | undefined): boolean {
  return role === 'pablo' || role === 'right_hand';
}

export function getTeamLabelAr(team: TeamType | null): string {
  if (team === 'gang') return 'عصابة بابلو';
  if (team === 'town') return 'أهل المدينة';
  if (team === 'neutral') return 'مستقل / متقلب';
  return 'غير محدد';
}
