import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export const PASSWORD_MIN = 10;
/** 너무 긴 비밀번호로 해시 계산을 오래 시키지 못하게 막는 한도 */
export const PASSWORD_MAX = 128;

/** 이메일은 앞뒤 공백을 빼고 소문자로 맞춰 저장·조회한다 (같은 사람이 두 계정이 되지 않게) */
export const normalizeEmail = (email: string) => email.trim().toLowerCase();
const NormalizeEmail = () =>
  Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? normalizeEmail(value) : value));

export class SignupDto {
  @NormalizeEmail()
  @IsEmail({}, { message: '이메일 형식이 올바르지 않아요.' })
  @MaxLength(254)
  email: string;

  @IsString()
  @MinLength(PASSWORD_MIN, { message: `비밀번호는 ${PASSWORD_MIN}자 이상이어야 해요.` })
  @MaxLength(PASSWORD_MAX, { message: `비밀번호는 ${PASSWORD_MAX}자까지예요.` })
  password: string;

  /** 화면에 보일 이름. 없으면 이메일 앞부분 */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(30)
  name?: string;
}

/** 로그인은 비밀번호 규칙을 알려 주지 않는다. 길이 한도만 본다 */
export class LoginDto {
  @NormalizeEmail()
  @IsString()
  @MinLength(1)
  @MaxLength(254)
  email: string;

  @IsString()
  @MinLength(1)
  @MaxLength(PASSWORD_MAX)
  password: string;
}
