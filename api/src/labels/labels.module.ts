import { Global, Module } from '@nestjs/common';
import { LabelsService } from './labels.service.js';

/** 카드·카테고리 목록. 내역 서비스들이 이름 검사에 쓰므로 전역으로 둔다 */
@Global()
@Module({ providers: [LabelsService], exports: [LabelsService] })
export class LabelsModule {}
