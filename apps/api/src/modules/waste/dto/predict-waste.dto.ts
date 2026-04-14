import { IsString, IsNumber, IsOptional, Min, Max, IsInt } from 'class-validator';

export class PredictWasteDto {
  @IsString()
  zone: string;

  @IsNumber()
  @Min(0)
  @Max(100)
  current_fill_level: number;

  @IsOptional()
  @IsInt()
  collection_frequency_days?: number;

  @IsOptional()
  @IsNumber()
  population_density?: number;

  @IsOptional()
  @IsString()
  tenant_id?: string;
}
