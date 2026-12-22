import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'isPublic';
/** 로그인 없이 열어 두는 경로 (헬스 체크 등) */
export const Public = () => SetMetadata(IS_PUBLIC, true);
