import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService, type MeDto } from '../me/users.service.js';
import type { LoginDto, SignupDto } from './auth.dto.js';
import type { AuthUser } from './current-user.decorator.js';
import { PasswordService } from './password.service.js';

export interface AuthResult {
  accessToken: string;
  /** password_hash는 절대 넣지 않는다 (UsersService.getMe가 보여 줄 칸만 고른다) */
  user: MeDto;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly passwords: PasswordService,
    private readonly jwt: JwtService,
  ) {}

  async signup(dto: SignupDto): Promise<AuthResult> {
    const passwordHash = await this.passwords.hash(dto.password);
    const id = await this.users.create({
      email: dto.email,
      name: dto.name ?? dto.email.split('@')[0],
      passwordHash,
    });
    if (!id) throw new ConflictException('이미 가입된 이메일이에요.');
    return this.issue(id);
  }

  /** 실패 이유(없는 이메일, 비밀번호 없는 계정, 틀린 비밀번호)를 구분하지 않고 같은 오류로 답한다 */
  async login(dto: LoginDto): Promise<AuthResult> {
    const user = await this.users.findCredentials(dto.email);
    const ok = await this.passwords.verify(user?.passwordHash, dto.password);
    if (!user || !ok) throw new UnauthorizedException('이메일 또는 비밀번호가 올바르지 않아요.');
    return this.issue(user.id);
  }

  /** 토큰을 확인하고 지금도 있는 사용자를 돌려준다. 위조·만료·삭제된 계정이면 null */
  async authenticate(token: string): Promise<AuthUser | null> {
    let sub: unknown;
    try {
      sub = (await this.jwt.verifyAsync<{ sub?: unknown }>(token)).sub;
    } catch {
      return null;
    }
    return typeof sub === 'string' ? this.users.findAuthUser(sub) : null;
  }

  private async issue(userId: string): Promise<AuthResult> {
    // 토큰에는 사용자 id만 넣는다 (누구나 내용을 읽을 수 있으므로 이메일 등은 넣지 않음)
    return {
      accessToken: await this.jwt.signAsync({ sub: userId }),
      user: await this.users.getMe(userId),
    };
  }
}
