import { IsIn, IsInt, IsObject, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min } from 'class-validator';

export class CalculateDto {
  @IsObject() answers: Record<string, string>;
}

export class SaveScoreDto {
  @IsObject() answers: Record<string, string>;
  @IsOptional() @IsUUID() studentId?: string;
}

export class RoundDto {
  @IsIn(['AU', 'CA', 'GB', 'DE']) system: string;
  @IsOptional() @IsIn(['189', '190', '491']) visa?: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Use the date format YYYY-MM-DD.' }) roundDate: string;
  @IsInt() @Min(0) @Max(1200) minScore: number;
  @IsOptional() @IsInt() @Min(0) @Max(1200) maxScore?: number;
  @IsOptional() @IsInt() @Min(0) @Max(1_000_000) invited?: number;
  @IsOptional() @IsString() @MaxLength(200) note?: string;
}
