import { Body, Controller, Post } from '@nestjs/common';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator.js';
import { ImportService } from './import.service.js';

/**
 * JSON 가져오기 (화면의 "가져오기"와 같은 형식, shared/ledgerFile.ts).
 * 로그인한 사용자 본인 계정에만 넣고, 이미 있는 항목은 건너뛴다.
 * 목록에 없는 카드·카테고리는 회색으로 사용자 목록에 덧붙인다 (화면과 같은 규칙).
 */
@Controller('import')
export class ImportController {
  constructor(private readonly service: ImportService) {}

  @Post()
  import(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    return this.service.import(user.id, body);
  }
}
