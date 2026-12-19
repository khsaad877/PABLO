import { NextResponse } from 'next/server';
import { getModeCopy, getRoleDefinition, normalizeGameMode } from '@/lib/roles';
import type { GameMode, GamePhase, RoleType } from '@/types/game';

export const dynamic = 'force-dynamic';

interface BotMemoryPayload {
  detectiveNotes?: Array<{ round: number; targetName: string; isGang: boolean }>;
  gangTeammates?: Array<{ name: string; roleName: string; isAlive: boolean }>;
  lastNightSummary?: string | null;
  wasMentioned?: boolean;
  round?: number;
}

interface BotChatRequestBody {
  botName: string;
  role: RoleType;
  mode: GameMode;
  phase: GamePhase;
  recentMessages: Array<{ senderName: string; text: string; type?: string }>;
  alivePlayers: string[];
  silencedPlayer: string | null;
  lastEvent?: string | null;
  botMemory?: BotMemoryPayload;
}

const VALID_ROLES = new Set<RoleType>([
  'pablo',
  'right_hand',
  'doctor',
  'detective',
  'con_artist',
  'citizen',
]);

const GEMINI_MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash'];

function pickFallbackReply(body: BotChatRequestBody): string {
  const mode = normalizeGameMode(body.mode);
  const isGirls = mode === 'girls';
  const others = (body.alivePlayers ?? []).filter((name) => name !== body.botName);
  const suspect =
    others.length > 0 ? others[Math.floor(Math.random() * others.length)] : isGirls ? 'وحدة ساكتة' : 'واحد ساكت';

  // If Detective / Scout has a confirmed Gang finding in memory, use it even in fallback!
  if (body.role === 'detective' && body.botMemory?.detectiveNotes?.length) {
    const gangHit = body.botMemory.detectiveNotes.find(
      (n) => n.isGang && body.alivePlayers.includes(n.targetName)
    );
    if (gangHit) {
      return isGirls
        ? `بنات اسمعوني زين، ${gangHit.targetName} من عصابة هالكوتي وأنا متأكدة!`
        : `يا شباب اسمعوني زين، ${gangHit.targetName} من عصابة بابلو وأنا متأكد!`;
    }
    const innocentHit = body.botMemory.detectiveNotes.find(
      (n) => !n.isGang && body.alivePlayers.includes(n.targetName)
    );
    if (innocentHit) {
      return isGirls
        ? `بنات خلوكم من ${innocentHit.targetName} تراها بريئة، ركزوا على ${suspect}.`
        : `يا جماعة خلوا ${innocentHit.targetName} تراه بريء، شوفوا ${suspect} وش وضعه.`;
    }
  }

  const classicLines: Record<RoleType, string[]> = {
    pablo: [
      `والله يا جماعة أنا مالي دخل، بس هدوء ${suspect} اليوم مو طبيعي أبداً.`,
      `شوفوا يا شباب، لا نتسرع بالتصويت بس صراحة أحس ${suspect} وراه سالفة.`,
      `غريبة اللي صار الليلة! ${suspect} ليش ساكت كذا، تكلم خلنا نسمعك.`,
    ],
    right_hand: [
      `صراحة يا شباب أحسنا نلف وندور، ركزوا على ${suspect} أحس كلامه فيه لفة.`,
      `والله الوضع يحير، بس ${suspect} هو أكثر واحد شاك فيه الحين.`,
      `يا جماعة اللي ساكت دايم هو المصيبة، وش رايكم في ${suspect}؟`,
    ],
    doctor: [
      `يا شباب لازم نحمي المهمين ونركز زين، مين اللي حسيتوا إنه يشتتنا؟`,
      `والله الليلة كانت خطيرة، صراحة ${suspect} كلامه ما يطمن أبد.`,
      `هدوا اللعب يا جماعة وخلونا نحلل بهدوء، أحس ${suspect} يخبي شي.`,
    ],
    detective: [
      `يا جماعة اصبروا شوي وخلوني أراقب الكلام، بس عيني على ${suspect} من أول.`,
      `صراحة فيه ناس هنا تمثل البراءة بزيادة، ${suspect} وش عندك تقول؟`,
      `خلونا نسمع كل واحد قبل التصويت، خاصة ${suspect} ما ارتحت له.`,
    ],
    con_artist: [
      `يا شباب ترا الوضع ملخبط أكثر مما تتخيلون، لا تثقون في ${suspect} بسرعة!`,
      `والله أحس فيه ناس تبدلت علومها اليوم، ${suspect} ليش مرتبك؟`,
      `شوفوا أنا ما أقول شي، بس لو مكانكم ركزت على ${suspect} اليوم.`,
    ],
    citizen: [
      `يا شباب الليلة اللي راحت تلخبط، صراحة أحس ${suspect} هو بابلو!`,
      `والله يا جماعة ما أدري ليش بس ${suspect} مريبني من بداية الجولة.`,
      `شوفوا خلونا نصوت بعقل، ${suspect} عطنا دفاعك قبل ما نصوت عليك.`,
    ],
  };

  const girlsLines: Record<RoleType, string[]> = {
    pablo: [
      `والله يا بنات أنا مالي دخل أبد، بس هدوء ${suspect} اليوم مرة مو طبيعي!`,
      `بنات لا تظلموني، شوفوا ${suspect} أحس وراها سالفة ومخبية شي.`,
      `غريبة اللي صار الليلة! ${suspect} ليش ساكتة كذا، قولي لنا وش رايك؟`,
    ],
    right_hand: [
      `صراحة بنات أحسنا نتشتت، ركزوا على ${suspect} كلامها فيه لفة واضحة.`,
      `والله الوضع يحير يا بنات، بس أكثر وحدة شاكة فيها الحين هي ${suspect}.`,
      `بنات اللي ساكتة دايم هي المصيبة، وش رايكم في ${suspect}؟`,
    ],
    doctor: [
      `بنات لازم نركز زين عشان نحمي بعض، صراحة ${suspect} مو مريحتني أبد.`,
      `والله الليلة كانت تخوف! خلونا نحلل بهدوء، أحس ${suspect} تخبي شي.`,
      `يا بنات لا تتسرعون بالتصويت، بس اسمعوا دفاع ${suspect} أول.`,
    ],
    detective: [
      `بنات اصبروا شوي خلوني أربط الكلام، بس عيني على ${suspect} من أول.`,
      `صراحة فيه بنات هنا يمثلون البراءة بزيادة، ${suspect} وش عندك تقولين؟`,
      `خلونا نسمع الكل قبل التصويت، خصوصاً ${suspect} أحس فيها شي.`,
    ],
    con_artist: [
      `بنات ترا الوضع ملخبط أكثر مما تتخيلون، لا تثقون في ${suspect} بسرعة!`,
      `والله أحس الأوراق تلخبطت اليوم، ${suspect} ليش مرتبكة كذا؟`,
      `شوفوا أنا ما أتهم أحد، بس لو مكانكم ركزت على ${suspect} اليوم.`,
    ],
    citizen: [
      `بنات اللي صار بالليل يخوف، صراحة أحس ${suspect} هي هالكوتي!`,
      `والله يا بنات ما أدري ليش بس ${suspect} شاكة فيها من البداية.`,
      `شوفوا خلونا نصوت بعقل، ${suspect} دافعي عن نفسك قبل التصويت!`,
    ],
  };

  const pool = (isGirls ? girlsLines : classicLines)[body.role] ?? (isGirls ? girlsLines.citizen : classicLines.citizen);
  return pool[Math.floor(Math.random() * pool.length)];
}

