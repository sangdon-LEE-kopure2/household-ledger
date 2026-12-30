import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export type ImageType = (typeof IMAGE_TYPES)[number];
/** 한 번에 올릴 수 있는 캡처 수 */
export const MAX_IMAGES = 5;
/** base64 글자 수 한도 (원본 약 4.5MB). 화면에서 줄여서 보내므로 보통 1MB 안쪽 */
export const MAX_IMAGE_BASE64 = 6_000_000;

export class ScreenshotImageDto {
  @IsIn(IMAGE_TYPES)
  mediaType!: ImageType;

  @IsString()
  @MaxLength(MAX_IMAGE_BASE64)
  @Matches(/^[A-Za-z0-9+/]+={0,2}$/, { message: '이미지 데이터가 올바르지 않아요.' })
  data!: string;
}

export class ReadScreenshotDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_IMAGES)
  @ValidateNested({ each: true })
  @Type(() => ScreenshotImageDto)
  images!: ScreenshotImageDto[];

  /**
   * 개발 모드(AUTH_MODE=dev) 전용: 화면이 아직 localStorage를 쓰는 동안 화면의 카드·카테고리 이름을 같이 보낸다.
   * 로그인(jwt) 모드에서는 무시하고 서버에 저장된 목록을 쓴다.
   */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(20, { each: true })
  cards?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(20, { each: true })
  categories?: string[];

  /** 년도를 정할 기준 날짜 (화면의 오늘). 없으면 서버 날짜 */
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  today?: string;
}
