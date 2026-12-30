import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import type { ScreenshotRawRow } from '@household-ledger/shared';
import type { ImageType } from './read-screenshot.dto.js';

/** 캡처를 읽어 줄 목록으로 돌려주는 것. 테스트에서는 가짜로 바꿔 끼운다 */
export interface ScreenshotReader {
  read(
    images: { mediaType: ImageType; data: string }[],
    labels: { cards: string[]; categories: string[] },
    /** YYYY-MM-DD. "오늘"·"어제" 머리글을 계산할 기준 */
    today: string,
  ): Promise<ScreenshotRawRow[]>;
}
export const SCREENSHOT_READER = Symbol('SCREENSHOT_READER');

/** AI가 읽지 못했을 때. message는 화면에 그대로 보여 준다 */
export class ReaderError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export const AI_MODEL = 'claude-opus-5-6';

/** 내 목록 이름만 고를 수 있게 한다 (없으면 null) */
const pick = (names: string[]) =>
  names.length ? z.enum(names as [string, ...string[]]).nullable() : z.null();

export function rowSchema(labels: { cards: string[]; categories: string[] }) {
  return z.object({
    rows: z.array(
      z.object({
        month: z.number().int().describe('결제 월 (1~12)'),
        day: z.number().int().describe('결제 일 (1~31)'),
        place: z.string().describe('사용처(가맹점) 이름, 화면에 적힌 그대로'),
        amount: z.number().int().describe('결제 금액(원), 쉼표·"원" 없이 양수'),
        cardText: z.string().describe('줄에 적힌 카드·결제수단 이름 그대로. 없으면 빈 문자열'),
        card: pick(labels.cards).describe('cardText에 해당하는 내 카드. 확실하지 않으면 null'),
        category: pick(labels.categories).describe('사용처로 보아 가장 알맞은 내 카테고리. 애매하면 null'),
      }),
    ),
  });
}

const SYSTEM = `당신은 한국 가계부 앱의 입력 도우미입니다. 사용자가 올린 토스 등 금융 앱의 "○월에 쓴 돈" 같은 결제 내역 화면 캡처에서 결제 한 건씩을 읽어 줄 목록으로 만듭니다.

규칙:
- 화면에 보이는 결제만 적습니다. 추측해서 만들지 않습니다.
- 날짜는 줄 위의 날짜 머리글(예: "12월 27일 토요일", "오늘", "어제")을 따릅니다. "오늘"/"어제"는 요청에 적힌 오늘 날짜로 계산합니다.
- 취소·환불된 결제, 입금, 내 계좌 간 이체, 합계·요약 줄은 빼세요.
- 금액은 결제 금액(원)만 숫자로. 할부 표시가 있어도 결제한 전체 금액을 적습니다.
- 캡처 위아래에 잘려서 사용처나 금액이 다 보이지 않는 줄은 빼세요.
- 여러 장의 캡처가 같은 결제를 겹쳐 보여 주면 한 번만 적습니다.
- card는 주어진 카드 목록에서만 고르고, category는 주어진 카테고리 목록에서만 고릅니다. 모르면 null.`;

/** Claude로 캡처 읽기. API 키는 서버 환경변수(ANTHROPIC_API_KEY)에서만 읽는다 */
export class AnthropicScreenshotReader implements ScreenshotReader {
  private readonly client: Anthropic;

  constructor(apiKey: string) {
    this.client = new Anthropic({ apiKey, maxRetries: 2, timeout: 120_000 });
  }

  async read(
    images: { mediaType: ImageType; data: string }[],
    labels: { cards: string[]; categories: string[] },
    today: string,
  ) {
    const schema = rowSchema(labels);
    const content: Anthropic.Beta.BetaContentBlockParam[] = [
      ...images.map(
        (img): Anthropic.Beta.BetaImageBlockParam => ({
          type: 'image',
          source: { type: 'base64', media_type: img.mediaType, data: img.data },
        }),
      ),
      {
        type: 'text',
        text: [
          `오늘 날짜: ${today}`,
          `내 카드 목록: ${labels.cards.join(', ') || '(없음)'}`,
          `내 카테고리 목록: ${labels.categories.join(', ') || '(없음)'}`,
          `캡처 ${images.length}장에서 결제 내역을 읽어 주세요.`,
        ].join('\n'),
      },
    ];

    // 스키마를 지키지 못한 응답(schema_enforcement_failed)은 버리고 한 번 더 시도한다
    for (let attempt = 0; attempt < 2; attempt++) {
      let res;
      try {
        res = await this.client.beta.messages.parse({
          model: AI_MODEL,
          max_tokens: 16000,
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
          system: SYSTEM,
          messages: [{ role: 'user', content }],
          output_config: { effort: 'medium', format: betaZodOutputFormat(schema) },
        });
      } catch (e) {
        if (e instanceof Anthropic.APIError) {
          if (e.status === 401)
            throw new ReaderError(
              'AI 키가 올바르지 않아요. api/.env의 ANTHROPIC_API_KEY를 확인해 주세요.',
              503,
            );
          if (e.status === 429) throw new ReaderError('AI 요청이 많아요. 잠시 뒤 다시 시도해 주세요.', 429);
          if (e.status === 400)
            throw new ReaderError('캡처를 읽을 수 없어요. 이미지가 너무 크거나 형식이 맞지 않아요.', 422);
          throw new ReaderError('AI 서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.', 502);
        }
        if (e instanceof SyntaxError && attempt === 0) continue;
        throw e;
      }
      if (res.stop_reason === 'schema_enforcement_failed' && attempt === 0) continue;
      if (res.stop_reason === 'refusal') throw new ReaderError('이 캡처는 읽을 수 없어요.', 422);
      if (res.stop_reason === 'max_tokens')
        throw new ReaderError('내역이 너무 많아요. 캡처를 나눠서 올려 주세요.', 422);
      if (res.stop_reason !== 'end_turn' || !res.parsed_output) break;
      return res.parsed_output.rows;
    }
    throw new ReaderError('캡처에서 내역을 읽지 못했어요. 다시 시도해 주세요.', 502);
  }
}