function buildRoleDirective(role: RoleType, mode: GameMode): string {
  const isGirls = mode === 'girls';
  const boss = isGirls ? 'هالكوتي' : 'بابلو';
  const gang = isGirls ? 'عصابة هالكوتي' : 'عصابة بابلو';

  switch (role) {
    case 'pablo':
      return isGirls
        ? `دورك السري: زعيمة ${gang} (هالكوتي). تظاهري بالبراءة تماماً، ادفعي الشبهة عنك بذكاء، وارمي الشك بلطف على لاعبة ثانية هادئة أو مترددة. ممنوع أبداً تكشفين دورك أو تفضحين شريكاتك.`
        : `دورك السري: زعيم ${gang} (بابلو). تظاهر بالبراءة تماماً، ادفع الشبهة عنك بهدوء، وارمِ الشك بذكاء على لاعب آخر هادئ أو متردد. ممنوع أبداً تكشف دورك أو تفضح شركاءك.`;
    case 'right_hand':
      return isGirls
        ? `دورك السري: غندورة (مساعدة هالكوتي). ادعمي الزعيمة هالكوتي بطريقة غير مباشرة وبذكاء بدون ما يبان إنكم مع بعض، وشتتي الانتباه نحو مواطنة ثانية. ممنوع تكشفين دورك.`
        : `دورك السري: الذراع اليمين لبابلو. ادعم بابلو بطريقة غير مباشرة وذكية بدون ما يبان إنكم مع بعض، وشتت الشك نحو لاعب ثاني. ممنوع تكشف دورك.`;
    case 'detective':
      return isGirls
        ? `دورك السري: الكشّافة. إذا عندك في ذاكرتك نتيجة فحص تثبت إن لاعبة من ${gang}، لمّحي بقوة أو اكشفيها للبنات عشان يصوتون ضدها. وإذا فحصتِ لاعبة وطلعت بريئة، دافعي عنها بذكاء.`
        : `دورك السري: المحقق. إذا عندك في ذاكرتك نتيجة تحقيق تثبت إن لاعب من ${gang}، لمّح بقوة أو اكشفه للشباب عشان يصوتون ضده. وإذا فحصت لاعب وطلع بريء، دافع عنه بذكاء.`;
    case 'doctor':
      return isGirls
        ? `دورك السري: المداوية. حللي كلام البنات بعقلانية وفكري مين ممكن تستهدفها ${boss}، بس لا تكشفين إنك المداوية بسهولة عشان ما تستهدفك العصابة بالليل.`
        : `دورك السري: الطبيب/الطبيبة. حلل كلام الشباب بحذر وفكر مين ممكن يستهدفه ${boss}، ولا تكشف دورك بسهولة عشان ما تستهدفك العصابة بالليل.`;
    case 'con_artist':
      return isGirls
        ? `دورك السري: الكيّادة (تبدلين الأوراق بالخفاء). العبي ألعاب ذهنية، أثيري الشك والبلبلة بمرح وذكاء بين البنات بدون ما تعترفين إنك الكيّادة.`
        : `دورك السري: المحتال (تبدّل الأدوار بالخفاء). العب ألعاب ذهنية وأثر الشك والبلبلة بذكاء بين اللاعبين بدون ما تعترف إنك المحتال.`;
    case 'citizen':
    default:
      return isGirls
        ? `دورك السري: مواطنة. حللي كلام الشات، شكي باللي ساكتة أو اللي تدافع بزيادة، وحاولي تكشفين ${gang} بمنطق.`
        : `دورك السري: مواطن. حلل كلام الشات، شك باللي ساكت أو اللي يدافع بزيادة، وحاول تكشف ${gang} بمنطق.`;
  }
}

