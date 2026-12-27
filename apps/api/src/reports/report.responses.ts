import { ApiProperty } from '@nestjs/swagger';
import { ACCOUNT_ROLE_CODES, AccountRoleCode, KnowledgeItemStatus, ReviewDecision } from '@traditional-medicine/shared';
import { PageResult } from '../common/pagination';

export class CategoryCount {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() nameAr: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) parentId: string | null;
  @ApiProperty() count: number;
}

export class PendingCount {
  @ApiProperty() inReview: number;
}

export class PublicationCounts {
  @ApiProperty() approved: number;
  @ApiProperty() published: number;
  @ApiProperty() total: number;
}

class SearchTermCount {
  @ApiProperty() term: string;
  @ApiProperty() count: number;
}

export class TermPage extends PageResult {
  @ApiProperty({ type: [SearchTermCount] }) items: SearchTermCount[];
}

class UserActivity {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() fullName: string;
  @ApiProperty({ enum: [...ACCOUNT_ROLE_CODES] }) role: AccountRoleCode;
  @ApiProperty() auditLogs: number;
  @ApiProperty() reviews: number;
  @ApiProperty() items: number;
}

export class ActivityPage extends PageResult {
  @ApiProperty({ type: [UserActivity] }) items: UserActivity[];
}

export class AuthorCount {
  @ApiProperty({ enum: KnowledgeItemStatus }) status: KnowledgeItemStatus;
  @ApiProperty() _count: number;
}

export class ReviewerCount {
  @ApiProperty({ enum: ReviewDecision }) decision: ReviewDecision;
  @ApiProperty() _count: number;
}

class ReviewedTitle {
  @ApiProperty() title: string;
}

class PersonalReview {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) itemId: string;
  @ApiProperty({ type: ReviewedTitle }) item: ReviewedTitle;
  @ApiProperty({ enum: ReviewDecision }) decision: ReviewDecision;
  @ApiProperty({ type: Date }) createdAt: Date;
}

export class PersonalReviewPage extends PageResult {
  @ApiProperty({ type: [PersonalReview] }) items: PersonalReview[];
}
