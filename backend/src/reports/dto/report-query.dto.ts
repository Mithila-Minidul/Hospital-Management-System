import { IsOptional, Matches } from 'class-validator';

export class ReportQueryDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'from must be a YYYY-MM-DD date',
  })
  from?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'to must be a YYYY-MM-DD date',
  })
  to?: string;
}