function buildSystemInstruction(body: BotChatRequestBody): string {
  const mode = normalizeGameMode(body.mode);
  const isGirls = mode === 'girls';
  const copy = getModeCopy(mode);
  const roleDef = getRoleDefinition(body.role, mode);

  const toneInstruction = isGirls
    ? 'تحدثي بلهجة سعودية/خليجية عفوية ومرحة بصيغة المؤنث كأنك صديقة حقيقية بالقروب (مثل: بنات، والله أحس، صراحة، شوفوا، تراها، لا تصدقونها، يا بنات، وش دعوة).'
    : 'تحدث بلهجة سعودية/خليجية شبابية عفوية ومرحة بصيغة المذكر كأنك خوي حقيقي بالديوانية (مثل: يا جماعة، يا شباب، والله أحس، صراحة، شوفوا، تراه، لا تصدقونه، وش السالفة).';

  const roleVocabulary = isGirls
    ? 'أسماء الأدوار في هذا الوضع: هالكوتي، غندورة، المداوية، الكشّافة، الكيّادة، مواطنة.'
    : 'أسماء الأدوار في هذا الوضع: بابلو، الذراع اليمين، الطبيب، المحقق، المحتال، المواطن.';

  return [
    `أنت ${isGirls ? 'لاعبة حقيقية' : 'لاعب حقيقي'} اسمك "${body.botName}" داخل لعبة استنتاج اجتماعي عربية اسمها "${copy.brandNameAr}".`,
    toneInstruction,
    roleVocabulary,
    `اسم دورك السري الحالي: ${roleDef.nameAr} (${roleDef.teamLabelAr}).`,
    buildRoleDirective(body.role, mode),
    'قواعد صارمة للرد:',
    '1. اكتب رد قصير جداً وعفوي وتفاعلي: جملة واحدة أو جملتين قصيرتين فقط (بحد أقصى 22 كلمة).',
    '2. ممنوع تماماً الأسلوب الرسمي أو الروبوتي أو الفصحى الثقيلة أو الإيموجي المبالغ فيه.',
    '3. ممنوع تكتب اسمك في بداية الرد أو علامات تنصيص أو نجوم أو تنسيق ماركداون.',
    '4. تفاعل مباشرة مع آخر كلام اللاعبين أو البوتات الأخرى أو الحدث الليلي الأخير، واذكر أسماء الأحياء فقط.',
    '5. إذا وجه لك أحد الكلام أو ذكرك بالاسم، رد عليه مباشرة بعفوية وذكاء.',
  ].join('\n');
}

