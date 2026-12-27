import { ApiPropertyOptional } from '@nestjs/swagger';
import { ReviewDecision } from '@traditional-medicine/shared';
import { IsEnum, IsOptional } from 'class-validator';
import { PageQueryDto } from '../common/pagination';

export class ReviewQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ enum: ReviewDecision })
  @IsOptional()
  @IsEnum(ReviewDecision)
  decision?: ReviewDecision;
}
