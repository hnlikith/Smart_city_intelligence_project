import { IsString, IsInt, IsOptional, IsBoolean, IsNumber, Min, Max } from 'class-validator';

export class PredictTrafficDto {
  @IsString()
  location: string;

  @IsInt()
  @Min(0)
  @Max(23)
  hour: number;

  @IsInt()
  @Min(0)
  @Max(6)
  day_of_week: number;

  @IsOptional()
  @IsNumber()
  temperature?: number;

  @IsOptional()
  @IsBoolean()
  is_holiday?: boolean;

  @IsOptional()
  @IsString()
  tenant_id?: string;
}