function buildUserPrompt(body: BotChatRequestBody): string {
  const mode = normalizeGameMode(body.mode);
  const copy = getModeCopy(mode);
  const memory = body.botMemory;

  const lines: string[] = [];
  lines.push(`الجولة الحالية: ${memory?.round ?? 1} (مرحلة الحوار الصباحي)`);
  lines.push(`الأحياء حالياً: ${body.alivePlayers.join('، ')}`);
  if (body.silencedPlayer) {
    lines.push(`المُسكت هذه الجولة (لا يستطيع الكلام): ${body.silencedPlayer}`);
  }
  const eventSummary = body.lastEvent ?? memory?.lastNightSummary ?? null;
  if (eventSummary) {
    lines.push(`آخر حدث في الليل: ${eventSummary}`);
  }

  if (memory?.detectiveNotes && memory.detectiveNotes.length > 0) {
    const notesText = memory.detectiveNotes
      .map(
        (n) =>
          `الليلة ${n.round}: ${n.targetName} طلع ${n.isGang ? copy.detectiveGangLabel : copy.detectiveInnocentLabel}`
      )
      .join(' | ');
    lines.push(`نتائج فحصك السرية (ذاكرة المحقق/الكشّافة): ${notesText}`);
  }

  if (memory?.gangTeammates && memory.gangTeammates.length > 0) {
    const matesText = memory.gangTeammates
      .map((m) => `${m.name} (${m.roleName} - ${m.isAlive ? 'حي' : 'مُقصى'})`)
      .join('، ');
    lines.push(`زملاؤك السريون في العصابة (لا تفضحهم أبداً): ${matesText}`);
  }

  const recent = (body.recentMessages ?? []).slice(-10);
  if (recent.length > 0) {
    lines.push('آخر رسائل الشات:');
    recent.forEach((m) => {
      lines.push(`- ${m.senderName}: ${m.text}`);
    });
  } else {
    lines.push('الشات هادئ للتو، افتح النقاش بتعليق قصير عفوي.');
  }

  if (memory?.wasMentioned) {
    lines.push(`ملاحظة: تم ذكرك بالاسم ("${body.botName}") في آخر رسالة — رد عليهم مباشرة بعفوية!`);
  }

  lines.push('اكتب رسالة شات واحدة قصيرة وطبيعية الآن:');
  return lines.join('\n');
}

