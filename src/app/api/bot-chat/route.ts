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

  // Remove accidental leading "Name: " prefix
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
  userPrompt: string
): Promise<{ ok: boolean; status: number; text: string | null }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;

    const generationConfig: Record<string, unknown> = {
      temperature: 0.92,
      topP: 0.92,
      maxOutputTokens: 120,
    };

    // Disable hidden thinking tokens on 2.5-flash so short Arabic chat stays blazing fast
    if (model.startsWith('gemini-2.5')) {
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
      return { ok: false, status: res.status, text: null };
    }

    const data = (await res.json()) as {
      candidates?: Array<{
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

    return { ok: true, status: 200, text: rawText || null };
  } catch {
    return { ok: false, status: 500, text: null };
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'GEMINI_API_KEY is not configured on the server.' },
      { status: 503 }
    );
  }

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

  const systemInstruction = buildSystemInstruction(body);
  const userPrompt = buildUserPrompt(body);

  for (const model of GEMINI_MODELS) {
    const result = await callGeminiModel(model, apiKey, systemInstruction, userPrompt);
    if (result.ok && result.text) {
      const reply = sanitizeBotReply(result.text, body.botName);
      if (reply) {
        return NextResponse.json({ reply, model });
      }
    }
    // If invalid key / auth error, don't retry other models
    if (result.status === 401 || result.status === 403) {
      return NextResponse.json(
        { error: 'Gemini API authentication failed.' },
        { status: 502 }
      );
    }
  }

  return NextResponse.json(
    { error: 'Failed to generate bot response from Gemini.' },
    { status: 502 }
  );
}
