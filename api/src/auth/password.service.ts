import { randomBytes } from 'node:crypto';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import * as argon2 from 'argon2';

/** argon2id, OWASP 권장값 (메모리 19MiB). 무료 서버에서도 여러 명이 동시에 로그인할 수 있는 크기 */
const OPTIONS = { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export const hashPassword = (password: string) => argon2.hash(password, OPTIONS);

/** 비밀번호 해시 만들기·확인. 원문은 저장하지도 기록하지도 않는다 */
@Injectable()
export class PasswordService implements OnModuleInit {
  private dummyHash: string;

  async onModuleInit() {
    this.dummyHash = await hashPassword(randomBytes(32).toString('hex'));
  }

  hash(password: string) {
    return hashPassword(password);
  }

  /**
   * 맞으면 true. 해시가 없으면(없는 계정, 비밀번호 없는 계정) 더미 해시로 똑같이 계산하고 항상 false.
   * → 응답 시간으로 계정이 있는지 알아낼 수 없다.
   */
  async verify(hash: string | null | undefined, password: string): Promise<boolean> {
    const ok = await argon2.verify(hash || this.dummyHash, password).catch(() => false);
    return !!hash && ok;
  }
}