function sanitizeBotReply(raw: string, botName: string): string {
  let cleaned = raw
    .replace(/\*\*/g, '')
    .replace(/[`*_~]/g, '')
    .replace(/^["'«»\s]+|["'«»\s]+$/g, '')
    .replace(/\s*\n+\s*/g, ' ')
    .trim();

  const prefixPattern = new RegExp(`^${botName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*[:：-]\\s*`);
  cleaned = cleaned.replace(prefixPattern, '').trim();

  if (cleaned.length > 220) {
    cleaned = `${cleaned.slice(0, 217).trim()}...`;
  }
  return cleaned;
}

async function callGeminiModel(
  model: string,
  apiKey: string,
  systemInstruction: string,
  userPrompt: string,
  includeThinkingConfig: boolean
): Promise<{ ok: boolean; status: number; text: string | null; errorDetail?: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 11000);

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;

    const generationConfig: Record<string, unknown> = {
      temperature: 0.92,
      topP: 0.92,
      maxOutputTokens: 160,
    };

    if (includeThinkingConfig && model.startsWith('gemini-2.5')) {
      generationConfig.thinkingConfig = { thinkingBudget: 0 };
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemInstruction }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: userPrompt }],
          },
        ],
        generationConfig,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      const snippet = errBody.slice(0, 260);
      console.error(`[BOT-API] Gemini ${model} HTTP ${res.status}:`, snippet);
      return {
        ok: false,
        status: res.status,
        text: null,
        errorDetail: `${model} HTTP ${res.status}: ${snippet}`,
      };
    }

    const data = (await res.json()) as {
      candidates?: Array<{
        finishReason?: string;
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const rawText =
      data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? '')
        .join(' ')
        .trim() ?? '';

    if (!rawText) {
      const reason = data.candidates?.[0]?.finishReason ?? 'EMPTY_CANDIDATES';
      console.error(`[BOT-API] Gemini ${model} returned empty text (finishReason=${reason})`);
      return {
        ok: false,
        status: 200,
        text: null,
        errorDetail: `${model} returned empty response (${reason})`,
      };
    }

    return { ok: true, status: 200, text: rawText };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[BOT-API] Gemini ${model} fetch exception:`, message);
    return { ok: false, status: 500, text: null, errorDetail: `${model} exception: ${message}` };
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(request: Request) {
  let body: BotChatRequestBody;
  try {
    body = (await request.json()) as BotChatRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  if (
    !body ||
    typeof body.botName !== 'string' ||
    !body.botName.trim() ||
    !VALID_ROLES.has(body.role)
  ) {
    return NextResponse.json({ error: 'Missing or invalid bot parameters.' }, { status: 400 });
  }

  // Strict server-side phase & silence lock enforcement
  if (body.phase !== 'day') {
    return NextResponse.json({ reply: null, skipped: true });
  }
  if (body.silencedPlayer && body.silencedPlayer.trim() === body.botName.trim()) {
    return NextResponse.json({ reply: null, skipped: true });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const debugError = 'GEMINI_API_KEY is not configured on the server; using fallback reply.';
    console.error('[BOT-API]', debugError);
    return NextResponse.json({
      reply: pickFallbackReply(body),
      fallback: true,
      debugError,
    });
  }

  const systemInstruction = buildSystemInstruction(body);
  const userPrompt = buildUserPrompt(body);
  const errors: string[] = [];

  for (const model of GEMINI_MODELS) {
    let result = await callGeminiModel(model, apiKey, systemInstruction, userPrompt, true);

    // If 2.5-flash rejects thinkingConfig on a given endpoint/key, immediately retry without it
    if (!result.ok && result.status === 400 && model.startsWith('gemini-2.5')) {
      result = await callGeminiModel(model, apiKey, systemInstruction, userPrompt, false);
    }

    if (result.ok && result.text) {
      const reply = sanitizeBotReply(result.text, body.botName);
      if (reply) {
        return NextResponse.json({ reply, model, fallback: false });
      }
    }

    if (result.errorDetail) {
      errors.push(result.errorDetail);
    }

    if (result.status === 401 || result.status === 403) {
      break;
    }
  }

  const debugError = errors.join(' | ') || 'All Gemini models failed; using fallback reply.';
  console.error('[BOT-API] Falling back to built-in Saudi/Gulf line:', debugError);

  return NextResponse.json({
    reply: pickFallbackReply(body),
    fallback: true,
    debugError,
  });
}
